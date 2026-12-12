"""Run with Python and NumPy: python tools/assets/test_fmc_cpu_diagnostics.py"""
import hashlib
import importlib.util
import lzma
from pathlib import Path
import tempfile
import unittest
import numpy as np
from fmc_cpu_triangle_overlap import count_overlaps
spec=importlib.util.spec_from_file_location("preflight",Path(__file__).with_name("fmc-blender-preflight.py"))
preflight=importlib.util.module_from_spec(spec);spec.loader.exec_module(preflight)
class AuditTests(unittest.TestCase):
    def test_triangle_cases(self):
        a=np.array([[0,0,0],[1,0,0],[0,1,0]],float)
        ids=np.arange(6).reshape(2,3)
        for b,expected in [(a+[2,0,0],0),(a+[.25,.25,0],1),(a+[0,0,.1],0),(np.array([[.2,.2,-1],[.2,.2,1],[.8,.2,0]]),1)]:
            self.assertEqual(count_overlaps(np.stack([a,b]),ids),expected)
        self.assertEqual(count_overlaps(np.stack([a,a]),np.array([[0,1,2],[0,3,4]])),0)
    def test_archive_gates(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"a.xz";p.write_bytes(lzma.compress(b"abc"*500))
            self.assertTrue(preflight.archive_check(p,hashlib.sha256(p.read_bytes()).hexdigest())["expected_sha_verified"])
            with self.assertRaises(ValueError):preflight.archive_check(p,"0"*64)
            p.write_bytes(p.read_bytes()[:-10])
            with self.assertRaises((EOFError,lzma.LZMAError)):preflight.archive_check(p)
    def test_missing_binary(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(FileNotFoundError):preflight.verify(Path(tmp)/"missing","4.5.17")
if __name__=="__main__":unittest.main()
