import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

/// Experimental Android texture adapter; the native process owns all frame computation.
class VirtualPetController {
  VirtualPetController._(this.textureId);
  static const _channel = MethodChannel('virtual_pet_native/v1');
  final int textureId;
  bool _disposed = false;

  static Future<VirtualPetController> create({int width = 512, int height = 512}) async {
    if (width < 64 || width > 1024 || height < 64 || height > 1024) {
      throw ArgumentError('Texture dimensions must be in [64,1024]');
    }
    final id = await _channel.invokeMethod<int>('create', {'width':width,'height':height});
    if (id == null) throw StateError('Missing texture ID');
    return VirtualPetController._(id);
  }
  Future<bool> command(int op, [double value = 0]) async {
    if (_disposed) throw StateError('Controller disposed');
    if (!value.isFinite) throw ArgumentError('Non-finite command value');
    return await _channel.invokeMethod<bool>('command', {'id':textureId,'op':op,'value':value}) ?? false;
  }
  Future<void> setVisible(bool visible) async {
    if (_disposed) throw StateError('Controller disposed');
    await _channel.invokeMethod<void>('visible', {'id':textureId,'value':visible});
  }
  Future<void> dispose() async {
    if (_disposed) return;
    _disposed = true;
    await _channel.invokeMethod<void>('dispose', {'id':textureId});
  }
  Widget texture() {
    if (_disposed) throw StateError('Controller disposed');
    return Texture(textureId: textureId);
  }
}
