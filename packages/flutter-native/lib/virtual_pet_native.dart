import 'dart:typed_data';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'src/pet_texture_native.dart' if (dart.library.js_interop) 'src/pet_texture_web.dart';

enum PetAssetProfile { fmc144, synthetic }
enum PetMotion { idle, walk, wave, jump, jumpForward, hop, walkJump, raise, hold, grasp, paw, chop, strike }
enum PetPosture { sit, supine, sideLie, prone }
enum PetEmotion { neutral, happy, laugh, squintSmile, sad, aggrieved, disdain, angry, fierce, clingy, shy, enjoyment, thinking, confused, dizzy, sleepy, sleep, surprised }

/// A scalar, on-demand snapshot. Not a per-frame event or pose transport.
class PetStatus {
  const PetStatus({required this.visible, required this.foreground,
    required this.failed, required this.renderedFrames, required this.profile});
  final bool visible, foreground, failed;
  final int renderedFrames;
  final PetAssetProfile profile;
  factory PetStatus.fromMap(Map<Object?,Object?> m) => PetStatus(
    visible:m['visible'] as bool, foreground:m['foreground'] as bool,
    failed:m['failed'] as bool, renderedFrames:m['renderedFrames'] as int,
    profile:PetAssetProfile.values.byName(m['profile'] as String));
}

/// Native texture candidate. Commands return admission, not animation completion.
/// Asset profile is explicit; a missing real asset never falls back to synthetic.
class VirtualPetController {
  VirtualPetController._(this.textureId,this.profile);
  static const _channel = MethodChannel('virtual_pet_native/v1');
  final int textureId;
  final PetAssetProfile profile;
  Future<void>? _disposal;
  void _checkLive() { if (_disposal != null) throw StateError('Controller disposed'); }

  static Future<VirtualPetController> create({int width = 512, int height = 512,
    PetAssetProfile profile = PetAssetProfile.fmc144, Uint8List? glb}) async {
    if (width < 64 || width > 1024 || height < 64 || height > 1024) {
      throw ArgumentError('Texture dimensions must be in [64,1024]');
    }
    if(glb!=null&&(!kIsWeb||profile!=PetAssetProfile.fmc144))throw ArgumentError('Explicit GLB bytes are supported for real Web profile only');
    final id = await _channel.invokeMethod<int>('create', {'width':width,'height':height,'profile':profile.name,if(glb!=null)'glb':glb});
    if (id == null) throw StateError('Missing texture ID');
    return VirtualPetController._(id,profile);
  }
  Future<bool> _send(String action,[double value=0]) async {
    _checkLive();
    return await _channel.invokeMethod<bool>('command', {'id':textureId,'action':action,'value':value}) ?? false;
  }
  Future<bool> play(PetMotion motion) => _send('motion.${motion.name}');
  Future<bool> enterPosture(PetPosture posture) => _send('posture.${posture.name}');
  Future<bool> exitPosture() => _send('posture.exit');
  Future<bool> setEmotion(PetEmotion emotion,{double intensity=1}) async {
    _checkLive();
    if (!intensity.isFinite || intensity<0 || intensity>1) throw ArgumentError('Intensity must be in [0,1]');
    return _send('emotion.${emotion.name}',intensity);
  }
  Future<bool> tailImpulse(double strength) async {
    _checkLive();
    if (!strength.isFinite || strength.abs()>1) throw ArgumentError('Strength must be in [-1,1]');
    return _send('physics.tailImpulse',strength);
  }
  Future<bool> yawn()=>_send('expression.yawn');
  Future<bool> pause()=>_send('runtime.pause');
  Future<bool> resume()=>_send('runtime.resume');
  Future<bool> reset()=>_send('runtime.reset');
  Future<PetStatus> status() async {
    _checkLive();
    final m=await _channel.invokeMapMethod<Object?,Object?>('status',{'id':textureId});
    if(m==null)throw StateError('Missing native status');
    return PetStatus.fromMap(m);
  }
  Future<void> setVisible(bool visible) async {
    _checkLive();
    await _channel.invokeMethod<void>('visible', {'id':textureId,'value':visible});
  }
  /// Concurrent callers await the same native disposal; terminal even if native fails.
  Future<void> dispose() => _disposal ??= _channel.invokeMethod<void>('dispose', {'id':textureId});
  Widget texture() {
    _checkLive();
    return petTexture(textureId);
  }
}
