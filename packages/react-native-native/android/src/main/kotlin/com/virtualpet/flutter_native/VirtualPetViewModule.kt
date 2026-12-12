package com.virtualpet.flutter_native

import android.content.Context
import android.graphics.SurfaceTexture
import android.view.Surface
import android.view.TextureView
import android.view.View
import android.widget.LinearLayout
import com.google.android.filament.utils.Utils
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.views.ExpoView

class VirtualPetViewModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("VirtualPetNativeView")
        View(VirtualPetView::class) {
            Prop("profile") { view:VirtualPetView, profile:String -> view.setProfile(profile) }
            Prop("active") { view:VirtualPetView, active:Boolean -> view.setActive(active) }
            OnViewDidUpdateProps { view -> view.prepare() }
            OnViewDestroys { view -> view.close() }
            AsyncFunction("command") { view:VirtualPetView, action:String, value:Double -> view.command(action,value) }
            AsyncFunction("status") { view:VirtualPetView -> view.status() }
        }
    }
}

/** Native RN TextureView, no HTML, JS frame loop or pixel readback.
 * The SurfacePet owns the exact same native renderer used by Flutter. */
class VirtualPetView(context:Context,appContext:AppContext):ExpoView(context,appContext),TextureView.SurfaceTextureListener {
    override val shouldUseAndroidLayout=true
    private val texture=TextureView(context)
    private var profile="fmc144"
    private var active=true
    private var configured=false
    private var closed=false
    private var pet:SurfacePet?=null
    private var surface:Surface?=null
    private var error:String?=null
    init {
        Utils.init()
        texture.isOpaque=false
        texture.surfaceTextureListener=this
        addView(texture,LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,LinearLayout.LayoutParams.MATCH_PARENT))
    }
    fun setProfile(value:String){
        if(value==profile)return
        if(configured){error="Profile changes require remount";pet?.setVisible(false);return}
        profile=value
    }
    fun setActive(value:Boolean){active=value;updateVisibility()}
    fun prepare(){
        if(closed||configured)return
        configured=true
        if(profile!="fmc144"&&profile!="synthetic"){error="Invalid asset profile";return}
        // Delay native allocation until the host is actually attached and has a surface.
        if(texture.isAvailable&&isAttachedToWindow)texture.surfaceTexture?.let{open(it)}
    }
    private fun open(st:SurfaceTexture){
        if(closed||!configured||error!=null||surface!=null||!isAttachedToWindow)return
        try {
            // Fixed square diagnostic render target; RN demo uses square layout.
            st.setDefaultBufferSize(512,512)
            val p=pet?:SurfacePet(context,512,512,profile=="fmc144").also{pet=it;it.initialize()}
            surface=Surface(st)
            p.attach(checkNotNull(surface))
            updateVisibility()
        }catch(e:Throwable){
            error=e.message?:e.javaClass.simpleName
            try{pet?.close()}finally{pet=null;surface?.release();surface=null}
        }
    }
    private fun releaseSurface(){
        try{pet?.detach()}finally{surface?.release();surface=null}
    }
    private fun updateVisibility(){
        pet?.setForeground(isAttachedToWindow&&windowVisibility==View.VISIBLE&&hasWindowFocus())
        pet?.setVisible(active&&visibility==View.VISIBLE&&error==null)
    }
    override fun onAttachedToWindow(){super.onAttachedToWindow();if(texture.isAvailable)texture.surfaceTexture?.let{open(it)};updateVisibility()}
    override fun onDetachedFromWindow(){pet?.setForeground(false);releaseSurface();super.onDetachedFromWindow()}
    override fun onWindowVisibilityChanged(visibility:Int){super.onWindowVisibilityChanged(visibility);updateVisibility()}
    override fun onWindowFocusChanged(hasWindowFocus:Boolean){super.onWindowFocusChanged(hasWindowFocus);updateVisibility()}
    override fun onVisibilityChanged(changedView:View,visibility:Int){super.onVisibilityChanged(changedView,visibility);updateVisibility()}
    override fun onSurfaceTextureAvailable(st:SurfaceTexture,width:Int,height:Int){open(st)}
    override fun onSurfaceTextureSizeChanged(st:SurfaceTexture,width:Int,height:Int){st.setDefaultBufferSize(512,512)}
    override fun onSurfaceTextureUpdated(st:SurfaceTexture){}
    override fun onSurfaceTextureDestroyed(st:SurfaceTexture):Boolean{releaseSurface();return true}
    fun command(action:String,value:Double):Boolean{
        if(closed||error!=null)return false
        return try{pet?.command(action,value)?:false}catch(e:Throwable){error=e.message?:e.javaClass.simpleName;false}
    }
    fun status():Map<String,Any?>{
        val p=pet
        val state=p?.status()?:mapOf("profile" to profile,"visible" to false,"foreground" to false,"failed" to false,"renderedFrames" to 0)
        return state+mapOf("ready" to (p!=null&&surface!=null&&error==null&&state["failed"]!=true),"failed" to (error!=null||state["failed"]==true),"error" to error)
    }
    fun close(){
        if(closed)return;closed=true;texture.surfaceTextureListener=null
        try{pet?.close()}finally{pet=null;surface?.release();surface=null}
    }
}
