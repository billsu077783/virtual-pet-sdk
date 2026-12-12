import 'dart:js_interop';
import 'dart:typed_data';
import 'dart:ui_web' as ui_web;
import 'package:flutter/services.dart';
import 'package:flutter_web_plugins/flutter_web_plugins.dart';
import 'package:web/web.dart' as web;

@JS('FmcWeb.create')
external JSPromise<_CanvasPet> _create(web.HTMLElement host, JSString profile, JSUint8Array? bytes);
extension type _CanvasPet(JSObject _) implements JSObject {
  external JSBoolean command(JSString action, JSNumber value);
  external void setVisible(JSBoolean value);
  external _CanvasStatus status();
  external void dispose();
}
extension type _CanvasStatus(JSObject _) implements JSObject {
  external JSBoolean get visible;
  external JSBoolean get foreground;
  external JSBoolean get failed;
  external JSNumber get renderedFrames;
  external JSString get profile;
}
class _Entry {
  _Entry(this.host,this.pet);
  final web.HTMLElement host;
  final _CanvasPet pet;
}
/// Web adapter for the same low-frequency channel contract as native.
class VirtualPetWebPlugin {
  static int _next=1;
  static final _pets=<int,_Entry>{};
  static bool _registered=false;
  static void registerWith(Registrar registrar) {
    if(!_registered){
      final ok=ui_web.platformViewRegistry.registerViewFactory(
        'virtual-pet-direct-canvas-v1',
        (int viewId,{Object? params}) {
          final entry=_pets[params];
          if(entry==null)throw StateError('Unknown pet view');
          return entry.host;
        });
      if(!ok)throw StateError('Pet view factory registration failed');
      _registered=true;
    }
    MethodChannel('virtual_pet_native/v1',const StandardMethodCodec(),registrar)
      .setMethodCallHandler(VirtualPetWebPlugin().handleMethodCall);
  }
  Future<Object?> handleMethodCall(MethodCall call) async {
    final a=Map<Object?,Object?>.from(call.arguments as Map);
    try {
      if(call.method=='create'){
        final profile=a['profile'],w=a['width'],h=a['height'],bytes=a['glb'];
        if(!['fmc144','synthetic'].contains(profile)||w is! int||h is! int||w<64||w>1024||h<64||h>1024||
          (profile=='fmc144'&&bytes is! Uint8List)||(profile=='synthetic'&&bytes!=null))throw ArgumentError('Invalid dimensions/profile/asset bytes');
        final host=web.document.createElement('div') as web.HTMLElement;
        host.style.width='100%';host.style.height='100%';host.style.overflow='hidden';
        final pet=await _create(host,(profile as String).toJS,(bytes as Uint8List?)?.toJS).toDart;
        final id=_next++;_pets[id]=_Entry(host,pet);return id;
      }
      final id=a['id'];
      if(call.method=='dispose'){
        final entry=_pets.remove(id);
        if(entry!=null){try{entry.pet.dispose();}finally{entry.host.remove();}}
        return null;
      }
      final p=_pets[id]?.pet;
      if(p==null)throw StateError('Unknown pet');
      switch(call.method){
        case 'command':
          final action=a['action'],v=a['value'];
          if(action is! String||v is! num||!v.isFinite)return false;
          return p.command(action.toJS,v.toDouble().toJS).toDart;
        case 'visible':
          final v=a['value'];if(v is! bool)throw ArgumentError('Invalid visibility');
          p.setVisible(v.toJS);return null;
        case 'status':
          final s=p.status();
          return {'visible':s.visible.toDart,'foreground':s.foreground.toDart,'failed':s.failed.toDart,
            'renderedFrames':s.renderedFrames.toDartInt,'profile':s.profile.toDart};
        default:throw MissingPluginException();
      }
    }on MissingPluginException{rethrow;}catch(e){throw PlatformException(code:'web_pet',message:e.toString());}
  }
}
