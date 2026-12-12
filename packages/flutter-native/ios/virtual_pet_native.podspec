Pod::Spec.new do |s|
  s.name = 'virtual_pet_native'
  s.version = '0.0.1'
  s.summary = 'Experimental Virtual Pet native texture adapter'
  s.homepage = 'https://github.com/billsu077783/virtual-pet-sdk'
  s.license = { :type => 'Proprietary', :text => 'Internal qualification only' }
  s.author = { 'Virtual Pet SDK' => 'dev@localhost' }
  s.source = { :path => '.' }
  s.source_files = 'Classes/**/*.{h,hpp,mm}'
  s.public_header_files = 'Classes/VirtualPetPlugin.h'
  s.dependency 'Flutter'
  s.platform = :ios, '15.0'
  s.static_framework = true
  s.vendored_libraries = 'Vendor/lib/*.a'
  s.resource_bundles = { 'FmcNativeResources' => ['Assets/*'] }
  s.frameworks = 'UIKit', 'Metal', 'MetalKit', 'QuartzCore', 'CoreVideo', 'CoreGraphics', 'Foundation', 'IOSurface', 'CoreFoundation', 'OpenGLES'
  s.libraries = 'c++'
  s.pod_target_xcconfig = { 'CLANG_CXX_LANGUAGE_STANDARD' => 'c++20', 'DEFINES_MODULE' => 'YES', 'HEADER_SEARCH_PATHS' => '"${PODS_TARGET_SRCROOT}/Vendor/include"' }
end
