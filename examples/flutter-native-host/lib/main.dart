import 'package:flutter/material.dart';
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
  @override void initState(){super.initState();load();}
  Future<void> load() async {
    try{
      final p=await VirtualPetController.create();
      if(!mounted){await p.dispose();return;}
      setState((){pet=p;status='Native texture probe (synthetic unless private FMC144 bundled)';});
    }catch(e){if(mounted)setState(()=>status=e.toString());}
  }
  Future<void> cmd(int op,[double v=0]) async{
    try{final ok=await pet?.command(op,v);if(mounted)setState(()=>status=ok==true?'Command accepted':'Command not admitted');}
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
      ElevatedButton(onPressed:pet==null?null:()=>cmd(2,.8),child:const Text('Tail impulse')),
      ElevatedButton(onPressed:pet==null?null:()=>cmd(3),child:const Text('Walk')),
      ElevatedButton(onPressed:pet==null?null:()=>cmd(8),child:const Text('Idle')),
      ElevatedButton(onPressed:pet==null?null:(){paused=!paused;cmd(paused?5:6);},child:const Text('Pause / resume')),
      ElevatedButton(onPressed:pet==null?null:()=>cmd(7),child:const Text('Reset')),
    ]),const SizedBox(height:24)
  ]));
}
