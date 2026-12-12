# FMC156 — Flutter host candidate

FMC155 Precheck 48921617404 and Blender environment 48921617403 passed. Local Node 22.16.0 and Blender binary present; Flutter/Dart unavailable and GitHub DNS unavailable.

New fmc156.html uses shared FMC152 host and FMC155 endpoint, exact FMC144 profile. Native WebView candidate uses named JS channel and fixed receiver, exact local navigation URL, ephemeral IPv4 loopback HTTP serving allowlisted Flutter assets under per-instance token. CSP restricts scripts and connections to self. Web uses same-origin iframe and source/origin checks, JS-compiled Flutter Web only (not Wasm). Transparent rendering, tap, combined page/context/external visibility and disposal cleanup. Dart client supports ordered bounded commands, correlation and timeout; no automatic retry. Session ID is not authentication; loopback is not a security boundary against malicious local apps.

At repository root: npm ci && npm run build; then node tools/flutter/prepare-demo.mjs .local/flutter-demo /private/FMC144-representative-runtime.glb ; cd .local/flutter-demo ; flutter pub get ; flutter run -d chrome or flutter run -d device. Fresh output only; use --no-model for compile-only checks. Model size and SHA-256 checked before packaging. Do not deploy private Web assets to public hosting. Native cleartext/ATS settings, device lifecycle, GPU, pointer and transparency require actual device checks. No final backend selection.

Actual JS tool execution: 7 platform-link assertions passed; same Node test included. Dedicated Flutter CI adds Dart test/analyze/Web build/Android debug build, no iOS build on Linux. Local full npm/Dart/Flutter/device tests not run; CI pending. Direct webview_flutter pin 4.13.0, SDK 3.35.5; transitive versions not yet frozen. FMC144 unchanged and not restored this turn, FMC114 remains missing. PR Draft, no production admission.

## Android CI correction
Run 48922330066 completed Dart test, analysis (two nonfatal issues), and Flutter Web build; Android assembleDebug failed with `25.0.5.1` after runner reported JDK 25.0.5 and Gradle 8.12. Pin Temurin JDK 17 via setup-java and explicitly configure Flutter JDK path; replacement analysis options remove missing generated flutter_lints include. Android rebuild required, not yet verified. Embedded page CSP explicitly admits local blob reads needed by GLTF texture decoding, not remote connections.
