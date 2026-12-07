"""One explicitly authorized Meshy request via official fal Queue API.
No key or reference image data is printed. No automatic POST retry."""
import argparse, base64, hashlib, json, os, re, struct, sys, time
from pathlib import Path
from urllib.request import Request, build_opener, HTTPRedirectHandler, urlopen
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit

ENDPOINT = "meshy/v7.1/multi-image-to-3d"
QUEUE = "https://queue.fal.run"
OUT = Path("fal-output")
VIEWS = ("FRONT", "SIDE", "BACK", "THREE_QUARTER")
PARAMS = {"geometry_resolution":"2k", "should_texture":True, "texture_model":"meshy-7",
          "enable_pbr":True, "should_remesh":False, "topology":"triangle",
          "symmetry_mode":"auto", "enable_rigging":False, "enable_animation":False,
          "enable_safety_checker":True}
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None
opener = build_opener(NoRedirect())
def queue(url, payload=None):
    u=urlsplit(url)
    if u.scheme!="https" or u.netloc!="queue.fal.run":
        raise ValueError("Unexpected queue host")
    key=os.environ.get("FAL_KEY","").strip()
    if not key: raise ValueError("FAL_KEY missing")
    body=None if payload is None else json.dumps(payload).encode()
    req=Request(url,data=body,headers={"Authorization":"Key "+key,"Content-Type":"application/json","Accept":"application/json"})
    with opener.open(req,timeout=60) as response:
        return json.load(response)
def read_images():
    images=[]; hashes={}
    for v in VIEWS:
        enc="".join(os.environ.get(f"FAL_REF_{v}_{i}","") for i in range(1,5))
        raw=base64.b64decode(enc,validate=True)
        if not raw.startswith(b"\xff\xd8\xff") or not raw.endswith(b"\xff\xd9") or not 1000<len(raw)<=120000:
            raise ValueError("Missing or invalid private JPEG: "+v)
        images.append("data:image/jpeg;base64,"+enc)
        hashes[v.lower()]=hashlib.sha256(raw).hexdigest()
    return images,hashes
def validate_glb(path):
    size=path.stat().st_size
    with path.open("rb") as f:
        magic,version,total,n,typ=struct.unpack("<4sIIII",f.read(20))
        if magic!=b"glTF" or version!=2 or total!=size or typ!=0x4e4f534a or n%4 or n>size-20:
            raise ValueError("Invalid GLB header")
        j=json.loads(f.read(n))
    if j.get("asset",{}).get("version")!="2.0" or not j.get("meshes"):
        raise ValueError("GLB lacks mesh")
    if any("uri" in obj for obj in j.get("buffers",[])+j.get("images",[])):
        raise ValueError("GLB has nonembedded resources")
    return {"bytes":size,"meshes":len(j["meshes"]),"materials":len(j.get("materials",[])),
            "textures":len(j.get("textures",[])),"skins":len(j.get("skins",[])),
            "animations":len(j.get("animations",[])),"extensions_required":j.get("extensionsRequired",[]),
            "sha256":hashlib.file_digest(path.open("rb"),"sha256").hexdigest(),
            "viewer_size_ok":size<=100*1024*1024}
def write_json(name,obj):
    OUT.mkdir(exist_ok=True)
    (OUT/name).write_text(json.dumps(obj,indent=2)+"\n")
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--mode",choices=["probe","generate","resume"],required=True)
    p.add_argument("--request-id",default="")
    a=p.parse_args()
    if not os.environ.get("FAL_KEY","").strip(): raise ValueError("FAL_KEY missing")
    if a.mode=="probe":
        # No inference. A missing request may return 404 even before billing is checked.
        try:
            queue(QUEUE+"/meshy/v7.1/requests/00000000-0000-4000-8000-000000000000/status")
            print("Probe: queue endpoint responded; billing not verified")
        except HTTPError as e:
            print("Probe HTTP",e.code,"; no inference submitted")
            if e.code!=404: raise
            print("404 expected for nonexistent request; not proof of billing readiness")
        return
    if a.mode=="generate":
        if os.environ.get("GITHUB_RUN_ATTEMPT","1")!="1":
            raise ValueError("Paid submission disabled on re-run. Resume by request ID instead.")
        images,hashes=read_images()
        write_json("receipt.json",{"endpoint":ENDPOINT,"parameters":PARAMS,"input_sha256":hashes,"state":"submission-started"})
        try:
            r=queue(QUEUE+"/"+ENDPOINT,{**PARAMS,"image_urls":images})
        except (HTTPError,URLError,TimeoutError):
            print("Submission unsuccessful or uncertain; inspect fal dashboard before any new paid run.")
            raise
        request_id=r["request_id"]
        status_url=r["status_url"]
        result_url=r["response_url"]
        write_json("receipt.json",{"endpoint":ENDPOINT,"parameters":PARAMS,"input_sha256":hashes,
                                  "request_id":request_id,"state":"submitted"})
    else:
        request_id=a.request_id
        if not re.fullmatch(r"[a-zA-Z0-9-]{8,80}",request_id):raise ValueError("Invalid request ID")
        result_url=QUEUE+"/meshy/v7.1/requests/"+request_id
        status_url=result_url+"/status"
        write_json("receipt.json",{"endpoint":ENDPOINT,"request_id":request_id,"state":"resumed"})
    print("FAL_REQUEST_ID="+request_id,flush=True)
    deadline=time.monotonic()+1200
    while time.monotonic()<deadline:
        try:
            s=queue(status_url)
        except (HTTPError,URLError,TimeoutError) as e:
            if isinstance(e,HTTPError) and e.code in (401,403,404,422):raise
            time.sleep(15);continue
        state=s.get("status")
        if state=="COMPLETED":break
        if state not in ("IN_QUEUE","IN_PROGRESS"):raise ValueError("Unexpected queue status")
        print("Queue status:",state,flush=True)
        time.sleep(15)
    else:raise TimeoutError("Queue wait expired; resume using saved request ID; do not resubmit.")
    result=queue(result_url)
    url=result["model_glb"]["url"]
    u=urlsplit(url)
    if u.scheme!="https" or not u.hostname or not (u.hostname=="fal.media" or u.hostname.endswith(".fal.media")):
        raise ValueError("Unexpected GLB host; inspect original fal result privately")
    dest=OUT/"jade-dragon-01-meshy.glb"
    temp=dest.with_suffix(".part")
    try:
        with urlopen(Request(url,headers={"User-Agent":"virtual-pet-sdk"}),timeout=120) as response,temp.open("wb") as f:
            count=0
            while chunk:=response.read(1024*1024):
                count+=len(chunk)
                if count>200*1024*1024:raise ValueError("GLB exceeds intake safety limit")
                f.write(chunk)
        info=validate_glb(temp)
        temp.rename(dest)
    finally:
        temp.unlink(missing_ok=True)
    write_json("asset-report.json",{"endpoint":ENDPOINT,"request_id":request_id,**info})
    print("GLB validated:",json.dumps(info),flush=True)
if __name__=="__main__":
    try:main()
    except Exception as e:
        # No response body, request URL, or exception repr: it could contain signed URLs or inputs.
        print("FAILED:",type(e).__name__,("HTTP "+str(e.code)) if isinstance(e,HTTPError) else (str(e) if isinstance(e,ValueError) and not isinstance(e,json.JSONDecodeError) else ""),file=sys.stderr)
        sys.exit(1)
