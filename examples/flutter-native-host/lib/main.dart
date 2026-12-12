import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/services.dart' show rootBundle;
import 'package:virtual_pet_native/virtual_pet_native.dart';
void main()=>runApp(const MaterialApp(home:PetDemo()));
class PetDemo extends StatefulWidget{
  const PetDemo({super.key});
  @override State<PetDemo> createState()=>_PetDemoState();
}
class _PetDemoState extends State<PetDemo>{
  VirtualPetController? pet;
  String status='Creating native texture';
  bool paused=false;
  static const real=bool.fromEnvironment('FMC_REAL_ASSET');
  @override void initState(){super.initState();load();}
  Future<void> load() async {
    try{
      final data=kIsWeb&&real?await rootBundle.load('assets/fmc144.glb'):null;
      final p=await VirtualPetController.create(profile:real?PetAssetProfile.fmc144:PetAssetProfile.synthetic,glb:data?.buffer.asUint8List(data.offsetInBytes,data.lengthInBytes));
      if(!mounted){await p.dispose();return;}
      setState((){pet=p;status='Native texture: ${p.profile.name}';});
    }catch(e){if(mounted)setState(()=>status=e.toString());}
  }
  Future<void> cmd(Future<bool> Function(VirtualPetController) action) async{
    final p=pet;if(p==null)return;
    try{final ok=await action(p);if(mounted)setState(()=>status=ok?'Command accepted':'Command not admitted');}
    catch(e){if(mounted)setState(()=>status=e.toString());}
  }
  Future<void> inspect() async {
    try{final s=await pet!.status();if(mounted)setState(()=>status='${s.profile.name}: ${s.renderedFrames} frames, failed=${s.failed}');}
    catch(e){if(mounted)setState(()=>status=e.toString());}
  }
  @override void dispose(){pet?.dispose();super.dispose();}
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Virtual Pet Native Texture')),body:Column(children:[
    Padding(padding:const EdgeInsets.all(12),child:Text(status)),
    Expanded(child:Center(child:AspectRatio(aspectRatio:1,child:Stack(fit:StackFit.expand,children:[
      const DecoratedBox(decoration:BoxDecoration(gradient:LinearGradient(colors:[Color(0xffd5e6df),Color(0xffe8d9f0)]))),
      if(pet!=null)pet!.texture(),
    ])))),
    Wrap(spacing:8,children:[
      ElevatedButton(onPressed:pet==null?null:()=>cmd((p)=>p.tailImpulse(.8)),child:const Text('Tail impulse')),
      ElevatedButton(onPressed:pet==null?null:()=>cmd((p)=>p.play(PetMotion.walk)),child:const Text('Walk')),
      ElevatedButton(onPressed:pet==null||!real?null:()=>cmd((p)=>p.play(PetMotion.idle)),child:const Text('Idle')),
      ElevatedButton(onPressed:pet==null?null:()=>cmd((p) async {final ok=await (paused?p.resume():p.pause());if(ok)paused=!paused;return ok;}),child:const Text('Pause / resume')),
      ElevatedButton(onPressed:pet==null?null:()=>cmd((p) async {final ok=await p.reset();if(ok)paused=false;return ok;}),child:const Text('Reset')),
      ElevatedButton(onPressed:pet==null?null:inspect,child:const Text('Status')),
    ]),const SizedBox(height:24)
  ]));
}
