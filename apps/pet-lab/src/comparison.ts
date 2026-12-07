import { createDragonComparison } from '@virtual-pet/core';
import './comparison.css';
const status=document.querySelector<HTMLElement>('#status')!;
try {
 const lab=await createDragonComparison([document.querySelector<HTMLElement>('#stage')!,document.querySelector<HTMLElement>('#stage-b')!],document.body.dataset.round==='ee2'?'ee2':document.body.dataset.round==='de1'?'de1':document.body.dataset.round==='cd1'?'cd1':document.body.dataset.round==='bc1'?'bc1':'ab2');
 const focus=document.querySelector<HTMLButtonElement>('#focus-d1');focus?.addEventListener('click',()=>{const active=document.body.classList.toggle('focus-d1');focus.textContent=active?'返回并排对照':document.body.dataset.round==='ee2'?'放大 E2':document.body.dataset.round==='de1'?'放大 E1':'放大 D1';});
 const referenceInput=document.querySelector<HTMLInputElement>('#reference-file');
 const referenceImage=document.querySelector<HTMLImageElement>('#reference-image');
 let localReference:string|undefined;
 function clearReference(){if(localReference)URL.revokeObjectURL(localReference);localReference=undefined;if(referenceImage){referenceImage.removeAttribute('src');referenceImage.hidden=true;}if(referenceInput)referenceInput.value='';}
 referenceInput?.addEventListener('change',()=>{const file=referenceInput.files?.[0];if(!file||!referenceImage)return;if(localReference)URL.revokeObjectURL(localReference);localReference=URL.createObjectURL(file);referenceImage.src=localReference;referenceImage.hidden=false;});
 document.querySelector('#clear-reference')?.addEventListener('click',clearReference);
 const slider=document.querySelector<HTMLInputElement>('#rotation')!;
 slider.addEventListener('input',()=>lab.rotate(Number(slider.value)));
 document.querySelectorAll<HTMLButtonElement>('[data-angle]').forEach(b=>b.addEventListener('click',()=>{slider.value=b.dataset.angle!;lab.rotate(Number(slider.value));}));
 document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(b=>b.addEventListener('click',()=>lab.play(b.dataset.action as 'still'|'idle'|'jump')));
 const tick=()=>{const s=lab.stats();for(const [i,id] of ['#metrics-a','#metrics-b'].entries()){const m=s.models[i];document.querySelector<HTMLElement>(id)!.textContent=m.triangles.toLocaleString()+' triangles · '+m.buildMs+(document.body.dataset.round==='ee2'||document.body.dataset.round==='de1'||(document.body.dataset.round==='cd1'&&i===1)?' ms 资源加载':' ms 生成');}status.dataset.frames=String(s.frames);};
 tick();const timer=setInterval(tick,250);status.textContent='ready';window.addEventListener('pagehide',e=>{if(!e.persisted){clearInterval(timer);clearReference();lab.dispose();}});
}catch(e){status.textContent='初始化失败：'+String(e);}
