import React,{forwardRef,useEffect,useImperativeHandle,useRef} from 'react';
import {View} from 'react-native';
import {createFmcCanvasPet} from './fmc-web.js';
import {resolveFmc162Command} from './command-contract.mjs';
/** Direct Canvas. Web real profile accepts caller-provided local GLB bytes. */
export const VirtualPetView=forwardRef(function VirtualPetView({profile='fmc144',active=true,glb,...props},ref){
 const host=useRef(null),pet=useRef(null),state=useRef({ready:false,failed:false,error:null}),visible=useRef(active);visible.current=active;
 useEffect(()=>{
  const controller=new AbortController();let alive=true;
  state.current={ready:false,failed:false,error:null};
  createFmcCanvasPet(host.current,{profile,glb,signal:controller.signal}).then(p=>{
   if(!alive){p.dispose();return;}pet.current=p;p.setVisible(visible.current);
  }).catch(e=>{if(alive)state.current={ready:false,failed:true,error:String(e)};});
  return ()=>{alive=false;controller.abort();pet.current?.dispose();pet.current=null;};
 },[profile,glb]);
 useEffect(()=>{pet.current?.setVisible(active);},[active]);
 useImperativeHandle(ref,()=>({
  async command(action,value=0){if(resolveFmc162Command(action,value,profile)===null)return false;return pet.current?.command(action,value)===true;},
  async status(){return pet.current?.status()??{profile,visible:visible.current,foreground:!document.hidden,renderedFrames:0,...state.current};}
 }),[profile]);
 return React.createElement(View,props,React.createElement('div',{ref:host,style:{width:'100%',height:'100%',overflow:'hidden'}}));
});
