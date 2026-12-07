import tempfile
from pathlib import Path
import unittest
import zipfile
from preview_site import unpack, choose_runs

class PreviewTest(unittest.TestCase):
    def test_isolated_paths(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d); z=p/"test.zip"
            with zipfile.ZipFile(z,"w") as f:
                f.writestr("index.html","hello")
                f.writestr("assets/test.js","ok")
            unpack(z,p/"pr-3"); unpack(z,p/"pr-4")
            self.assertEqual((p/"pr-3/assets/test.js").read_text(),"ok")
            self.assertEqual((p/"pr-4/index.html").read_text(),"hello")
    def test_traversal_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)
            for i,name in enumerate(["../escape","/absolute","assets/../../escape","assets\\escape"]):
                z=p/f"{i}.zip"
                with zipfile.ZipFile(z,"w") as f:
                    f.writestr("index.html","hello"); f.writestr(name,"bad")
                with self.assertRaises(ValueError): unpack(z,p/f"pr-{i}")
                self.assertFalse((p/f"pr-{i}").exists())
    def test_only_matching_successful_same_repo(self):
        pr={"number":3,"head":{"ref":"feat/example"}}
        run={"event":"pull_request","path":".github/workflows/ci.yml","status":"completed","conclusion":"success","head_repository":{"full_name":"o/r"},"head_branch":"feat/example","pull_requests":[{"number":3,"base":{"ref":"main"}}]}
        bad=[dict(run,conclusion="failure"),dict(run,head_repository={"full_name":"fork/r"}),dict(run,pull_requests=[{"number":4,"base":{"ref":"main"}}]),dict(run,head_branch="other"),dict(run,path=".github/workflows/pages.yml")]
        self.assertEqual(list(choose_runs(pr,bad+[run],"o/r")),[run])
    def test_missing_index(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);z=p/"bad.zip"
            with zipfile.ZipFile(z,"w") as f: f.writestr("assets/x.js","x")
            with self.assertRaises(ValueError): unpack(z,p/"pr-3")
if __name__=="__main__": unittest.main()
