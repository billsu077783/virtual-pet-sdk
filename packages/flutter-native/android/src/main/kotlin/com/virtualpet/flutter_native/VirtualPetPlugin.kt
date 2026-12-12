package com.virtualpet.flutter_native

import android.app.Activity
import android.app.Application
import android.os.Bundle
import com.google.android.filament.utils.Utils
import io.flutter.embedding.engine.plugins.FlutterPlugin
import io.flutter.embedding.engine.plugins.activity.ActivityAware
import io.flutter.embedding.engine.plugins.activity.ActivityPluginBinding
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

class VirtualPetPlugin:FlutterPlugin,ActivityAware,MethodChannel.MethodCallHandler,Application.ActivityLifecycleCallbacks {
    private var binding:FlutterPlugin.FlutterPluginBinding?=null
    private var channel:MethodChannel?=null
    private var activity:Activity?=null
    private var foreground=false
    private val pets=mutableMapOf<Long,TexturePet>()
    override fun onAttachedToEngine(b:FlutterPlugin.FlutterPluginBinding){
        Utils.init();binding=b;channel=MethodChannel(b.binaryMessenger,"virtual_pet_native/v1").also{it.setMethodCallHandler(this)}
    }
    override fun onDetachedFromEngine(b:FlutterPlugin.FlutterPluginBinding){
        detachActivity();channel?.setMethodCallHandler(null);channel=null
        for(p in pets.values)try{p.close()}catch(e:Throwable){android.util.Log.e("VirtualPetNative","Dispose",e)}
        pets.clear();binding=null
    }
    override fun onAttachedToActivity(b:ActivityPluginBinding){activity=b.activity;b.activity.application.registerActivityLifecycleCallbacks(this);setForeground(true)}
    override fun onReattachedToActivityForConfigChanges(b:ActivityPluginBinding)=onAttachedToActivity(b)
    override fun onDetachedFromActivityForConfigChanges()=detachActivity()
    override fun onDetachedFromActivity()=detachActivity()
    private fun detachActivity(){setForeground(false);activity?.application?.unregisterActivityLifecycleCallbacks(this);activity=null}
    private fun setForeground(v:Boolean){foreground=v;pets.values.forEach{it.setForeground(v)}}
    override fun onMethodCall(call:MethodCall,result:MethodChannel.Result){
        try{
            when(call.method){
                "create"->{
                    val w=checkNotNull(call.argument<Int>("width"));val h=checkNotNull(call.argument<Int>("height"));check(w in 64..1024&&h in 64..1024)
                    check(pets.size<4){"Diagnostic instance limit"}
                    val profile=checkNotNull(call.argument<String>("profile"));check(profile in listOf("fmc144","synthetic"))
                    val b=checkNotNull(binding);val producer=b.textureRegistry.createSurfaceProducer()
                    val p=TexturePet(b.applicationContext,producer,w,h,profile=="fmc144")
                    try{p.initialize();p.setForeground(foreground);pets[p.id]=p;result.success(p.id)}catch(e:Throwable){p.close();throw e}
                }
                "command"->{val p=pet(call);val action=checkNotNull(call.argument<String>("action"));val v=checkNotNull(call.argument<Number>("value")).toDouble();result.success(p.command(action,v))}
                "status"->{result.success(pet(call).status())}
                "visible"->{pet(call).setVisible(checkNotNull(call.argument<Boolean>("value")));result.success(null)}
                "dispose"->{val id=checkNotNull(call.argument<Number>("id")).toLong();pets.remove(id)?.close();result.success(null)}
                else->result.notImplemented()
            }
        }catch(e:Throwable){result.error("native_pet",e.message?:e.javaClass.simpleName,null)}
    }
    private fun pet(c:MethodCall)=checkNotNull(pets[checkNotNull(c.argument<Number>("id")).toLong()]){"Unknown texture"}
    override fun onActivityResumed(a:Activity){if(a===activity)setForeground(true)}
    override fun onActivityPaused(a:Activity){if(a===activity)setForeground(false)}
    override fun onActivityStopped(a:Activity){if(a===activity)setForeground(false)}
    override fun onActivityCreated(a:Activity,s:Bundle?){}
    override fun onActivityStarted(a:Activity){}
    override fun onActivitySaveInstanceState(a:Activity,s:Bundle){}
    override fun onActivityDestroyed(a:Activity){if(a===activity)detachActivity()}
}
