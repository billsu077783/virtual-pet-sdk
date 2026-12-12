import 'dart:async';
import 'dart:convert';

typedef Json = Map<String,dynamic>;
typedef Send = Future<void> Function(String);

class PetChannel {
 PetChannel(this.session,this.send,this.onState,this.onError,{this.timeout=const Duration(seconds:5)});
 final String session;
 final Send send;
 final void Function(Json) onState;
 final void Function(String) onError;
 final Duration timeout;
 final List<_Request> queue=[];
 _Request? active;
 Timer? timer;
 int id=0,sequence=0;
 bool closed=false,connecting=false,ready=false;
 static const methods=['getState','dispatch','setVisible','setAutonomous','pause','resume','reset','dispose'];
 Future<Json> connect() async {
  if(closed||connecting||ready)throw StateError('invalid connect state');
  connecting=true;
  try{return await enqueue('hello',{});}catch(_){close('handshake-failed');rethrow;}finally{connecting=false;}
 }
 Future<Json> request(String method,[Json params=const {}]){
  if(closed||!ready)return Future.error(StateError('not ready'));
  if(!methods.contains(method))return Future.error(ArgumentError('unknown method'));
  return enqueue(method,params);
 }
 Future<Json> enqueue(String method,Json params){
  if(queue.length+(active==null?0:1)>=32)return Future.error(StateError('queue-full'));
  final rid='req-'+(++id).toString();
  final payload=jsonEncode({'version':1,'id':rid,'type':'command','method':method,'params':params});
  if(payload.length>4096)return Future.error(ArgumentError('message too long'));
  final r=_Request(rid,method,jsonEncode({'session':session,'payload':payload}));
  queue.add(r);pump();return r.result.future;
 }
 void pump(){
  if(closed||active!=null||queue.isEmpty)return;
  final r=queue.removeAt(0);active=r;timer=Timer(timeout,()=>close('timeout'));
  unawaited(Future<void>.sync(()=>send(r.raw)).catchError((Object e){close('send-failed');}));
 }
 static Json map(dynamic x)=>Map<String,dynamic>.from(x as Map);
 static bool validState(Json s){
  const keys=['version','revision','ready','loading','disposed','visible','paused','autonomous','profile','time','mode','pending','posture','phase'];
  return s.length==keys.length&&keys.every(s.containsKey)&&s['version']==1&&s['revision'] is int&&(s['revision'] as int)>=0&&
  ['ready','loading','disposed','visible','paused','autonomous'].every((k)=>s[k] is bool)&&
  s['time'] is num&&(s['time'] as num).isFinite&&(s['time'] as num)>=0&&
  ['profile','mode','pending','posture','phase'].every((k)=>s[k]==null||s[k] is String);
 }
 void receive(String raw){
  if(closed||raw.length>16384)return;
  Json outer;try{outer=map(jsonDecode(raw));}catch(_){return;}
  if(outer.length!=2||outer['session']!=session||outer['payload'] is! String)return;
  try{
   final m=map(jsonDecode(outer['payload'] as String));if(m['version']!=1)throw StateError('version');
   if(m['type']=='event'){
    if((!ready&&!connecting)||m['id']!=null||m['sequence']!=sequence+1||
       !['loading','ready','error','state','disposed'].contains(m['event']))throw StateError('event');
    final s=map(m['state']);if(!validState(s))throw StateError('state');sequence++;onState(s);return;
   }
   final r=active;if(r==null||m['id']!=r.id||m['type']!='result'||m['ok'] is! bool)throw StateError('result');
   Json? value;
   if(m['ok']==true){
    value=map(m['value']);
    if(r.method=='hello'&&(value['protocol']!=1||jsonEncode(value['methods'])!=jsonEncode(methods)))throw StateError('handshake');
    final s=r.method=='getState'?value:map(value['state']);
    if(!validState(s)||(r.method=='dispatch'&&value['accepted'] is! bool))throw StateError('state');
    if(r.method=='hello')ready=true;onState(s);
   }else if(m['error'] is! String){throw StateError('error');}
   timer?.cancel();active=null;
   if(value!=null){r.result.complete(value);}else{r.result.completeError(StateError(m['error'] as String));}
   pump();
  }catch(_){close('invalid-response');}
 }
 void close([String reason='closed']){
  if(closed)return;closed=true;ready=false;timer?.cancel();
  final pending=[if(active!=null)active!,...queue];active=null;queue.clear();
  for(final r in pending){if(!r.result.isCompleted)r.result.completeError(StateError(reason));}
  if(reason!='closed')onError(reason);
 }
}
class _Request{
 _Request(this.id,this.method,this.raw);
 final String id,method,raw;
 final result=Completer<Json>();
}
