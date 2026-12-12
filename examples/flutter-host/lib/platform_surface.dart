import 'package:flutter/widgets.dart';
import 'platform_stub.dart'
 if (dart.library.io) 'platform_native.dart'
 if (dart.library.html) 'platform_web.dart' as implementation;
Widget petSurface({required String session,required void Function(String) onMessage,
 required void Function(Future<void> Function(String)) onSend,required void Function(String) onError}) =>
 implementation.petSurface(session:session,onMessage:onMessage,onSend:onSend,onError:onError);
