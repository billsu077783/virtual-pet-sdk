#import "VirtualPetPlugin.h"
#import <CoreVideo/CoreVideo.h>
#import <QuartzCore/QuartzCore.h>
#include "NativeProbe.hpp"
#include "PetCommands.hpp"

// Flutter raster thread reads only the retained completed buffer; main thread owns Filament.
@interface FmcTexturePet : NSObject <FlutterTexture>
@property(nonatomic) int64_t textureId;
@property(nonatomic) BOOL visible;
@property(nonatomic) BOOL failed;
@property(nonatomic) BOOL real;
@property(nonatomic) NSUInteger renderedFrames;
- (BOOL)initializeWidth:(NSUInteger)width height:(NSUInteger)height bundle:(NSBundle*)bundle real:(BOOL)real;
- (BOOL)tick:(double)now;
- (int)command:(NSString*)action value:(double)value;
- (void)resetClock;
- (void)close;
@end
@implementation FmcTexturePet {
    std::unique_ptr<Probe> _probe;
    CVPixelBufferPoolRef _pool;
    CVPixelBufferRef _latest;
    NSLock* _lock;
    BOOL _closed;
}
- (instancetype)init {
    if((self=[super init])){_lock=[NSLock new];_visible=YES;}
    return self;
}
- (BOOL)initializeWidth:(NSUInteger)width height:(NSUInteger)height bundle:(NSBundle*)bundle real:(BOOL)real {
    _real=real;
    NSString* privatePath=real?[bundle pathForResource:@"fmc144" ofType:@"glb"]:nil;
    NSString* path=real?privatePath:[bundle pathForResource:@"native-probe" ofType:@"glb"];
    NSString* script=[bundle pathForResource:@"fmc-mobile" ofType:@"js"];
    NSData* data=path?[NSData dataWithContentsOfFile:path]:nil;
    NSData* source=script?[NSData dataWithContentsOfFile:script]:nil;
    if(!data||!source||(privatePath&&!validPrivate(data)))return NO;
    _probe=std::make_unique<Probe>();
    if(!_probe->init(nullptr,data,privatePath?"FMC119_Idle_D":"NativeProbe")||
       !_probe->attachKernel(source,privatePath?data:nil))return NO;
    _probe->resize(CGSizeMake(width,height));
    _probe->view->setBlendMode(View::BlendMode::TRANSLUCENT);
    Renderer::ClearOptions clear{};clear.clear=true;clear.clearColor={0,0,0,0};_probe->renderer->setClearOptions(clear);
    NSDictionary* attrs=@{(__bridge NSString*)kCVPixelBufferPixelFormatTypeKey:@(kCVPixelFormatType_32BGRA),
        (__bridge NSString*)kCVPixelBufferWidthKey:@(width),(__bridge NSString*)kCVPixelBufferHeightKey:@(height),
        (__bridge NSString*)kCVPixelBufferMetalCompatibilityKey:@YES,
        (__bridge NSString*)kCVPixelBufferIOSurfacePropertiesKey:@{}};
    NSDictionary* poolAttrs=@{(__bridge NSString*)kCVPixelBufferPoolMinimumBufferCountKey:@3};
    return CVPixelBufferPoolCreate(kCFAllocatorDefault,(__bridge CFDictionaryRef)poolAttrs,(__bridge CFDictionaryRef)attrs,&_pool)==kCVReturnSuccess;
}
- (BOOL)tick:(double)now {
    if(_closed||_failed||!_visible||!_probe||!_pool)return NO;
    CVPixelBufferRef next=nullptr;
    NSDictionary* aux=@{(__bridge NSString*)kCVPixelBufferPoolAllocationThresholdKey:@4};
    CVReturn result=CVPixelBufferPoolCreatePixelBufferWithAuxAttributes(kCFAllocatorDefault,_pool,(__bridge CFDictionaryRef)aux,&next);
    if(result==kCVReturnWouldExceedAllocationThreshold){[self resetClock];return NO;}
    if(result!=kCVReturnSuccess||!next){_failed=YES;return NO;}
    // Correctness-first qualification: fresh pool buffer and swapchain, GPU completion
    // before publishing. Never draw into a buffer still retained by Flutter.
    auto* e=_probe->engine;
    auto* chain=e->createSwapChain(next,SwapChain::CONFIG_APPLE_CVPIXELBUFFER|SwapChain::CONFIG_TRANSPARENT);
    if(!chain){CVPixelBufferRelease(next);_failed=YES;return NO;}
    bool rendered=_probe->renderFrame(chain,now);
    e->destroy(chain);e->flushAndWait();
    if(_probe->kernelFailed)_failed=YES;
    if(!rendered){CVPixelBufferRelease(next);return NO;}
    [_lock lock];CVPixelBufferRef old=_latest;_latest=next;[_lock unlock];
    if(old)CVPixelBufferRelease(old);
    ++_renderedFrames;return YES;
}
- (CVPixelBufferRef)copyPixelBuffer {
    [_lock lock];CVPixelBufferRef result=_latest?CVPixelBufferRetain(_latest):nullptr;[_lock unlock];return result;
}
- (int)command:(NSString*)action value:(double)value {
    if(_closed||_failed||!_probe)return -1;
    int op=resolvePetCommand(action,value,_real);if(op<0)return 0;
    int r=fmc_kernel_command(_probe->kernel,op,value);
    if(r<0)_failed=YES;return r;
}
- (void)resetClock {if(_probe)_probe->previous=0;}
- (void)close {
    if(_closed)return;_closed=YES;
    if(_probe&&_probe->engine)_probe->engine->flushAndWait();_probe.reset();
    [_lock lock];CVPixelBufferRef old=_latest;_latest=nullptr;[_lock unlock];if(old)CVPixelBufferRelease(old);
    if(_pool){CVPixelBufferPoolRelease(_pool);_pool=nullptr;}
}
// Engine destruction belongs to explicit main-thread close, not raster-thread dealloc.
@end

@class VirtualPetPlugin;
@interface FmcDisplayProxy:NSObject
@property(nonatomic,weak) VirtualPetPlugin* owner;
- (void)tick:(CADisplayLink*)link;
@end
@interface VirtualPetPlugin ()
- (void)tick:(CADisplayLink*)link;
@end
@implementation FmcDisplayProxy
- (void)tick:(CADisplayLink*)link{[_owner tick:link];}
@end

@implementation VirtualPetPlugin {
    NSObject<FlutterTextureRegistry>* _registry;
    NSMutableDictionary<NSNumber*,FmcTexturePet*>* _pets;
    CADisplayLink* _display;
    FmcDisplayProxy* _proxy;
    BOOL _foreground;
}
+ (void)registerWithRegistrar:(NSObject<FlutterPluginRegistrar>*)registrar {
    VirtualPetPlugin* p=[VirtualPetPlugin new];
    p->_registry=[registrar textures];p->_pets=[NSMutableDictionary dictionary];
    p->_foreground=UIApplication.sharedApplication.applicationState==UIApplicationStateActive;
    FlutterMethodChannel* channel=[FlutterMethodChannel methodChannelWithName:@"virtual_pet_native/v1" binaryMessenger:[registrar messenger]];
    [registrar addMethodCallDelegate:p channel:channel];
    [registrar publish:p]; // enable engine detach notification
    [[NSNotificationCenter defaultCenter] addObserver:p selector:@selector(background:) name:UIApplicationWillResignActiveNotification object:nil];
    [[NSNotificationCenter defaultCenter] addObserver:p selector:@selector(foreground:) name:UIApplicationDidBecomeActiveNotification object:nil];
    p->_proxy=[FmcDisplayProxy new];p->_proxy.owner=p;
    p->_display=[CADisplayLink displayLinkWithTarget:p->_proxy selector:@selector(tick:)];
    p->_display.preferredFramesPerSecond=30; // conservative qualification cadence
    p->_display.paused=YES;[p->_display addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
}
- (void)updateSchedule {
    BOOL any=NO;
    for(FmcTexturePet* p in _pets.allValues)if(p.visible&&!p.failed){any=YES;break;}
    _display.paused=!_foreground||!any;
}
- (void)background:(NSNotification*)n{_foreground=NO;for(FmcTexturePet* p in _pets.allValues)[p resetClock];[self updateSchedule];}
- (void)foreground:(NSNotification*)n{_foreground=YES;for(FmcTexturePet* p in _pets.allValues)[p resetClock];[self updateSchedule];}
- (void)tick:(CADisplayLink*)link {
    if(!_foreground)return;
    for(FmcTexturePet* p in _pets.allValues)if(p.visible&&!p.failed&&[p tick:link.timestamp])[_registry textureFrameAvailable:p.textureId];
    [self updateSchedule];
}
- (NSBundle*)assetBundle {
    for(NSBundle* base in @[[NSBundle bundleForClass:self.class],NSBundle.mainBundle]){
        NSURL* u=[base URLForResource:@"FmcNativeResources" withExtension:@"bundle"];
        if(u){NSBundle* b=[NSBundle bundleWithURL:u];if(b)return b;}
    }
    return nil;
}
- (void)handleMethodCall:(FlutterMethodCall*)call result:(FlutterResult)result {
    NSDictionary* args=[call.arguments isKindOfClass:NSDictionary.class]?call.arguments:@{};
    FlutterError* (^error)(NSString*)=^FlutterError*(NSString* m){return [FlutterError errorWithCode:@"native_pet" message:m details:nil];};
    if([call.method isEqualToString:@"create"]){
        NSNumber* w=args[@"width"],*h=args[@"height"];
        if(![w isKindOfClass:NSNumber.class]||![h isKindOfClass:NSNumber.class]||w.integerValue<64||w.integerValue>1024||h.integerValue<64||h.integerValue>1024||_pets.count>=4){result(error(@"Invalid dimensions or instance limit"));return;}
        NSString* profile=args[@"profile"];if(![profile isKindOfClass:NSString.class]||![@[@"fmc144",@"synthetic"] containsObject:profile]){result(error(@"Invalid asset profile"));return;}
        FmcTexturePet* p=[FmcTexturePet new];NSBundle* bundle=[self assetBundle];
        if(!bundle||![p initializeWidth:w.unsignedIntegerValue height:h.unsignedIntegerValue bundle:bundle real:[profile isEqualToString:@"fmc144"]]){[p close];result(error(@"Native texture init/layout failed"));return;}
        int64_t id=[_registry registerTexture:p];if(!id){[p close];result(error(@"Texture registration failed"));return;}
        p.textureId=id;_pets[@(id)]=p;[self updateSchedule];result(@(id));return;
    }
    if(![@[@"command",@"visible",@"dispose",@"status"] containsObject:call.method]){result(FlutterMethodNotImplemented);return;}
    NSNumber* key=args[@"id"];FmcTexturePet* p=[key isKindOfClass:NSNumber.class]?_pets[key]:nil;
    if([call.method isEqualToString:@"dispose"]){if(p){[_pets removeObjectForKey:key];[_registry unregisterTexture:p.textureId];[p close];}[self updateSchedule];result(nil);return;}
    if(!p){result(error(@"Unknown texture"));return;}
    if([call.method isEqualToString:@"status"]){result(@{@"profile":p.real?@"fmc144":@"synthetic",@"visible":@(p.visible),@"foreground":@(_foreground),@"failed":@(p.failed),@"renderedFrames":@(p.renderedFrames)});return;}
    if([call.method isEqualToString:@"visible"]){if(![args[@"value"] isKindOfClass:NSNumber.class]){result(error(@"Invalid visibility"));return;}p.visible=[args[@"value"] boolValue];[p resetClock];[self updateSchedule];result(nil);return;}
    NSString* action=args[@"action"];NSNumber* v=args[@"value"];
    if(![action isKindOfClass:NSString.class]||![v isKindOfClass:NSNumber.class]){result(error(@"Invalid command"));return;}
    int r=[p command:action value:v.doubleValue];[self updateSchedule];if(r<0)result(error(@"Native command failed"));else result(@(r==1));
}
- (void)detachFromEngineForRegistrar:(NSObject<FlutterPluginRegistrar>*)registrar {
    [_display invalidate];_display=nil;[[NSNotificationCenter defaultCenter] removeObserver:self];
    for(FmcTexturePet* p in _pets.allValues){[_registry unregisterTexture:p.textureId];[p close];}
    [_pets removeAllObjects];_registry=nil;
}
@end
