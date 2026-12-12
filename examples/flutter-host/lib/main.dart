import 'dart:async';
import 'dart:math';
import 'package:flutter/material.dart';
import 'channel.dart';
import 'platform_surface.dart';
void main()=>runApp(const MaterialApp(home:PetDemo()));
class PetDemo extends StatefulWidget{
 const PetDemo({super.key});
 @override State<PetDemo> createState()=>_PetDemoState();
}
class _PetDemoState extends State<PetDemo> with WidgetsBindingObserver{
 late final String session;
 late final Widget surface;
 PetChannel? channel;
 Send? send;
 Json state={};
 String status='Waiting for local page';
 bool connected=false,visible=true;
 Timer? startup;
 @override void initState(){
  super.initState();WidgetsBinding.instance.addObserver(this);
  final random=Random.secure();session=List.generate(24,(_)=>random.nextInt(256).toRadixString(16).padLeft(2,'0')).join();
  startup=Timer(const Duration(seconds:30),()=>error('local page handshake timeout'));
  surface=petSurface(session:session,onMessage:receive,onSend:(s)=>send=s,onError:error);
 }
 void error(String e){if(mounted)setState(()=>status=e);}
 void receive(String raw){
  if(!mounted)return;
  if(raw=='FMC_READY:'+session&&channel==null&&send!=null){
   startup?.cancel();
   final c=PetChannel(session,send!,(s){if(mounted)setState(()=>state=s);},error);channel=c;
   unawaited(()async{try{await c.connect();if(!mounted)return;setState((){connected=true;status='Protocol v1 connected';});await c.request('setVisible',{'value':visible});}catch(e){error(e.toString());}}());return;
  }
  channel?.receive(raw);
 }
 Future<void> command(String method,[Json params=const {}])async{try{await channel?.request(method,params);}catch(e){error(e.toString());}}
 @override void didChangeAppLifecycleState(AppLifecycleState s){
  visible=s==AppLifecycleState.resumed;if(connected&&state['disposed']!=true)unawaited(command('setVisible',{'value':visible}));
 }
 @override Widget build(BuildContext context){
  final live=connected&&channel?.ready==true&&state['disposed']!=true,ready=live&&state['ready']==true;
  return Scaffold(appBar:AppBar(title:const Text('Virtual Pet · FMC156')),body:Column(children:[
   Expanded(child:surface),Text(status+' · '+(state['mode']?.toString()??'no model')),
   Wrap(spacing:8,children:[
    for(final e in ['tap','pet','rest','sleep','wake','stop'])TextButton(onPressed:ready?()=>command('dispatch',{'type':e}):null,child:Text(e)),
    TextButton(onPressed:live?()=>command('pause'):null,child:const Text('Pause')),
    TextButton(onPressed:live?()=>command('resume'):null,child:const Text('Resume')),
    TextButton(onPressed:ready?()=>command('reset'):null,child:const Text('Reset')),
    TextButton(onPressed:live?()=>command('dispose'):null,child:const Text('Dispose')),
   ])]));
 }
 @override void dispose(){WidgetsBinding.instance.removeObserver(this);startup?.cancel();channel?.close();super.dispose();}
}
