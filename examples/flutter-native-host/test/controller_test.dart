import 'dart:async';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:virtual_pet_native/virtual_pet_native.dart';
void main(){
 TestWidgetsFlutterBinding.ensureInitialized();
 test('typed commands, explicit profile, scalar status and concurrent disposal',() async{
  final calls=<MethodCall>[];final disposal=Completer<void>();
  const channel=MethodChannel('virtual_pet_native/v1');
  final messenger=TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
  messenger.setMockMethodCallHandler(channel,(call) async {
    calls.add(call);
    if(call.method=='create')return 17;
    if(call.method=='command')return true;
    if(call.method=='status')return {'visible':true,'foreground':false,'failed':false,'renderedFrames':42,'profile':'synthetic'};
    if(call.method=='dispose')await disposal.future;
    return null;
  });
  final p=await VirtualPetController.create(profile:PetAssetProfile.synthetic);expect(p.textureId,17);
  expect(calls.first.arguments,{'width':512,'height':512,'profile':'synthetic'});
  expect(await p.tailImpulse(.8),true);
  expect(await p.setEmotion(PetEmotion.clingy,intensity:.5),true);
  expect(await p.play(PetMotion.walk),true);
  expect(await p.enterPosture(PetPosture.prone),true);
  final s=await p.status();expect(s.renderedFrames,42);expect(s.profile,PetAssetProfile.synthetic);expect(s.foreground,false);
  await expectLater(p.tailImpulse(2),throwsArgumentError);
  await expectLater(p.setEmotion(PetEmotion.happy,intensity:double.nan),throwsArgumentError);
  await p.setVisible(false);
  final a=p.dispose(),b=p.dispose();expect(identical(a,b),true);disposal.complete();await a;await b;
  expect(calls.map((c)=>c.method),['create','command','command','command','command','status','visible','dispose']);
  expect(calls[1].arguments,{'id':17,'action':'physics.tailImpulse','value':.8});
  expect(calls[2].arguments,{'id':17,'action':'emotion.clingy','value':.5});
  expect(calls[3].arguments,{'id':17,'action':'motion.walk','value':0.0});
  expect(calls[4].arguments,{'id':17,'action':'posture.prone','value':0.0});
  await expectLater(p.pause(),throwsStateError);
  await expectLater(VirtualPetController.create(width:1),throwsArgumentError);
  messenger.setMockMethodCallHandler(channel,null);
 });
}
