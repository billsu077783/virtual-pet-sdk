Pod::Spec.new do |s|
  s.name = 'VirtualPetNativeView'
  s.version = '0.0.1'
  s.summary = 'Experimental Virtual Pet native RN view'
  s.homepage = 'https://github.com/billsu077783/virtual-pet-sdk'
  s.license = { :type => 'Proprietary', :text => 'Internal qualification only' }
  s.author = { 'Virtual Pet SDK' => 'dev@localhost' }
  s.source = { :path => '.' }
  s.platform = :ios, '15.1'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.{h,hpp,mm,swift}'
  s.public_header_files = 'FmcMetalPetView.h'
  s.vendored_libraries = 'Vendor/lib/*.a'
  s.resource_bundles = { 'FmcNativeResources' => ['Assets/*'] }
  s.frameworks = 'UIKit', 'Metal', 'MetalKit', 'QuartzCore', 'CoreVideo', 'CoreGraphics', 'Foundation', 'IOSurface', 'CoreFoundation', 'OpenGLES'
  s.libraries = 'c++'
  s.pod_target_xcconfig = { 'CLANG_CXX_LANGUAGE_STANDARD' => 'c++20', 'DEFINES_MODULE' => 'YES', 'SWIFT_COMPILATION_MODE' => 'wholemodule', 'HEADER_SEARCH_PATHS' => '"${PODS_TARGET_SRCROOT}/Vendor/include"' }
end
