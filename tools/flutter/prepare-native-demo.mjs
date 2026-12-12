// Stage reusable source, not a second independently maintained runtime. Private GLB optional.
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const host=resolve(process.argv[2]??'.local/flutter-native-demo'),plugin=join(dirname(host),'flutter-native-plugin');
const run=(cmd,args)=>{const r=spawnSync(cmd,args,{stdio:'inherit'});if(r.error||r.status!==0)throw Error(cmd+' failed');};
run('flutter',['create','--platforms=android','--project-name','fmc_flutter_native_demo',host]);
await cp('packages/flutter-native',plugin,{recursive:true});
await cp('examples/flutter-native-host',host,{recursive:true});
const shared=join(plugin,'android/src/main/kotlin/com/virtualpet/nativeprobe');await mkdir(shared,{recursive:true});
for(const file of ['MobileKernel.kt','KernelRig.kt'])await cp('examples/native-android/app/src/main/java/com/virtualpet/nativeprobe/'+file,join(shared,file));
await cp('examples/native-android/app/src/main/cpp/mobile.c',join(plugin,'android/src/main/cpp/mobile.c'));
await cp('examples/native-kernel',join(plugin,'android/native-kernel'),{recursive:true});
const assets=join(plugin,'android/src/main/assets');await mkdir(assets,{recursive:true});
run(process.execPath,['tools/native/make-fixture.mjs',join(assets,'native-probe.glb')]);
run(process.execPath,['tools/native/build-kernel-probe.mjs',join(assets,'fmc-mobile.js'),'--mobile']);
if(process.argv[3]){
 const bytes=await readFile(process.argv[3]);if(bytes.length!==36344340||createHash('sha256').update(bytes).digest('hex')!=='9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16')throw Error('private asset mismatch');
 await writeFile(join(assets,'fmc144.glb'),bytes);
}
