import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:virtual_pet_flutter_demo/channel.dart';
void main(){
 test('Dart client handshake, request correlation, close',()async{
  const session='dart_session_12345678';
  final sent=<String>[],errors=<String>[],states=<Json>[];
  final c=PetChannel(session,(raw)async{sent.add(raw);},states.add,errors.add);
  final s=<String,dynamic>{'version':1,'revision':0,'ready':false,'loading':false,'disposed':false,'visible':true,'paused':false,'autonomous':true,'profile':null,'time':0,'mode':null,'pending':null,'posture':null,'phase':null};
  String result(int id,Json value)=>jsonEncode({'session':session,'payload':jsonEncode({'version':1,'id':'req-'+id.toString(),'type':'result','ok':true,'value':value})});
  final h=c.connect();expect(sent.length,1);c.receive(result(1,{'protocol':1,'methods':PetChannel.methods,'state':s}));await h;expect(c.ready,true);
  final p=c.request('pause');c.receive(result(2,{'state':{...s,'paused':true}}));await p;expect(states.last['paused'],true);
  final pending=c.request('getState');final checked=expectLater(pending,throwsStateError);c.close();await checked;expect(c.ready,false);expect(errors,isEmpty);
 });
}
