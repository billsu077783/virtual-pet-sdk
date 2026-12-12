package com.virtualpet.flutter_native
import android.content.Context
import io.flutter.view.TextureRegistry

/** Flutter ownership adapter; all GPU and runtime work lives in SurfacePet. */
internal class TexturePet(context:Context,private val producer:TextureRegistry.SurfaceProducer,
                          private val width:Int,private val height:Int,real:Boolean):AutoCloseable,TextureRegistry.SurfaceProducer.Callback {
    private val pet=SurfacePet(context,width,height,real)
    private var closed=false
    val id:Long get()=producer.id()
    fun initialize(){
        pet.initialize()
        producer.setSize(width,height);producer.setCallback(this);pet.attach(producer.surface)
    }
    override fun onSurfaceAvailable(){if(!closed)try{pet.attach(producer.surface)}catch(e:Throwable){pet.fail(e)}}
    override fun onSurfaceCleanup(){if(!closed)pet.detach()}
    fun setForeground(value:Boolean)=pet.setForeground(value)
    fun setVisible(value:Boolean)=pet.setVisible(value)
    fun command(action:String,value:Double)=pet.command(action,value)
    fun status()=pet.status()
    override fun close(){if(closed)return;closed=true;producer.setCallback(null);try{pet.close()}finally{producer.release()}}
}
