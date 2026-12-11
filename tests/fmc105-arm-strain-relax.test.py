"""FMC105 synthetic regression; NumPy required."""
import importlib.util
from pathlib import Path
import numpy as np

src=Path(__file__).resolve().parents[1]/"tools"/"assets"/"fmc105-arm-strain-relax.py"
if not src.exists():
    src=Path(__file__).with_name("fmc105-arm-strain-relax.py")
spec=importlib.util.spec_from_file_location("strain_solver",src)
solver=importlib.util.module_from_spec(spec)
spec.loader.exec_module(solver)
C=np.array([[0.,0,0],[.003,0,0]])
A=np.tile(np.eye(3),(2,1,1))
E=np.array([[0,1]])
L=np.array([.001])
mob=np.array([0.,1.])
D=solver.relax_welded_strain(C,A,E,L,mob,cap=.004)
assert np.array_equal(D[0],np.zeros(3))
assert np.linalg.norm(C[1]+D[1]-C[0])<.0013
assert np.array_equal(solver.relax_welded_strain(C,A,E,L,np.zeros(2)),np.zeros_like(C))
assert np.linalg.norm(solver.relax_welded_strain(C,A,E,L,mob,cap=.0005),axis=1).max()<=.0005+1e-12
try:
    solver.relax_welded_strain(C,A,E,L,np.array([0,2]))
except ValueError:
    pass
else:
    raise AssertionError("invalid input accepted")
print("4 strain checks passed")
