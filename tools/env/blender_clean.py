#!/usr/bin/env python3
"""Launch Blender with process-local allocator isolation; preserve native exit status."""
import os, sys, subprocess
def main():
    args=sys.argv[1:]
    if not args:
        raise SystemExit("Usage: python blender_clean.py /path/to/blender [arguments]")
    env=os.environ.copy()
    for key in ("LD_PRELOAD","MALLOC_CONF","PYTHONMALLOC"):
        env.pop(key,None)
    rc=subprocess.call(args,env=env)
    return rc if rc>=0 else 128-rc
if __name__=="__main__":
    raise SystemExit(main())
