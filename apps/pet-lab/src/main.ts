import {createPet} from '@virtual-pet/core';
import type {Motion,PetController} from '@virtual-pet/core';
import './style.css';
const stage=document.querySelector<HTMLElement>('#stage')!;
const status=document.querySelector<HTMLElement>('#status')!;
let pet:PetController|undefined;
function mount(){pet?.dispose();pet=undefined;try{pet=createPet(stage,{onEvent:e=>{status.textContent=`事件：${e.type}${e.motion?' / '+e.motion:''}`;}});pet.setRotation(Number(document.querySelector<HTMLInputElement>('#rotation')!.value));}catch(e){status.textContent=`初始化失败：${e instanceof Error?e.message:String(e)}`;}}
mount();document.querySelectorAll<HTMLButtonElement>('[data-motion]').forEach(b=>b.addEventListener('click',()=>pet?.play(b.dataset.motion as Motion)));
document.querySelector<HTMLInputElement>('#rotation')!.addEventListener('input',e=>pet?.setRotation(Number((e.target as HTMLInputElement).value)));
document.querySelector('#pause')!.addEventListener('click',()=>{pet?.pause();status.textContent='已暂停';});document.querySelector('#resume')!.addEventListener('click',()=>{pet?.resume();status.textContent='已恢复';});document.querySelector('#reset')!.addEventListener('click',mount);
window.addEventListener('pagehide',e=>{if(e.persisted)pet?.pause();else pet?.dispose();});window.addEventListener('pageshow',e=>{if(e.persisted)pet?.resume();});
