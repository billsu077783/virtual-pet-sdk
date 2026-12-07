"""Direct Tripo v3. No fal requests. Push events can only perform balance GET."""
import argparse, base64, hashlib, json, os, re, sys, time, uuid
from pathlib import Path
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError
from urllib.parse import urlsplit
from fal_generate import validate_glb

BASE="https://openapi.tripo3d.ai/v3"
OUT=Path("tripo-output")
PARAMS={"model":"v3.1-20260211","texture":True,"pbr":True,
        "texture_quality":"detailed","geometry_quality":"detailed",
        "texture_alignment":"original_image","orientation":"align_image",
        "smart_low_poly":False,"quad":False,"generate_parts":False,"face_limit":200000}
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None
opener=build_opener(NoRedirect())
def api(path,payload=None,raw=None,content_type="application/json"):
    key=os.environ.get("TRIPO_API_KEY","").strip()
    if not key:raise ValueError("TRIPO_API_KEY missing")
    if not path.startswith("/") or path.startswith("//"):raise ValueError("Invalid API path")
    body=raw if raw is not None else (json.dumps(payload).encode() if payload is not None else None)
    req=Request(BASE+path,data=body,headers={"Authorization":"Bearer "+key,"Content-Type":content_type,"Accept":"application/json"})
    with opener.open(req,timeout=60) as r: j=json.load(r)
    if j.get("code")!=0:
        code=j.get("code")
        raise ValueError("Tripo API rejected request; code="+str(code if isinstance(code,int) else "unknown"))
    return j["data"]
def read_images():
    images={}
    for v in ("FRONT","SIDE","BACK"):
        enc="".join(os.environ.get(f"FAL_REF_{v}_{i}","") for i in range(1,5))
        raw=base64.b64decode(enc,validate=True)
        if not 1000<len(raw)<=120000 or not raw.startswith(b"\xff\xd8\xff") or not raw.endswith(b"\xff\xd9"):
            raise ValueError("Missing private JPEG "+v)
        images[v]=raw
    return images
def upload(raw):
    boundary=uuid.uuid4().hex
    data=(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="view.jpg"\r\nContent-Type: image/jpeg\r\n\r\n'.encode()+raw+f'\r\n--{boundary}--\r\n'.encode())
    return api("/files",raw=data,content_type="multipart/form-data; boundary="+boundary)["file_token"]
def save(name,obj):
    OUT.mkdir(exist_ok=True)
    (OUT/name).write_text(json.dumps(obj,indent=2)+"\n")
def balance():
    data=api("/account/balance")
    amount=float(data["balance"])
    if not 0<=amount<float("inf"):raise ValueError("Invalid balance response")
    # Public repo: don't expose private balance or account identifiers.
    print("TRIPO_AUTH=OK; BALANCE_QUERY=OK; HAS_60_CREDITS="+str(amount>=60).lower()+"; HAS_40_CREDITS="+str(amount>=40).lower(),flush=True)
    return amount
def task_id(value):
    if not isinstance(value,str) or not re.fullmatch(r"[a-zA-Z0-9_-]{8,100}",value):raise ValueError("Invalid task ID")
    return value
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--mode",choices=["probe","generate","resume"],required=True)
    p.add_argument("--request-id",default="")
    a=p.parse_args()
    if os.environ.get("GITHUB_EVENT_NAME")=="push" and a.mode!="probe":raise ValueError("Push is read-only")
    if a.mode=="probe":
        balance()
        try:
            read_images();print("PRIVATE_INPUTS=READY",flush=True)
        except (ValueError,TypeError):
            print("PRIVATE_INPUTS=NOT_READY",flush=True)
        return
    if a.mode=="generate":
        if os.environ.get("GITHUB_RUN_ATTEMPT","1")!="1":raise ValueError("Do not repeat inference on rerun; use resume")
        if balance()<60:raise ValueError("60-credit available balance gate not met; no upload or generation")
        images=read_images()
        # Side supplied shows the character facing left: its anatomical left is visible.
        views={"FRONT":"front","SIDE":"left","BACK":"back"}
        hashes={views[v]:hashlib.sha256(b).hexdigest() for v,b in images.items()}
        inputs=[{views[v]:{"file_token":upload(raw)}} for v,raw in images.items()]
        save("receipt.json",{"provider":"tripo","parameters":PARAMS,"input_sha256":hashes,"state":"submission-started"})
        # Exactly one create call, never retry an ambiguous submission.
        tid=task_id(api("/generation/multiview-to-model",payload={**PARAMS,"inputs":inputs})["task_id"])
        save("receipt.json",{"provider":"tripo","parameters":PARAMS,"input_sha256":hashes,"task_id":tid,"state":"submitted"})
    else:
        tid=task_id(a.request_id);save("receipt.json",{"provider":"tripo","task_id":tid,"state":"resumed"})
    print("TRIPO_TASK_ID="+tid,flush=True)
    deadline=time.monotonic()+1200
    while time.monotonic()<deadline:
        result=api("/tasks/"+tid)
        state=result.get("status")
        if state=="success":break
        if state not in ("queued","running"):raise ValueError("Task terminal or unknown status; check dashboard")
        print("Task in progress",flush=True);time.sleep(15)
    else:raise TimeoutError("Resume existing task, do not submit again")
    url=result["output"]["model_url"]
    u=urlsplit(url)
    # Signed CDN URLs are never logged, and no authorization header is forwarded.
    if u.scheme!="https" or not u.hostname or u.username or u.password:raise ValueError("Invalid HTTPS result URL")
    OUT.mkdir(exist_ok=True); dest=OUT/"jade-dragon-01-tripo-h31.glb"; temp=dest.with_suffix(".part")
    try:
        with opener.open(Request(url),timeout=120) as r,temp.open("wb") as f:
            count=0
            while chunk:=r.read(1024*1024):
                count+=len(chunk)
                if count>200*1024*1024:raise ValueError("GLB exceeds safety limit")
                f.write(chunk)
        info=validate_glb(temp);temp.rename(dest)
    finally:temp.unlink(missing_ok=True)
    save("asset-report.json",{"provider":"tripo","task_id":tid,"credits_consumed":result.get("credits_consumed"),**info})
    print("GLB header and metadata validated; visual review pending",flush=True)
if __name__=="__main__":
    try:main()
    except Exception as e:
        print("FAILED",type(e).__name__,("HTTP "+str(e.code)) if isinstance(e,HTTPError) else "",file=sys.stderr)
        # Avoid logging arbitrary response bodies, secret inputs or signed URLs.
        if isinstance(e,ValueError) and str(e).startswith(("TRIPO_API_KEY missing","Missing private JPEG","60-credit","Tripo API rejected","Task terminal","Do not repeat")): print(str(e),file=sys.stderr)
        sys.exit(1)
