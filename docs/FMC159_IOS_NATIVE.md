# FMC159 — native iOS Metal qualification candidate

FMC158 Android native run 48923267450 failed before compiling: sdkmanager command not found (exit 127). Added explicit android-actions/setup-android@v3 and SDK platform/build-tools installation. Main precheck 48923267353 and Blender 48923267352 succeeded. Rebuild required.

iOS independent Objective-C++ UIKit/MTKView + Filament METAL candidate, same version 1.68.2 as Android. No WebView, JavaScript, HTTP, or HTML. Uses gltfio UbershaderProvider, ResourceLoader, PNG/JPEG/KTX decoder, local bundled exact FMC144 (36344340 bytes and SHA256 check) or clearly identified shared synthetic skin+morph fixture, native Animator clip, resize, activity pause/resume, native engine/scene cleanup. This is authored-clip qualification, NOT three-system parity or final transparent texture adapter. No private model in public CI. Native iOS CI obtains official archive, verifies SHA256 from GitHub release API, generates Xcode project, compiles unsigned iphoneos app. Static lib/archive layout and link dependency list are based on exact tag sample, still require real build confirmation. No simulator or physical device rendering performed.

Upstream reference: https://github.com/google/filament/tree/v1.68.2/ios/samples/hello-gltf ; https://github.com/google/filament/releases/tag/v1.68.2 ; https://google.github.io/filament/samples/ios.html . The iOS release SHA256 is c3faab9311f708845cad143d23705979b026b9e32acd62c2c259becc1d67844d.

Local environment is not macOS; Xcode unavailable, no local Android compile or native device acceptance. No asset changes. Next confirm both native compile gates, then extract renderer-neutral pose mapping and test native rig/morph application with exact private FMC144. PR remains Draft.
