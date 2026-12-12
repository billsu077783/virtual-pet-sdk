// Stage local Expo module with shared renderer and C core. Fresh directory only.
import {cp,mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {nativeCommandSources} from '../flutter/generate-native-commands.mjs';
const out=resolve(process.argv[2]??'.local/rn-native-demo');
try{await stat(out);throw Error('output must not exist');}catch(e){if(e.code!=='ENOENT')throw e;}
const run=(cmd,args)=>{const r=spawnSync(cmd,args,{stdio:'inherit'});if(r.error||r.status!==0)throw Error(cmd+' failed');};
await cp('examples/react-native-native-host',out,{recursive:true});
const mod=join(out,'modules/virtual-pet-native-view');await mkdir(join(out,'modules'),{recursive:true});await cp('packages/react-native-native',mod,{recursive:true});
// Do not register the template as a root npm workspace. Only staged host installs Expo.
await cp(join(mod,'package.template.json'),join(mod,'package.json'));
const platform=process.env.FMC_RN_PLATFORM??'android';if(!['android','ios','web'].includes(platform))throw Error('invalid platform');
if(platform==='android'){
const source='examples/native-android/app/src/main/';
const shared=join(mod,'android/src/main/kotlin/com/virtualpet/nativeprobe');await mkdir(shared,{recursive:true});
for(const n of ['MobileKernel.kt','KernelRig.kt'])await cp(source+'java/com/virtualpet/nativeprobe/'+n,join(shared,n));
const adapter=join(mod,'android/src/main/kotlin/com/virtualpet/flutter_native');
await cp('packages/flutter-native/android/src/main/kotlin/com/virtualpet/flutter_native/SurfacePet.kt',join(adapter,'SurfacePet.kt'));
await writeFile(join(adapter,'PetCommands.kt'),nativeCommandSources().kt);
await cp(source+'cpp/mobile.c',join(mod,'android/src/main/cpp/mobile.c'));
await cp('examples/native-kernel',join(mod,'android/native-kernel'),{recursive:true});
}else if(platform==='ios'){
 const ios=join(mod,'ios'),vendor=join(ios,'Vendor');
 const root=process.env.FILAMENT_ROOT,kernel=process.env.KERNEL_ROOT;if(!root||!kernel)throw Error('FILAMENT_ROOT and KERNEL_ROOT required');
 await cp('examples/native-ios/Sources/NativeProbe.hpp',join(ios,'NativeProbe.hpp'));await cp('examples/native-kernel/session.h',join(ios,'session.h'));
 await writeFile(join(ios,'PetCommands.hpp'),nativeCommandSources().h);
 await mkdir(join(vendor,'lib'),{recursive:true});await cp(join(root,'include'),join(vendor,'include'),{recursive:true});
 const libs=['filament','backend','filaflat','ktxreader','filabridge','utils','smol-v','geometry','ibl','abseil','zstd','gltfio_core','uberarchive','image','dracodec','meshoptimizer','basis_transcoder','stb','uberzlib'];
 for(const name of libs){const file='lib'+name+'.a';let data;try{data=await readFile(join(root,'lib','arm64',file));}catch{data=await readFile(join(root,'lib','universal',file));}await writeFile(join(vendor,'lib',file),data);}
 for(const file of ['libfmc-kernel-session.a','qjs/libqjs.a'])await cp(join(kernel,file),join(vendor,'lib',file.split('/').at(-1)));
}
await cp('packages/pet-core/src/fmc/fmc162-command-contract.mjs',join(mod,'command-contract.mjs'));
if(platform==='web'){
 // Explicit entry selection: directory package.main and platform fallback can resolve native code.
 await writeFile(join(out,'index.js'),"import {registerRootComponent} from 'expo';\nimport App from './App.web.jsx';\nregisterRootComponent(App);\n");
 if(process.argv[3])throw Error('RN Web selects private GLB locally in browser, do not stage it');
 run(process.execPath,['tools/web/build-host-bundle.mjs',join(mod,'fmc-web.js'),'es']);
 const path=join(out,'package.json'),pkg=JSON.parse(await readFile(path,'utf8'));
 Object.assign(pkg.dependencies,{'react-dom':'19.1.0','react-native-web':'~0.21.0','@expo/metro-runtime':'~6.1.2'});
 await writeFile(path,JSON.stringify(pkg,null,2));
}else{
const assets=platform==='android'?join(mod,'android/src/main/assets'):join(mod,'ios/Assets');await mkdir(assets,{recursive:true});
run(process.execPath,['tools/native/make-fixture.mjs',join(assets,'native-probe.glb')]);
run(process.execPath,['tools/native/build-kernel-probe.mjs',join(assets,'fmc-mobile.js'),'--mobile']);
if(process.argv[3]){
 const bytes=await readFile(process.argv[3]);if(bytes.length!==36344340||createHash('sha256').update(bytes).digest('hex')!=='9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16')throw Error('private asset mismatch');
 await writeFile(join(assets,'fmc144.glb'),bytes);
}

}
