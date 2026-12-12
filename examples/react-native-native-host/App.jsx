import React,{useRef,useState} from 'react';
import {View,Text,Button,ScrollView,StyleSheet,AppState} from 'react-native';
import {VirtualPetView} from './modules/virtual-pet-native-view';
const profile=process.env.EXPO_PUBLIC_FMC_REAL_ASSET==='true'?'fmc144':'synthetic';
export default function App(){
 const ref=useRef(null),[active,setActive]=useState(true),[mounted,setMounted]=useState(true),[status,setStatus]=useState('Native '+profile);
 const [foreground,setForeground]=useState(AppState.currentState==='active');
 React.useEffect(()=>{const sub=AppState.addEventListener('change',s=>setForeground(s==='active'));return()=>sub.remove();},[]);
 const command=async(name,value=0)=>{try{setStatus(await ref.current?.command(name,value)?'Accepted':'Not admitted');}catch(e){setStatus(String(e));}};
 const inspect=async()=>{try{setStatus(JSON.stringify(await ref.current?.status()));}catch(e){setStatus(String(e));}};
 return <ScrollView contentContainerStyle={styles.page}><Text style={styles.title}>Native RN TextureView</Text><Text>{status}</Text>
 <View style={styles.stage}>{mounted&&<VirtualPetView ref={ref} profile={profile} active={active&&foreground} style={StyleSheet.absoluteFill}/>}</View>
 <Button title="Tail impulse" onPress={()=>command('physics.tailImpulse',.8)}/><Button title="Walk" onPress={()=>command('motion.walk')}/>
 <Button title="Clingy" onPress={()=>command('emotion.clingy',.7)}/><Button title="Pause" onPress={()=>command('runtime.pause')}/><Button title="Resume" onPress={()=>command('runtime.resume')}/><Button title="Reset" onPress={()=>command('runtime.reset')}/>
 <Button title={active?'Hide updates':'Resume updates'} onPress={()=>setActive(v=>!v)}/><Button title={mounted?'Unmount':'Remount'} onPress={()=>setMounted(v=>!v)}/><Button title="Inspect" onPress={inspect}/></ScrollView>;
}
const styles=StyleSheet.create({page:{padding:24,paddingTop:56,gap:12},title:{fontSize:21,fontWeight:'600'},stage:{width:'100%',aspectRatio:1,backgroundColor:'#dcebe5',borderRadius:16,overflow:'hidden'}});
