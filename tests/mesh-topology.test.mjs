import test from 'node:test';import assert from 'node:assert/strict';import {auditTopology} from '../apps/pet-lab/src/mesh-topology.mjs';
function check(p,i){return auditTopology(new Float32Array(p),new Uint32Array(i),new Float32Array(p.length).fill(1),new Float32Array(p.length/3*2));}
const tetra=[0,0,0,1,0,0,0,1,0,0,0,1],faces=[0,2,1,0,1,3,1,2,3,2,0,3];
test('closed tetrahedron',()=>{const r=check(tetra,faces);assert.equal(r.boundaryEdges,0);assert.equal(r.nonmanifoldEdges,0);assert.equal(r.connectedComponents,1);assert.equal(r.inconsistentWindingEdges,0);});
test('exact seam duplicates do not become holes',()=>{const r=check([...tetra,0,0,0],[4,...faces.slice(1)]);assert.equal(r.weldedVertices,4);assert.equal(r.boundaryEdges,0);});
test('open, duplicate, nonmanifold and winding defects are distinguishable',()=>{assert.equal(check(tetra,faces.slice(0,9)).boundaryEdges,3);const r=check(tetra,[...faces,0,2,1]);assert.equal(r.nonmanifoldEdges,3);assert.equal(r.duplicateTriangles,1);assert.equal(check(tetra,[0,1,2,...faces.slice(3)]).inconsistentWindingEdges,3);});
test('degenerate and invalid indices',()=>{assert.equal(check(tetra,[0,0,1]).zeroAreaTriangles,1);assert.throws(()=>check(tetra,[0,1,4]),/Index/);});
