import test from 'node:test';
import assert from 'node:assert/strict';
import {bindFmcPlatformLink} from '../apps/pet-lab/src/fmc156-platform-link.mjs';
test('RN named channel shares exact receiver and releases it',()=>{
 const session='rn_test_session_123456',out=[],got=[];
 const window={ReactNativeWebView:{postMessage:raw=>out.push(raw)},FmcBridge:{postMessage(){throw Error('wrong platform');}}};
 const link=bindFmcPlatformLink({window,session,mode:'rn',receive:raw=>got.push(raw)});
 link.ready();assert.equal(out[0],'FMC_READY:'+session);
 link.send('result');assert.equal(out[1],'result');
 window.fmcReceive('command');window.fmcReceive({});assert.deepEqual(got,['command']);
 link.close();assert.equal(window.fmcReceive,undefined);
});
