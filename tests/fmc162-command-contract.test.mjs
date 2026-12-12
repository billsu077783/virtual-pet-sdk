import test from 'node:test';
import assert from 'node:assert/strict';
import {FMC162_COMMANDS,FMC162_EMOTIONS,resolveFmc162Command} from '../packages/pet-core/src/fmc/fmc162-command-contract.mjs';
import {EXPRESSIONS} from '../packages/pet-core/src/fmc/fmc132-controller.mjs';
import {nativeCommandSources} from '../tools/flutter/generate-native-commands.mjs';
test('semantic catalog is unique and covers actual expressions; diagnostic gating',()=>{
 assert.equal(new Set(FMC162_COMMANDS.map(x=>x.name)).size,FMC162_COMMANDS.length);
 assert.equal(new Set(FMC162_COMMANDS.map(x=>x.op)).size,FMC162_COMMANDS.length);
 assert.deepEqual([...FMC162_EMOTIONS].sort(),[...EXPRESSIONS].sort());
 const {kt,h}=nativeCommandSources();
 for(const r of FMC162_COMMANDS){
  assert.equal(resolveFmc162Command(r.name,r.min,'fmc144'),r.op);
  assert.equal(resolveFmc162Command(r.name,r.max,'synthetic'),r.synthetic?r.op:null);
  assert.equal(resolveFmc162Command(r.name,r.max+1,'fmc144'),null);
  assert.ok(kt.includes('"'+r.name+'"'));assert.ok(h.includes('@"'+r.name+'"'));
 }
 assert.equal(resolveFmc162Command('motion.run',0,'fmc144'),null);
 assert.equal(resolveFmc162Command('physics.tailImpulse',NaN,'fmc144'),null);
 assert.equal(resolveFmc162Command('runtime.reset',0,'unknown'),null);
});
