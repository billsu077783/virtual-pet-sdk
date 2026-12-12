import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:virtual_pet_native/virtual_pet_native.dart';
void main(){
 TestWidgetsFlutterBinding.ensureInitialized();
 test('native texture controller sends only lifecycle and scalar commands',() async{
  final calls=<MethodCall>[];
  const channel=MethodChannel('virtual_pet_native/v1');
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(channel,(call) async {
    calls.add(call);if(call.method=='create')return 17;if(call.method=='command')return true;return null;
  });
  final p=await VirtualPetController.create();expect(p.textureId,17);
  expect(await p.command(2,.8),true);await p.setVisible(false);await p.dispose();await p.dispose();
  expect(calls.map((c)=>c.method),['create','command','visible','dispose']);
  expect(calls[1].arguments,{'id':17,'op':2,'value':.8});
  await expectLater(p.command(2),throwsStateError);
  await expectLater(VirtualPetController.create(width:1),throwsArgumentError);
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(channel,null);
 });
}
