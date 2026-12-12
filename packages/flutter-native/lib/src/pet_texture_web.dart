import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
Widget petTexture(int id) => HtmlElementView(
  viewType:'virtual-pet-direct-canvas-v1',
  creationParams:id,
  creationParamsCodec:const StandardMessageCodec(),
);
