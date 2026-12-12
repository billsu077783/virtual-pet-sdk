// Stage reusable source, not a second independently maintained runtime. Private GLB optional.
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {stageNativeCommands} from './generate-native-commands.mjs';
const host=resolve(process.argv[2]??'.local/flutter-native-demo'),plugin=join(dirname(host),'flutter-native-plugin');
const run=(cmd,args)=>{const r=spawnSync(cmd,args,{stdio:'inherit'});if(r.error||r.status!==0)throw Error(cmd+' failed');};
const platform=process.env.FMC_FLUTTER_PLATFORM??'android';if(!['android','ios','web'].includes(platform))throw Error('invalid platform');
run('flutter',['create','--platforms='+platform,'--project-name','fmc_flutter_native_demo',host]);
await cp('packages/flutter-native',plugin,{recursive:true});
await stageNativeCommands(plugin);
await cp('examples/flutter-native-host',host,{recursive:true});
if(platform==='android'){
const shared=join(plugin,'android/src/main/kotlin/com/virtualpet/nativeprobe');await mkdir(shared,{recursive:true});
for(const file of ['MobileKernel.kt','KernelRig.kt'])await cp('examples/native-android/app/src/main/java/com/virtualpet/nativeprobe/'+file,join(shared,file));
await cp('examples/native-android/app/src/main/cpp/mobile.c',join(plugin,'android/src/main/cpp/mobile.c'));
await cp('examples/native-kernel',join(plugin,'android/native-kernel'),{recursive:true});
const assets=join(plugin,'android/src/main/assets');await mkdir(assets,{recursive:true});
run(process.execPath,['tools/native/make-fixture.mjs',join(assets,'native-probe.glb')]);
run(process.execPath,['tools/native/build-kernel-probe.mjs',join(assets,'fmc-mobile.js'),'--mobile']);
}else if(platform==='ios'){
 const ios=join(plugin,'ios'),classes=join(ios,'Classes'),vendor=join(ios,'Vendor');
 const root=process.env.FILAMENT_ROOT,kernel=process.env.KERNEL_ROOT;if(!root||!kernel)throw Error('FILAMENT_ROOT and KERNEL_ROOT required');
 await cp('examples/native-ios/Sources/NativeProbe.hpp',join(classes,'NativeProbe.hpp'));await cp('examples/native-kernel/session.h',join(classes,'session.h'));
 await mkdir(join(vendor,'lib'),{recursive:true});await cp(join(root,'include'),join(vendor,'include'),{recursive:true});
 const libs=['filament','backend','filaflat','ktxreader','filabridge','utils','smol-v','geometry','ibl','abseil','zstd','gltfio_core','uberarchive','image','dracodec','meshoptimizer','basis_transcoder','stb','uberzlib'];
 for(const name of libs){const file='lib'+name+'.a';let data;try{data=await readFile(join(root,'lib','arm64',file));}catch{data=await readFile(join(root,'lib','universal',file));}await writeFile(join(vendor,'lib',file),data);}
 for(const file of ['libfmc-kernel-session.a','qjs/libqjs.a'])await cp(join(kernel,file),join(vendor,'lib',file.split('/').at(-1)));
 const assets=join(ios,'Assets');await mkdir(assets,{recursive:true});
 run(process.execPath,['tools/native/make-fixture.mjs',join(assets,'native-probe.glb')]);run(process.execPath,['tools/native/build-kernel-probe.mjs',join(assets,'fmc-mobile.js'),'--mobile']);
 const pbx=join(host,'ios/Runner.xcodeproj/project.pbxproj');await writeFile(pbx,(await readFile(pbx,'utf8')).replace(/IPHONEOS_DEPLOYMENT_TARGET = [0-9.]+;/g,'IPHONEOS_DEPLOYMENT_TARGET = 15.0;'));
}
if(platform==='web'){
 run(process.execPath,['tools/web/build-host-bundle.mjs',join(host,'web/fmc-web.js'),'iife']);
 const page=join(host,'web/index.html');const html=await readFile(page,'utf8');
 if(!html.includes('<script src="flutter_bootstrap.js"'))throw Error('Flutter bootstrap marker missing');
 await writeFile(page,html.replace('<script src="flutter_bootstrap.js"','<script src="fmc-web.js"></script>\n  <script src="flutter_bootstrap.js"'));
}
const assets=platform==='android'?join(plugin,'android/src/main/assets'):platform==='ios'?join(plugin,'ios/Assets'):join(host,'assets');
if(process.argv[3]){
 const bytes=await readFile(process.argv[3]);if(bytes.length!==36344340||createHash('sha256').update(bytes).digest('hex')!=='9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16')throw Error('private asset mismatch');
 await mkdir(assets,{recursive:true});await writeFile(join(assets,'fmc144.glb'),bytes);
 if(platform==='web'){const yaml=join(host,'pubspec.yaml');await writeFile(yaml,(await readFile(yaml,'utf8'))+'  assets:\n    - assets/fmc144.glb\n');}
}
