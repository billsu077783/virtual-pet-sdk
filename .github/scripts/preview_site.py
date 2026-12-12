"""Compose a Pages snapshot from trusted main dist and same-repo CI artifacts."""
import html
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import shutil
import stat
import subprocess
import tempfile
import urllib.parse
import zipfile

MAX_BYTES = 100 * 1024 * 1024
MAX_FILES = 2000

def gh_json(endpoint):
    return json.loads(subprocess.check_output(["gh", "api", endpoint]))

def pages(endpoint, key=None):
    for page in range(1, 11):
        sep = "&" if "?" in endpoint else "?"
        obj = gh_json(f"{endpoint}{sep}per_page=100&page={page}")
        items = obj[key] if key else obj
        yield from items
        if len(items) < 100:
            return
    raise RuntimeError("API pagination limit exceeded")

def choose_runs(pr, runs, repository):
    for run in runs:
        if (run.get("event") == "pull_request"
                and run.get("path", "").split("@", 1)[0] == ".github/workflows/ci.yml"
                and run.get("status") == "completed"
                and run.get("conclusion") == "success"
                and (run.get("head_repository") or {}).get("full_name") == repository
                and run.get("head_branch") == pr["head"]["ref"]
                and any(p["number"] == pr["number"] and p["base"]["ref"] == "main"
                        for p in run.get("pull_requests", []))):
            yield run

def unpack(archive, dest):
    """Never extract executable content outside the destination."""
    with zipfile.ZipFile(archive) as z:
        entries = z.infolist()
        if len(entries) > MAX_FILES or sum(i.file_size for i in entries) > MAX_BYTES:
            raise ValueError("Preview archive exceeds limits")
        seen = set()
        for info in entries:
            name = info.filename
            p = PurePosixPath(name)
            kind = stat.S_IFMT(info.external_attr >> 16)
            if (not name or p.is_absolute() or "\\" in name
                    or any(part in ("", ".", "..") for part in name.rstrip("/").split("/"))
                    or kind not in (0, stat.S_IFREG, stat.S_IFDIR)):
                raise ValueError("Unsafe archive entry: " + name)
            if p in seen:
                raise ValueError("Duplicate archive entry: " + name)
            seen.add(p)
        if not any(i.filename == "index.html" and not i.is_dir() for i in entries):
            raise ValueError("Missing preview index.html")
        dest.mkdir(parents=True, exist_ok=False)
        for info in entries:
            target = dest.joinpath(*PurePosixPath(info.filename).parts)
            if info.is_dir():
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                with z.open(info) as source, target.open("xb") as out:
                    shutil.copyfileobj(source, out)

def artifact_for(repo, run):
    candidates = [a for a in pages(f"repos/{repo}/actions/runs/{run['id']}/artifacts", "artifacts")
                  if a["name"].startswith("pet-lab-") and not a["expired"]]
    if not candidates:
        return None
    if len(candidates) != 1:
        raise ValueError("Expected exactly one Lab artifact")
    artifact = candidates[0]
    if artifact["size_in_bytes"] > MAX_BYTES:
        raise ValueError("Compressed archive exceeds limits")
    return artifact

def compose(repo, main_dist, site, main_sha, run_id, product_sha=None):
    if site.exists():
        raise ValueError("Site directory must be absent")
    shutil.copytree(main_dist, site)
    if not (site / "index.html").is_file():
        raise ValueError("Main artifact missing index.html")
    previews = site / "previews"
    previews.mkdir()
    entries = []
    prs = sorted(pages(f"repos/{repo}/pulls?state=open&base=main"), key=lambda p: p["number"])
    for pr in prs:
        if (pr["head"].get("repo") or {}).get("full_name") != repo:
            continue
        n = pr["number"]
        branch = urllib.parse.quote(pr["head"]["ref"], safe="")
        # Fetch latest successful runs, allowing a previous revision while new CI runs.
        runs = pages(f"repos/{repo}/actions/runs?event=pull_request&branch={branch}", "workflow_runs")
        selected = None
        for run in choose_runs(pr, runs, repo):
            artifact = artifact_for(repo, run)
            if artifact is None:
                continue
            selected = (run, artifact)
            break
        entry = {"pr": n, "head_sha": pr["head"]["sha"], "path": f"pr-{n}/",
                 "status": "unavailable", "preview_sha": None, "ci_run": None}
        if selected:
            run, artifact = selected
            with tempfile.TemporaryDirectory() as temp:
                archive = Path(temp) / "preview.zip"
                with archive.open("wb") as out:
                    subprocess.run(["gh", "api", f"repos/{repo}/actions/artifacts/{artifact['id']}/zip"],
                                   stdout=out, check=True)
                unpack(archive, previews / f"pr-{n}")
            entry.update(preview_sha=run["head_sha"], ci_run=run["id"],
                         status="current" if run["head_sha"] == pr["head"]["sha"] else "previous")
        entries.append(entry)
        print(f"PR #{n}: {entry['status']} {entry['preview_sha']}", flush=True)
    # Capture expected bytes for every built HTML/JS/CSS/WASM file, including nested pages.
    verified_files = [
        {"path": p.relative_to(site).as_posix(), "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
        for p in sorted(site.rglob("*"))
        if p.is_file() and p.suffix.lower() in {".html", ".js", ".mjs", ".css", ".wasm"}
    ]
    manifest = {"main_sha": main_sha, "product_sha": product_sha or main_sha, "deployment_run_id": str(run_id), "previews": entries,
                "verified_files": verified_files}
    (previews / "index.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    rows = []
    for e in entries:
        n = e["pr"]
        link = f'<a href="pr-{n}/">PR #{n}</a>' if e["preview_sha"] else f"PR #{n}"
        sha = html.escape((e["preview_sha"] or "N/A")[:12])
        rows.append(f'<li>{link} — {html.escape(e["status"])} — <code>{sha}</code></li>')
    (previews / "index.html").write_text(
        '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        '<title>Virtual Pet SDK · PR previews</title><body><main><h1>独立 PR 预览</h1>'
        '<p><a href="../">项目产品演示站</a> · <a href="index.json">版本清单</a></p>'
        '<p>current = 当前提交；previous = 上次成功预检版本；unavailable = 暂无可用产物。</p><ul>'
        + "".join(rows) + '</ul></main></body></html>', encoding="utf-8")

if __name__ == "__main__":
    compose(os.environ["GITHUB_REPOSITORY"], Path(os.environ.get("PRODUCT_DIST", "apps/pet-lab/dist")), Path("site"),
            os.environ["MAIN_SHA"], os.environ["GITHUB_RUN_ID"], os.environ.get("PRODUCT_SHA"))
