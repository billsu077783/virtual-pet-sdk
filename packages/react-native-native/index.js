import React, {forwardRef, useImperativeHandle, useRef} from 'react';
import {requireNativeViewManager} from 'expo-modules-core';
import {resolveFmc162Command} from './command-contract.mjs';
const NativeView=requireNativeViewManager('VirtualPetNativeView');
/** profile immutable for one mounted view. Remount to change assets. */
export const VirtualPetView=forwardRef(function VirtualPetView({profile='fmc144',active=true,...props},ref){
 if(!['fmc144','synthetic'].includes(profile))throw new Error('invalid asset profile');
 const native=useRef(null);
 useImperativeHandle(ref,()=>({
  async command(action,value=0){
   if(resolveFmc162Command(action,value,profile)===null||!native.current)return false;
   return (await native.current.command(action,value))===true;
  },
  async status(){return native.current?await native.current.status():null;}
 }),[profile]);
 return React.createElement(NativeView,{...props,profile,active,ref:native});
});
