import 'package:flutter/widgets.dart';
Widget petTexture(int id) => HtmlElementView(
  key:ValueKey(id),
  viewType:'virtual-pet-direct-canvas-v1',
  creationParams:id,
);
