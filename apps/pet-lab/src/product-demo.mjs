import './product-demo.css';
import {createFmcCanvasPet} from '@virtual-pet/core/fmc-web-experimental';
import {FMC162_COMMANDS,resolveFmc162Command} from '../../../packages/pet-core/src/fmc/fmc162-command-contract.mjs';
const $=id=>document.getElementById(id);
const pages=[
 ['overview','概览','⌂','面向应用的 3D 桌宠 SDK','一个角色，一套共享计算核心，面向 Android、iOS 与 Web 的原生及 Canvas 渲染。通过交互演示了解能力，通过代码示例开始接入。'],
 ['motion','身体动作','↗','Motion · 身体动作','通过语义动作控制角色的身体骨骼；动作请求由同一个 Runtime 执行。'],
 ['expression','情绪动态','☺','Expression · 情绪动态','18 种情绪预设与连续强度控制，情绪可以与身体动作共同运行。'],
 ['posture','姿态转换','◇','Posture · 姿态转换','坐、仰躺、侧躺、趴姿，使用已有连续进入、保持和退出路径。姿态请求需要 Idle 状态。'],
 ['physics','物理特性','∿','Physics · 物理响应','独立于身体动作和情绪的物理能力。当前公开指令支持尾部惯性；动态接触弹性尚未默认开放。'],
 ['composition','组合演示','⊕','Composition · 动态组合','同一实例内依次发出身体动作、情绪与物理请求，观察三系统的组合表现。'],
 ['lifecycle','生命周期','◷','Lifecycle · 运行管理','暂停计算、恢复、隐藏画布、重建实例及销毁资源。'],
 ['multi','多实例','▣','Instances · 多桌宠','在同一宿主挂载两个独立 Runtime，分别执行动作。当前每个实例独立加载模型和渲染资源。'],
 ['api','API 参考','{}','API Reference','查询共享语义指令、参数范围及诊断模型支持情况。'],
 ['integration','平台接入','⌘','Integration · 快速接入','Flutter、React Native 与 Web 使用同一语义协议及角色资源；当前为开发者候选 SDK，尚未发布正式软件包。'],
 ['architecture','技术架构','▱','Architecture · 技术架构','共享 Motion / Expression / Physics 核心，按宿主适配原生 GPU 或直接 Canvas。']
];
const labels={idle:'待机',walk:'行走',wave:'挥手',jump:'原地跳跃',jumpForward:'向前跳跃',hop:'小跳',walkJump:'行走跳跃',raise:'举手',hold:'抱持',grasp:'抓取',paw:'扒动',chop:'劈砍',strike:'击打',neutral:'平静',happy:'开心',laugh:'大笑',squintSmile:'眯眼笑',sad:'难过',aggrieved:'委屈',disdain:'嫌弃',angry:'生气',fierce:'暴躁',clingy:'撒娇',shy:'害羞',enjoyment:'享受',thinking:'思考',confused:'疑惑',dizzy:'眩晕',sleepy:'困乏',sleep:'睡眠',surprised:'惊讶',sit:'坐姿',supine:'仰躺',sideLie:'侧躺',prone:'趴姿',exit:'退出姿态',tailImpulse:'尾部惯性',yawn:'打哈欠',pause:'暂停',resume:'恢复',reset:'重置'};
const label=n=>labels[n.split('.').at(-1)]??n;
let route='overview',lang='web',profile='synthetic',bytes,pet=null,second=null,load=null,secondLoad=null,epoch=0,secondEpoch=0,loading=false,visible=true,strength=.8,impulse=.65,selection='motion.walk',lastSteps=[['motion.walk',0]],special=null;
const commands=prefix=>FMC162_COMMANDS.filter(r=>r.name.startsWith(prefix+'.'));
function nav(){const groups=[['开始',pages.slice(0,1)],['实时演示',pages.slice(1,8)],['开发文档',pages.slice(8)]];
 $('nav').innerHTML=groups.map(([title,rows])=>'<div class="nav-group"><h3>'+title+'</h3>'+rows.map(([id,name,icon])=>'<a class="nav-link" href="#'+id+'" data-page="'+id+'"><span class="nav-icon">'+icon+'</span>'+name+'</a>').join('')+'</div>').join('');}
function report(s){$('result').textContent=s;}
function group(title,body){return '<div class="control-group"><h3>'+title+'</h3>'+body+'</div>';}
function cmdButton(name,target='first'){const r=FMC162_COMMANDS.find(x=>x.name===name);return '<button class="action" data-command="'+name+'" data-target="'+target+'" '+(!pet||loading||!r||(profile==='synthetic'&&!r.synthetic)||(target==='second'&&!second)?'disabled':'')+'>'+label(name)+'</button>';}
function grid(names,target){return '<div class="action-grid">'+names.map(n=>cmdButton(n,target)).join('')+'</div>';}
function button(action,title,disabled=false){return '<button class="action" data-ui="'+action+'" '+(disabled?'disabled':'')+'>'+title+'</button>';}
function range(id,title,value,min,max){return '<label class="range-label" for="'+id+'">'+title+'<output id="'+id+'-value">'+value.toFixed(2)+'</output></label><input class="range" id="'+id+'" type="range" min="'+min+'" max="'+max+'" step=".05" value="'+value+'">';}
function renderControls(){
 const note=profile==='synthetic'?'<p class="control-note">诊断模型仅支持部分指令。加载正式 FMC144 GLB 后开放完整控制。</p>':'<p class="control-note">请求返回是否接受，不代表动作播放完成。姿态内的部分请求会被拒绝。</p>';
 let html='';
 if(route==='overview')html=group('快速体验',grid(['motion.walk','emotion.clingy','physics.tailImpulse','runtime.pause','runtime.resume','runtime.reset']))+group('探索能力','<div class="action-grid"><a class="action" href="#motion">身体动作 →</a><a class="action" href="#expression">情绪动态 →</a><a class="action" href="#composition">组合演示 →</a><a class="action" href="#integration">接入指南 →</a></div>')+note;
 if(route==='motion')html=group('动作库',grid(commands('motion').map(r=>r.name)))+note;
 if(route==='expression')html=range('strength','情绪强度',strength,0,1)+group('情绪库',grid(commands('emotion').map(r=>r.name)))+note;
 if(route==='posture')html=group('进入 / 退出',grid(['motion.idle',...commands('posture').map(r=>r.name)]))+note;
 if(route==='physics')html=range('impulse','惯性强度',impulse,-1,1)+group('动态响应',grid(['physics.tailImpulse','expression.yawn']))+'<p class="control-note">动态接触弹性为独立实验能力，当前候选 SDK 默认关闭；不将静态烘焙接触冒充实时物理。</p>'+note;
 if(route==='composition')html=group('组合请求','<div class="action-grid">'+button('walk-happy','行走 + 开心',!pet||profile!=='fmc144')+button('wave-happy','挥手 + 开心',!pet||profile!=='fmc144')+button('prone-sleep','趴姿 + 睡眠',!pet||profile!=='fmc144')+button('walk-clingy','行走 + 撒娇 + 尾部',!pet)+button('exit-idle','退出姿态',!pet||profile!=='fmc144')+'</div>')+range('strength','情绪强度',strength,0,1)+note;
 if(route==='lifecycle')html=group('控制时间',grid(['runtime.pause','runtime.resume','runtime.reset']))+group('管理资源','<div class="action-grid">'+button('hide','隐藏 / 停止帧循环',!pet)+button('show','显示 / 恢复',!pet)+button('dispose','销毁实例',!pet)+button('remount','重新创建',loading)+'</div>')+'<p class="control-note">隐藏停止渲染循环；暂停仅冻结共享 Runtime 时间。销毁释放当前实例。</p>';
 if(route==='multi')html=group('独立实例','<div class="action-grid">'+button('add-second','创建第二只',!pet||!!second||loading||!!secondLoad)+button('remove-second','销毁第二只',!second&&!secondLoad)+'</div>')+group('实例 A',grid(['motion.walk','emotion.clingy','runtime.pause','runtime.resume']))+group('实例 B',grid(['motion.walk','emotion.clingy','runtime.pause','runtime.resume'],'second'))+note;
 if(['api','integration','architecture'].includes(route))html=group('运行体验',grid(['motion.walk','emotion.clingy','runtime.pause','runtime.resume']))+note;
 $('controls').innerHTML=html;
 for(const b of $('controls').querySelectorAll('[data-command]'))if(b.dataset.command===selection)b.classList.add('selected');
}
function details(){
 const platformCards=[['Flutter','Android 原生 Texture · iOS FlutterTexture · Web HtmlElementView。','https://github.com/billsu077783/virtual-pet-sdk/tree/main/packages/flutter-native'],['React Native','Android TextureView · iOS Metal View · Web Direct Canvas。','https://github.com/billsu077783/virtual-pet-sdk/tree/main/packages/react-native-native'],['Web','Three.js 渲染后端 · 直接 Canvas · 可见性及资源管理。','./fmc164.html']];
 const cards=rows=>'<div class="doc-grid">'+rows.map(([h,p,a])=>'<article class="doc-card"><h3>'+h+'</h3><p>'+p+'</p>'+(a?'<a href="'+a+'">查看 →</a>':'')+'</article>').join('')+'</div>';
 if(route==='api')return '<h2>语义命令 · '+FMC162_COMMANDS.length+' 项</h2><div class="table-wrap"><table class="doc-table"><thead><tr><th>指令</th><th>含义</th><th>参数范围</th><th>诊断模型</th></tr></thead><tbody>'+FMC162_COMMANDS.map(r=>'<tr><td><code>'+r.name+'</code></td><td>'+label(r.name)+'</td><td>'+r.min+' – '+r.max+'</td><td>'+(r.synthetic?'支持':'正式资产')+'</td></tr>').join('')+'</tbody></table></div>';
 if(route==='integration')return '<h2>平台接入</h2>'+cards(platformCards.map(([h,p])=>[h,p]))+'<p class="control-note" style="margin-top:12px">当前通过仓库内 staging 工具生成候选宿主，不提供 npm/pub 正式发布包。完整命令参见上方平台代码。</p>';
 if(route==='architecture')return '<h2>计算与渲染职责</h2>'+cards([['Motion','身体骨骼与姿态转换。'],['Expression','情绪强度、眼口动态与生理请求。'],['Physics','尾部惯性与可选接触约束。'],['Shared Runtime','同一计算代码与 Float32 姿态输出。'],['Native GPU','Android/iOS 使用 Filament；不依赖 WebView。'],['Web Canvas','浏览器 JS 共享核心，Three.js 承担渲染。']]);
 if(route==='overview')return '<h2>一个核心，六种宿主</h2>'+cards(platformCards.map(([h,p])=>[h,p]))+'<h2 style="margin-top:24px">开发能力</h2>'+cards([['动态组合','身体、情绪和物理分开控制。','#composition'],['开发接口','41 项语义命令与平台调用示例。','#api'],['实例生命周期','独立运行、可见性与销毁。','#multi']]);
 return '<h2>使用说明</h2>'+cards([['命令语义','命令返回 true 仅表示 Runtime 接受请求；实际可见效果仍取决于当前姿态与资源。','#api'],['正式资产','本地选择经过 SHA 校验的 FMC144 文件；不上传、不自动回退。'],['平台一致性','同一语义命令可用于 Flutter App/Web、RN App/Web 和直接 Canvas。','#integration']]);
}
function codeFor(){
 const lines=[];
 if(route==='integration'){
 if(lang==='flutter')return 'final pet = await VirtualPetController.create(\n  profile: PetAssetProfile.fmc144,\n  // Web: glb: modelBytes,\n);\n\n// Embed in the widget tree.\npet.texture();\nawait pet.play(PetMotion.walk);\nawait pet.dispose();';
 if(lang==='rn')return 'const pet = useRef(null);\n\n<VirtualPetView ref={pet} profile="fmc144"\n  active={true} style={{ width: 300, height: 300 }} />\n\nawait pet.current.command("motion.walk");\n// Web: supply glb={modelBytes}; unmount to dispose.';
 return 'import { createFmcCanvasPet } from\n  "@virtual-pet/core/fmc-web-experimental";\n\nconst pet = await createFmcCanvasPet(container, {\n  profile: "fmc144", glb: modelBytes\n});\npet.command("motion.walk");\npet.dispose();';
 }
 if(special){
  if(special==='hide'||special==='show'){const v=special==='show';return lang==='flutter'?'await pet.setVisible('+v+');':lang==='rn'?'<VirtualPetView ref={pet} active={'+v+'} />':'pet.setVisible('+v+');';}
  if(special==='dispose')return lang==='flutter'?'await pet.dispose();':lang==='rn'?'// Unmount the native view.\nsetMounted(false);':'pet.dispose();';
  if(special==='multi')return lang==='flutter'?'final petA = await VirtualPetController.create();\nfinal petB = await VirtualPetController.create();\n// Mount each texture independently.\nawait petA.play(PetMotion.walk);':lang==='rn'?'// Mount two VirtualPetView components with separate refs.\nawait petA.current.command("motion.walk");\nawait petB.current.command("runtime.pause");':'const petA = await createFmcCanvasPet(hostA, {profile: "fmc144", glb: modelBytes});\nconst petB = await createFmcCanvasPet(hostB, {profile: "fmc144", glb: modelBytes});\npetA.command("motion.walk");\npetB.command("runtime.pause");';
  if(special==='remount')return lang==='flutter'?'await pet.dispose();\nfinal next = await VirtualPetController.create();':lang==='rn'?'// Unmount, then mount a new keyed VirtualPetView.':'pet.dispose();\nconst next = await createFmcCanvasPet(container, options);';
 }
 for(const [name,v,target] of lastSteps){const [group,n]=name.split('.'),varName=target==='second'?'petB':'pet';
 if(lang==='web'||lang==='rn'){lines.push((lang==='rn'?'await '+varName+'.current':varName)+'.command("'+name+'"'+(v!==0||group==='emotion'||group==='physics'?', '+v:'')+');');continue;}
 let call=group==='motion'?'play(PetMotion.'+n+')':group==='emotion'?'setEmotion(PetEmotion.'+n+', intensity: '+v+')':group==='posture'?(n==='exit'?'exitPosture()':'enterPosture(PetPosture.'+n+')'):group==='physics'?'tailImpulse('+v+')':n+'()';
 lines.push('await '+varName+'.'+call+';');
 }
 return lines.join('\n');
}
function renderCode(){$('code').textContent=codeFor();$('code-note').textContent=route==='integration'?'正式资产由宿主提供；示例为仓库内候选 SDK 接口。':'示例对应最近选择的请求；实际返回值请查看调用结果。';for(const b of $('code-tabs').querySelectorAll('button'))b.setAttribute('aria-selected',String(b.dataset.lang===lang));}
function renderRoute(){
 const candidate=location.hash.slice(1);route=pages.some(p=>p[0]===candidate)?candidate:'overview';
 const p=pages.find(p=>p[0]===route);$('crumb').textContent=p[1];$('intro').innerHTML='<span class="eyebrow">VIRTUAL PET SDK / '+(route==='overview'?'DEVELOPER PLAYGROUND':p[0].toUpperCase())+'</span><h1>'+p[3]+'</h1><p class="lead">'+p[4]+'</p>'+(route==='overview'?'<div class="hero-links"><a class="primary" href="#motion">探索实时演示 →</a><a class="quiet" href="#integration">阅读接入指南</a></div>':'');
 $('control-title').textContent=route==='overview'?'体验 SDK':p[1];$('detail').innerHTML=details();
 for(const a of $('nav').querySelectorAll('a')){if(a.dataset.page===route)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
 $('sidebar').classList.remove('open');$('menu').setAttribute('aria-expanded','false');
 if(route!=='multi')removeSecond();
 special=route==='multi'?'multi':null;renderControls();renderCode();
}
function refresh(){
 const s=pet?.status(),b=second?.status();$('profile-badge').textContent=profile==='fmc144'?'正式 FMC144':'合成诊断';
 $('stage-state').textContent=loading?'加载及校验中':s?.failed?'运行失败':s?.contextLost?'WebGL 上下文丢失':s?.ready?'已就绪':pet?'已停止':'未加载';
 $('ready-indicator').classList.toggle('ready',!!s?.ready);
 $('frame-counter').textContent=s?'A '+s.renderedFrames+(b?' / B '+b.renderedFrames:'')+' 帧':'—';
 $('asset-title').textContent=profile==='fmc144'?'正式小龙 FMC144':'公开诊断模型';
 $('asset-note').textContent=profile==='fmc144'?'本地校验通过后运行；文件不上传。':'仅用于验证 SDK 控制链路，不代表小龙外观。';
 document.body.dataset.ready=String(!!s?.ready);document.body.dataset.profile=profile;
}
function removeSecond(){secondEpoch++;secondLoad?.abort();secondLoad=null;second?.dispose();second=null;$('second-host').hidden=true;}
function close(){epoch++;load?.abort();load=null;pet?.dispose();pet=null;removeSecond();loading=false;refresh();}
async function mount(p,source){
 close();profile=p;bytes=source;visible=true;const token=epoch,controller=new AbortController();load=controller;loading=true;refresh();renderControls();report('加载并校验资源…');
 try{const next=await createFmcCanvasPet($('canvas-host'),{profile,glb:bytes,signal:controller.signal});if(token!==epoch){next.dispose();return;}pet=next;pet.setViewAngle(Number($('view-angle').value));report('已就绪 · '+profile);}
 catch(e){if(token===epoch)report('加载失败：'+e.message);}
 finally{if(token===epoch){loading=false;refresh();renderControls();}}
}
async function addSecond(){if(!pet||second||secondLoad)return;const token=++secondEpoch,c=new AbortController();secondLoad=c;$('second-host').hidden=false;renderControls();
 try{const p=await createFmcCanvasPet($('second-host'),{profile,glb:bytes,signal:c.signal});if(token!==secondEpoch){p.dispose();return;}second=p;second.setViewAngle(Number($('view-angle').value));report('实例 B 已创建');}
 catch(e){if(token===secondEpoch){$('second-host').hidden=true;report('第二实例失败：'+e.message);}}
 finally{if(token===secondEpoch){secondLoad=null;refresh();renderControls();}}
}
function valueFor(name){return name.startsWith('emotion.')?strength:name==='physics.tailImpulse'?impulse:0;}
function execute(steps){
 special=null;lastSteps=steps;selection=steps.at(-1)[0];const results=[];
 for(const [name,v,target] of steps){const p=target==='second'?second:pet;let ok=false;if(p&&resolveFmc162Command(name,v,profile)!==null){try{ok=p.command(name,v);}catch{}}results.push(name+'：'+(ok?'已接受':'未接受'));}
 report(results.join(' · '));renderControls();renderCode();refresh();
}
$('controls').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.command){execute([[b.dataset.command,valueFor(b.dataset.command),b.dataset.target]]);return;}
 const k=b.dataset.ui;
 if(k==='walk-happy')execute([['motion.walk',0],['emotion.happy',strength]]);
 if(k==='wave-happy')execute([['motion.wave',0],['emotion.happy',strength]]);
 if(k==='prone-sleep')execute([['motion.idle',0],['posture.prone',0],['emotion.sleep',strength]]);
 if(k==='walk-clingy')execute([['motion.walk',0],['emotion.clingy',strength],['physics.tailImpulse',impulse]]);
 if(k==='exit-idle')execute([['posture.exit',0]]);
 if(k==='hide'||k==='show'){special=k;visible=k==='show';pet?.setVisible(visible);report(visible?'已显示':'已隐藏，停止帧循环');}
 if(k==='dispose'){special=k;close();report('已销毁');renderControls();}
 if(k==='remount'){special=k;mount(profile,bytes);}
 if(k==='add-second'){special='multi';addSecond();}
 if(k==='remove-second'){special='multi';removeSecond();renderControls();report('实例 B 已销毁');}
 renderCode();
});
$('controls').addEventListener('input',e=>{if(e.target.id==='strength'||e.target.id==='impulse'){const v=Number(e.target.value);if(e.target.id==='strength')strength=v;else impulse=v;$(e.target.id+'-value').value=v.toFixed(2);}});
$('asset-file').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;const token=++epoch;try{const data=new Uint8Array(await file.arrayBuffer());if(token===epoch)mount('fmc144',data);}catch(error){if(token===epoch)report(String(error));}finally{e.target.value='';}});
$('synthetic').onclick=()=>mount('synthetic');$('reset').onclick=()=>execute([['runtime.reset',0]]);
$('view-angle').onchange=e=>{pet?.setViewAngle(Number(e.target.value));second?.setViewAngle(Number(e.target.value));};
$('background').onchange=e=>$('stage').dataset.bg=e.target.value;
$('code-tabs').onclick=e=>{const b=e.target.closest('[data-lang]');if(b){lang=b.dataset.lang;renderCode();}};
$('copy-code').onclick=async()=>{try{await navigator.clipboard.writeText($('code').textContent);$('copy-code').textContent='已复制';}catch{$('copy-code').textContent='复制失败，请手动选择';}setTimeout(()=>{$('copy-code').textContent='复制代码';},1600);};
$('menu').onclick=()=>{const open=$('sidebar').classList.toggle('open');$('menu').setAttribute('aria-expanded',String(open));};
window.addEventListener('hashchange',renderRoute);const timer=setInterval(refresh,500);window.addEventListener('pagehide',e=>{if(!e.persisted){clearInterval(timer);close();}});
nav();renderRoute();mount('synthetic');
