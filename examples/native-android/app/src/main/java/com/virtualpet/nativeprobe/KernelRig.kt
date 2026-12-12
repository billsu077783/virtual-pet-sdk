package com.virtualpet.nativeprobe
import com.google.android.filament.utils.ModelViewer
import com.google.android.filament.Engine
import com.google.android.filament.gltfio.FilamentAsset
import org.json.JSONObject
/** Resolve once; never search node names or allocate transform arrays per frame. */
internal class KernelRig(private val engine:Engine,asset:FilamentAsset,layout:String,width:Int,real:Boolean) {
    constructor(v:ModelViewer,layout:String,width:Int,real:Boolean):this(v.engine,checkNotNull(v.asset),layout,width,real)
    private data class Slot(val instance:Int,val offset:Int,val values:FloatArray)
    private val transforms=mutableListOf<Slot>()
    private val morphs=mutableListOf<Slot>()
    init {
        val tm=engine.transformManager;val rm=engine.renderableManager
        val j=JSONObject(layout);check(j.getInt("version")==1)
        val nodes=j.getJSONArray("nodes");val ms=j.getJSONArray("morphs")
        check(nodes.length()==if(real)49 else 1);check(ms.length()==if(real)6 else 1)
        val seen=mutableSetOf<String>();var offset=1;var primitives=0
        for(i in 0 until nodes.length()){
            val name=nodes.getString(i);check(seen.add(name));val entities=asset.getEntitiesByName(name);check(entities.size==1){"node mapping: "+name}
            val instance=tm.getInstance(entities[0]);check(instance!=0);transforms.add(Slot(instance,offset,FloatArray(16)));offset+=16
        }
        val morphNames=mutableSetOf<String>()
        for(i in 0 until ms.length()){
            val m=ms.getJSONObject(i);val name=m.getString("name");val count=m.getInt("count");val p=m.optInt("primitives",1)
            check(name in seen || !real);check(morphNames.add(name));val entities=asset.getEntitiesByName(name);check(entities.size==1){"morph mapping: "+name}
            val instance=rm.getInstance(entities[0]);check(instance!=0 && count>0 && rm.getMorphTargetCount(instance)==count && rm.getPrimitiveCount(instance)==p){"primitive/morph layout: "+name}
            morphs.add(Slot(instance,offset,FloatArray(count)));offset+=count;primitives+=p
        }
        check(offset==width && primitives==(if(real)14 else 1))
    }
    fun apply(frame:FloatArray){
        val tm=engine.transformManager;val rm=engine.renderableManager
        for(s in transforms){frame.copyInto(s.values,0,s.offset,s.offset+16);tm.setTransform(s.instance,s.values)}
        for(s in morphs){frame.copyInto(s.values,0,s.offset,s.offset+s.values.size);rm.setMorphWeights(s.instance,s.values,0)}
    }
}
