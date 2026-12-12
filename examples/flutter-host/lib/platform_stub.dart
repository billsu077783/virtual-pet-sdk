import 'package:flutter/widgets.dart';
Widget petSurface({required String session,required void Function(String) onMessage,
 required void Function(Future<void> Function(String)) onSend,required void Function(String) onError}) =>
 const Center(child:Text('Unsupported platform'));
