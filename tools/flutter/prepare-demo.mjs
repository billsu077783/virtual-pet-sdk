import {cp,mkdir,readFile,writeFile,stat,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(process.argv[2]??join(root,'.local/flutter-demo')),model=process.argv[3];
if(!model)throw Error('usage: prepare-demo.mjs OUT_DIR PRIVATE_GLB | --no-model');
try{await stat(out);throw Error('output must not exist');}catch(e){if(e.code!=='ENOENT')throw e;}
if(model!=='--no-model'){
 const size=(await stat(model)).size,hash=createHash('sha256');for await(const chunk of createReadStream(model))hash.update(chunk);
 if(size!==36344340||hash.digest('hex')!=='9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16')throw Error('FMC144 model mismatch');
}
const dist=join(root,'apps/pet-lab/dist');await stat(join(dist,'fmc156.html'));
const run=spawnSync('flutter',['create','--no-pub','--platforms=android,ios,web','--project-name','virtual_pet_flutter_demo',out],{stdio:'inherit'});
if(run.status!==0)throw Error('flutter create failed');
await rm(join(out,'test/widget_test.dart'),{force:true});await cp(join(root,'examples/flutter-host'),out,{recursive:true,force:true});
const dest=join(out,'assets/pet');await mkdir(join(dest,'private'),{recursive:true});await cp(join(dist,'fmc156.html'),join(dest,'fmc156.html'));await cp(join(dist,'assets'),join(dest,'assets'),{recursive:true});
await writeFile(join(dest,'private','README.txt'),'Private model is optional for compile-only checks.\n');
if(model!=='--no-model')await cp(model,join(dest,'private/fmc144.glb'));
const manifest=join(out,'android/app/src/main/AndroidManifest.xml');let xml=await readFile(manifest,'utf8');
xml=xml.replace('<application','<uses-permission android:name="android.permission.INTERNET"/>\n    <application android:networkSecurityConfig="@xml/fmc_network_security"');await writeFile(manifest,xml);
await mkdir(join(out,'android/app/src/main/res/xml'),{recursive:true});await writeFile(join(out,'android/app/src/main/res/xml/fmc_network_security.xml'),'<?xml version="1.0" encoding="utf-8"?><network-security-config><base-config cleartextTrafficPermitted="false"/><domain-config cleartextTrafficPermitted="true"><domain includeSubdomains="false">127.0.0.1</domain></domain-config></network-security-config>\n');
const plist=join(out,'ios/Runner/Info.plist');let p=await readFile(plist,'utf8');p=p.replace('<dict>','<dict>\n<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>');await writeFile(plist,p);
console.log('Generated local runner:',out);
