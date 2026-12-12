import {createFmcCanvasPet} from '@virtual-pet/core/fmc-web-experimental';
const el=id=>document.getElementById(id),stage=el('stage');let pet=null,controller=null,generation=0;
const report=text=>el('status').textContent=text;
function close(){generation++;controller?.abort();controller=null;pet?.dispose();pet=null;report('disposed');}
async function mount(profile,file){
 close();const g=generation,c=new AbortController();controller=c;
 try{const glb=file?await file.arrayBuffer():undefined;if(g!==generation)return;
  const next=await createFmcCanvasPet(stage,{profile,glb,signal:c.signal});if(g!==generation){next.dispose();return;}pet=next;report('ready '+profile);
 }catch(e){if(g===generation)report('load failed: '+e.message);}
}
el('synthetic').onclick=()=>mount('synthetic');el('file').onchange=()=>{const file=el('file').files?.[0];if(file)mount('fmc144',file);};
for(const [id,name,v] of [['walk','motion.walk',0],['tail','physics.tailImpulse',.8],['pause','runtime.pause',0],['resume','runtime.resume',0]])el(id).onclick=()=>report(pet?.command(name,v)?'accepted '+name:'not admitted');
el('hide').onclick=()=>pet?.setVisible(false);el('show').onclick=()=>pet?.setVisible(true);el('inspect').onclick=()=>report(JSON.stringify(pet?.status()??null));el('dispose').onclick=close;
window.addEventListener('pagehide',e=>{if(!e.persisted)close();});mount('synthetic');
