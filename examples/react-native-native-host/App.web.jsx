import React,{useRef,useState} from 'react';
import {View,Text,Button,StyleSheet,ScrollView} from 'react-native';
import {VirtualPetView} from './modules/virtual-pet-native-view/index.web.js';
export default function App(){
 const ref=useRef(null),[active,setActive]=useState(true),[mounted,setMounted]=useState(true),[status,setStatus]=useState('Synthetic diagnostic'),[glb,setGlb]=useState(undefined);
 const profile=glb?'fmc144':'synthetic';
 const cmd=async(n,v=0)=>{try{setStatus(await ref.current?.command(n,v)?'Accepted':'Not admitted');}catch(e){setStatus(String(e));}};
 const inspect=async()=>setStatus(JSON.stringify(await ref.current?.status()));
 const pick=async e=>{const file=e.target.files?.[0];if(file){setGlb(new Uint8Array(await file.arrayBuffer()));setMounted(true);setStatus('Local asset selected');}};
 return <ScrollView contentContainerStyle={s.page}><Text style={s.title}>RN Web Direct Canvas</Text><Text>{status}</Text>
 <View style={s.stage}>{mounted&&<VirtualPetView ref={ref} profile={profile} glb={glb} active={active} style={StyleSheet.absoluteFill}/>}</View>
 <input type="file" accept=".glb" onChange={pick}/><Button title="Synthetic" onPress={()=>{setGlb(undefined);setMounted(true);}}/>
 <Button title="Walk" onPress={()=>cmd('motion.walk')}/><Button title="Tail" onPress={()=>cmd('physics.tailImpulse',.8)}/>
 <Button title={active?'Hide updates':'Show updates'} onPress={()=>setActive(v=>!v)}/><Button title={mounted?'Unmount':'Remount'} onPress={()=>setMounted(v=>!v)}/><Button title="Inspect" onPress={inspect}/></ScrollView>;
}
const s=StyleSheet.create({page:{padding:24,gap:12},title:{fontSize:21,fontWeight:'600'},stage:{width:'100%',maxWidth:512,aspectRatio:1,backgroundColor:'#dcebe5',borderRadius:16,overflow:'hidden'}});
