// JS-compiled Flutter Web only, not Wasm.
import 'dart:async';
import 'dart:html' as html;
import 'dart:ui_web' as ui;
import 'package:flutter/widgets.dart';
Widget petSurface({required String session,required void Function(String) onMessage,
 required void Function(Future<void> Function(String)) onSend,required void Function(String) onError}) =>
 _Surface(session,onMessage,onSend);
class _Surface extends StatefulWidget{
 const _Surface(this.session,this.onMessage,this.onSend);
 final String session;
 final void Function(String) onMessage;
 final void Function(Future<void> Function(String)) onSend;
 @override State<_Surface> createState()=>_SurfaceState();
}
class _SurfaceState extends State<_Surface>{
 late final html.IFrameElement frame;
 late final StreamSubscription<html.MessageEvent> subscription;
 late final String viewType,origin;
 bool dead=false;
 @override void initState(){
  super.initState();viewType='fmc-'+widget.session;origin=html.window.location.origin;
  frame=html.IFrameElement()..setAttribute('sandbox','allow-scripts allow-same-origin');
  frame.style..border='0'..width='100%'..height='100%'..backgroundColor='transparent';
  subscription=html.window.onMessage.listen((e){
   if(!dead&&e.origin==origin&&e.source==frame.contentWindow&&e.data is String)widget.onMessage(e.data as String);
  });
  widget.onSend((raw)async{if(dead)throw StateError('closed');frame.contentWindow?.postMessage(raw,origin);});
  ui.platformViewRegistry.registerViewFactory(viewType,(_)=>frame);
  frame.src=Uri.base.resolve('assets/assets/pet/fmc156.html').replace(queryParameters:{'mode':'web','session':widget.session}).toString();
 }
 @override Widget build(BuildContext context)=>HtmlElementView(viewType:viewType);
 @override void dispose(){dead=true;unawaited(subscription.cancel());frame.src='about:blank';frame.remove();super.dispose();}
}
