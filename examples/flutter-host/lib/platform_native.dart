import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:webview_flutter/webview_flutter.dart';

Widget petSurface({required String session,required void Function(String) onMessage,
 required void Function(Future<void> Function(String)) onSend,required void Function(String) onError}) =>
 _Surface(session,onMessage,onSend,onError);
class _Surface extends StatefulWidget{
 const _Surface(this.session,this.onMessage,this.onSend,this.onError);
 final String session;
 final void Function(String) onMessage,onError;
 final void Function(Future<void> Function(String)) onSend;
 @override State<_Surface> createState()=>_SurfaceState();
}
class _SurfaceState extends State<_Surface>{
 HttpServer? server;
 WebViewController? controller;
 Uri? page;
 bool dead=false;
 @override void initState(){super.initState();unawaited(start());}
 Future<void> start()async{
  try{
   final manifest=await AssetManifest.loadFromAssetBundle(rootBundle);
   const prefix='assets/pet/';
   final allow=manifest.listAssets().where((p)=>p.startsWith(prefix)).toSet();
   final s=await HttpServer.bind(InternetAddress.loopbackIPv4,0);
   if(dead){await s.close(force:true);return;}server=s;
   final path='/'+widget.session+'/';
   page=Uri(scheme:'http',host:'127.0.0.1',port:s.port,path:path+'fmc156.html',queryParameters:{'mode':'native','session':widget.session});
   s.listen((r)async{
    try{
     if(r.method!='GET'||!r.uri.path.startsWith(path)){r.response.statusCode=404;return;}
     final key=prefix+r.uri.path.substring(path.length);
     if(!allow.contains(key)){r.response.statusCode=404;return;}
     final data=await rootBundle.load(key),ext=key.split('.').last;
     final mime={'html':'text/html; charset=utf-8','js':'text/javascript; charset=utf-8','mjs':'text/javascript; charset=utf-8','css':'text/css','json':'application/json','glb':'model/gltf-binary'};
     r.response.headers.set('Content-Type',mime[ext]??'application/octet-stream');
     r.response.headers.set('Cache-Control','no-store');r.response.headers.set('X-Content-Type-Options','nosniff');
     r.response.add(data.buffer.asUint8List(data.offsetInBytes,data.lengthInBytes));
    }catch(_){r.response.statusCode=404;}finally{await r.response.close();}
   });
   final c=WebViewController();
   await c.setJavaScriptMode(JavaScriptMode.unrestricted);
   await c.setBackgroundColor(const Color(0x00000000));
   await c.setNavigationDelegate(NavigationDelegate(onNavigationRequest:(r)=>r.url==page.toString()?NavigationDecision.navigate:NavigationDecision.prevent));
   await c.addJavaScriptChannel('FmcBridge',onMessageReceived:(m){if(!dead)widget.onMessage(m.message);});
   if(dead){await c.removeJavaScriptChannel('FmcBridge');return;}controller=c;
   widget.onSend((raw)async{
    if(dead||await c.currentUrl()!=page.toString())throw StateError('untrusted page');
    await c.runJavaScript('window.fmcReceive('+jsonEncode(raw)+')');
   });
   await c.loadRequest(page!);if(!dead)setState((){});
  }catch(e){if(!dead)widget.onError(e.toString());await server?.close(force:true);}
 }
 @override Widget build(BuildContext context)=>controller==null?const Center(child:Text('Preparing local assets')):WebViewWidget(controller:controller!);
 @override void dispose(){
  dead=true;final c=controller;if(c!=null)unawaited(c.removeJavaScriptChannel('FmcBridge').catchError((Object _){}));
  final s=server;if(s!=null)unawaited(s.close(force:true).then<void>((_){}));
  super.dispose();
 }
}
