package com.virtualpet.flutter_native

import android.content.Context
import android.view.Choreographer
import com.google.android.filament.*
import com.google.android.filament.gltfio.*
import com.virtualpet.nativeprobe.KernelRig
import com.virtualpet.nativeprobe.MobileKernel
import io.flutter.view.TextureRegistry
import java.nio.ByteBuffer
import java.security.MessageDigest
import kotlin.math.max

/** Owns a native Filament surface, kernel and rig. All calls on platform main thread. */
internal class TexturePet(private val context:Context, private val producer:TextureRegistry.SurfaceProducer,
                          private val width:Int,private val height:Int,val real:Boolean):AutoCloseable,Choreographer.FrameCallback,TextureRegistry.SurfaceProducer.Callback {
    private var engine:Engine?=null
    private var renderer:Renderer?=null
    private var scene:Scene?=null
    private var view:View?=null
    private var camera:Camera?=null
    private var cameraEntity=0
    private var light=0
    private var material:UbershaderProvider?=null
    private var loader:AssetLoader?=null
    private var resources:ResourceLoader?=null
    private var asset:FilamentAsset?=null
    private var kernel:MobileKernel?=null
    private var rig:KernelRig?=null
    private var swap:SwapChain?=null
    private var closed=false
    private var failed=false
    private var foreground=false
    private var visible=true
    private var scheduled=false
    private var previous=0L
    private var renderedFrames=0L
    val id:Long get()=producer.id()
    private val choreographer=Choreographer.getInstance()
    fun initialize(){
        val bytes=context.assets.open(if(real)"fmc144.glb" else "native-probe.glb").use{it.readBytes()}
        if(real){val hash=MessageDigest.getInstance("SHA-256").digest(bytes).joinToString(""){"%02x".format(it.toInt() and 255)}
            check(bytes.size==36344340&&hash=="9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16"){"FMC144 integrity failure"}}
        val e=Engine.create();engine=e
        val r=e.createRenderer();renderer=r
        r.clearOptions=Renderer.ClearOptions().apply{clear=true;clearColor=floatArrayOf(0f,0f,0f,0f)}
        val sc=e.createScene();scene=sc
        cameraEntity=EntityManager.get().create()
        val cam=e.createCamera(cameraEntity);camera=cam
        val v=e.createView();view=v;v.scene=sc;v.camera=cam;v.blendMode=View.BlendMode.TRANSLUCENT
        v.viewport=Viewport(0,0,width,height)
        light=EntityManager.get().create()
        LightManager.Builder(LightManager.Type.DIRECTIONAL).color(1f,.95f,.88f).intensity(100000f).direction(-.4f,-.8f,-.6f).castShadows(false).build(e,light)
        sc.addEntity(light)
        val mat=UbershaderProvider(e);material=mat
        val l=AssetLoader(e,mat,EntityManager.get());loader=l
        val res=ResourceLoader(e,true);resources=res
        val glb=ByteBuffer.allocateDirect(bytes.size).apply{put(bytes);flip()}
        val a=checkNotNull(l.createAsset(glb));asset=a;res.loadResources(a);a.releaseSourceData()
        sc.addEntities(a.entities)
        val c=a.boundingBox.center;val h=a.boundingBox.halfExtent
        val radius=max(.1f,max(h[0],max(h[1],h[2]))).toDouble()
        cam.lookAt(c[0].toDouble(),c[1]+radius*.15,c[2]+radius*3.5,c[0].toDouble(),c[1].toDouble(),c[2].toDouble(),0.0,1.0,0.0)
        cam.setProjection(34.0,width.toDouble()/height,0.001,radius*100,Camera.Fov.VERTICAL)
        val k=MobileKernel(context.assets.open("fmc-mobile.js").use{it.readBytes()},if(real)bytes else null);kernel=k
        rig=KernelRig(e,a,k.layout,k.frame.size,real)
        check(k.command(1));if(!real)check(k.command(3))
        k.step(0.0);checkNotNull(rig).apply(k.frame);a.instance.animator.updateBoneMatrices()
        producer.setSize(width,height);producer.setCallback(this);attach()
    }
    private fun attach(){
        if(closed||failed||swap!=null)return
        val e=checkNotNull(engine)
        swap=e.createSwapChain(producer.surface,SwapChainFlags.CONFIG_TRANSPARENT)
        previous=0L;schedule()
    }
    private fun detach(){
        unschedule()
        swap?.let{val e=checkNotNull(engine);e.destroySwapChain(it);e.flushAndWait()}
        swap=null
    }
    override fun onSurfaceAvailable(){if(!closed&&!failed)try{attach()}catch(e:Throwable){fail(e)}}
    override fun onSurfaceCleanup(){if(!closed)detach()}
    fun setForeground(value:Boolean){foreground=value;if(value)schedule() else unschedule()}
    fun setVisible(value:Boolean){visible=value;if(value)schedule() else unschedule()}
    fun command(action:String,value:Double):Boolean{check(!closed&&!failed);val op=PetCommands.resolve(action,value,real)?:return false
        return try{checkNotNull(kernel).command(op,value)}catch(e:Throwable){fail(e);throw e}
    }
    fun status():Map<String,Any> = mapOf("profile" to if(real)"fmc144" else "synthetic","visible" to visible,"foreground" to foreground,"failed" to failed,"renderedFrames" to renderedFrames)
    private fun schedule(){if(!closed&&!failed&&foreground&&visible&&swap!=null&&!scheduled){scheduled=true;choreographer.postFrameCallback(this)}}
    private fun unschedule(){choreographer.removeFrameCallback(this);scheduled=false;previous=0L}
    override fun doFrame(t:Long){
        scheduled=false
        if(closed||failed||!foreground||!visible)return
        val chain=swap?:return
        try{
            val dt=if(previous==0L)0.0 else ((t-previous)/1e9).let{if(it in 0.0..0.25)it.coerceAtMost(.12) else 0.0};previous=t
            val k=checkNotNull(kernel);k.step(dt);checkNotNull(rig).apply(k.frame)
            checkNotNull(asset).instance.animator.updateBoneMatrices()
            val r=checkNotNull(renderer);if(r.beginFrame(chain,t)){r.render(checkNotNull(view));r.endFrame();renderedFrames++}
            schedule()
        }catch(e:Throwable){fail(e)}
    }
    private fun fail(error:Throwable){failed=true;unschedule();android.util.Log.e("VirtualPetNative","Texture frame failed",error)}
    override fun close(){
        if(closed)return;closed=true;unschedule();producer.setCallback(null)
        try{
            detach();kernel?.close();kernel=null;rig=null
            val e=engine
            if(e!=null){
                resources?.asyncCancelLoad();resources?.evictResourceData()
                asset?.let{scene?.removeEntities(it.entities);loader?.destroyAsset(it)};asset=null
                loader?.destroy();material?.destroyMaterials();material?.destroy();resources?.destroy()
                if(light!=0){e.destroyEntity(light);EntityManager.get().destroy(light)}
                renderer?.let{e.destroyRenderer(it)};view?.let{e.destroyView(it)};scene?.let{e.destroyScene(it)}
                if(cameraEntity!=0){e.destroyCameraComponent(cameraEntity);EntityManager.get().destroy(cameraEntity)}
                e.flushAndWait();e.destroy();engine=null
            }
        }finally{producer.release()}
    }
}
