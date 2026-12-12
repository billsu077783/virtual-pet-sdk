#import "FmcMetalPetView.h"
#import <QuartzCore/CAMetalLayer.h>
#include "NativeProbe.hpp"
#include "PetCommands.hpp"

@class FmcMetalPetView;
@interface FmcRnDisplayProxy:NSObject
@property(nonatomic,weak) FmcMetalPetView* owner;
- (void)tick:(CADisplayLink*)link;
@end
@interface FmcMetalPetView ()
- (void)tick:(CADisplayLink*)link;
@end
@implementation FmcRnDisplayProxy
- (void)tick:(CADisplayLink*)link{[_owner tick:link];}
@end

@implementation FmcMetalPetView {
    std::unique_ptr<Probe> _probe;
    CADisplayLink* _display;
    FmcRnDisplayProxy* _proxy;
    NSString* _profile;
    NSString* _error;
    BOOL _configured,_active,_foreground,_closed;
    NSUInteger _frames;
}
+ (Class)layerClass{return CAMetalLayer.class;}
- (instancetype)initWithFrame:(CGRect)frame{
    if((self=[super initWithFrame:frame])){
        self.opaque=NO;self.backgroundColor=UIColor.clearColor;
        self.layer.opaque=NO;_active=YES;
        _foreground=UIApplication.sharedApplication.applicationState==UIApplicationStateActive;
        [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(background:) name:UIApplicationWillResignActiveNotification object:nil];
        [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(foreground:) name:UIApplicationDidBecomeActiveNotification object:nil];
    }
    return self;
}
- (NSBundle*)assetBundle{
    for(NSBundle* base in @[[NSBundle bundleForClass:self.class],NSBundle.mainBundle]){
        NSURL* url=[base URLForResource:@"FmcNativeResources" withExtension:@"bundle"];
        if(url){NSBundle* b=[NSBundle bundleWithURL:url];if(b)return b;}
    }
    return nil;
}
- (void)configureProfile:(NSString*)profile{
    if(_closed)return;
    if(_configured){
        if(![_profile isEqualToString:profile]){_error=@"Profile changes require remount";[self updateSchedule];}
        return;
    }
    _configured=YES;_profile=[profile copy];
    if(![@[@"fmc144",@"synthetic"] containsObject:profile]){_error=@"Invalid asset profile";return;}
    [self openIfReady];
}
- (void)openIfReady{
    if(_closed||!_configured||_error||_probe||!self.window||self.bounds.size.width<1||self.bounds.size.height<1)return;
    const BOOL real=[_profile isEqualToString:@"fmc144"];
    NSBundle* bundle=[self assetBundle];
    NSString* path=[bundle pathForResource:real?@"fmc144":@"native-probe" ofType:@"glb"];
    NSString* script=[bundle pathForResource:@"fmc-mobile" ofType:@"js"];
    NSData* bytes=path?[NSData dataWithContentsOfFile:path]:nil;
    NSData* source=script?[NSData dataWithContentsOfFile:script]:nil;
    if(!bytes||!source||(real&&!validPrivate(bytes))){_error=@"Asset missing or integrity failure";return;}
    auto p=std::make_unique<Probe>();
    if(!p->init(nullptr,bytes,real?"FMC119_Idle_D":"NativeProbe")||!p->attachKernel(source,real?bytes:nil)){
        _error=@"Native GLB / Runtime initialization failed";return;
    }
    CAMetalLayer* layer=(CAMetalLayer*)self.layer;
    layer.opaque=NO;
    p->swap=p->engine->createSwapChain((__bridge void*)layer,SwapChain::CONFIG_TRANSPARENT);
    if(!p->swap){_error=@"Metal swapchain creation failed";return;}
    p->view->setBlendMode(View::BlendMode::TRANSLUCENT);
    Renderer::ClearOptions clear{};clear.clear=true;clear.clearColor={0,0,0,0};p->renderer->setClearOptions(clear);
    _probe=std::move(p);_frames=0;
    [self resizeTarget];
    _proxy=[FmcRnDisplayProxy new];_proxy.owner=self;
    _display=[CADisplayLink displayLinkWithTarget:_proxy selector:@selector(tick:)];
    _display.preferredFramesPerSecond=30;_display.paused=YES;
    [_display addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];[self updateSchedule];
}
- (void)resizeTarget{
    if(!_probe)return;
    CGFloat scale=self.window.screen.scale;
    if(scale<=0)scale=1;
    // Bound pixel count while keeping actual view aspect ratio.
    CGSize size=self.bounds.size;
    CGFloat ratio=MIN(scale,1024.0/MAX(size.width,size.height));
    size=CGSizeMake(MAX(1,round(size.width*ratio)),MAX(1,round(size.height*ratio)));
    ((CAMetalLayer*)self.layer).drawableSize=size;_probe->resize(size);
}
- (void)layoutSubviews{[super layoutSubviews];[self openIfReady];[self resizeTarget];[self updateSchedule];}
- (void)didMoveToWindow{
    [super didMoveToWindow];
    if(self.window){[self openIfReady];[self updateSchedule];}
    else [self releaseRenderer];
}
- (void)setPetActive:(BOOL)active{_active=active;[self updateSchedule];}
- (void)setHidden:(BOOL)hidden{[super setHidden:hidden];[self updateSchedule];}
- (void)updateSchedule{
    BOOL running=!_closed&&!_error&&_probe&&_active&&_foreground&&self.window&&!self.hidden&&self.bounds.size.width>=1&&self.bounds.size.height>=1;
    if(!running&&_probe)_probe->previous=0;
    _display.paused=!running;
}
- (void)background:(NSNotification*)n{_foreground=NO;[self updateSchedule];}
- (void)foreground:(NSNotification*)n{_foreground=YES;[self openIfReady];[self updateSchedule];}
- (void)tick:(CADisplayLink*)link{
    if(!_probe||_closed||_error||!_active||!_foreground||!self.window||self.hidden)return;
    if(_probe->renderFrame(_probe->swap,link.timestamp))++_frames;
    if(_probe->kernelFailed){_error=@"Native frame failed";[self updateSchedule];}
}
- (BOOL)sendCommand:(NSString*)action value:(double)value{
    if(!_probe||_error||_closed)return NO;
    const int op=resolvePetCommand(action,value,[_profile isEqualToString:@"fmc144"]);
    if(op<0)return NO;
    const int r=fmc_kernel_command(_probe->kernel,op,value);
    if(r<0){_error=@"Native command failed";[self updateSchedule];}
    return r==1;
}
- (NSDictionary<NSString*,id>*)petStatus{
    return @{@"profile":_profile?:@"fmc144",@"ready":@(_probe!=nullptr&&!_error&&!_closed),
      @"visible":@(_active&&!self.hidden&&self.window!=nil),@"foreground":@(_foreground),
      @"failed":@(_error!=nil),@"renderedFrames":@(_frames),@"error":_error?:[NSNull null]};
}
- (void)releaseRenderer{
    [_display invalidate];_display=nil;_proxy=nil;
    if(_probe&&_probe->engine)_probe->engine->flushAndWait();
    _probe.reset();
}
- (void)close{if(_closed)return;_closed=YES;[[NSNotificationCenter defaultCenter] removeObserver:self];[self releaseRenderer];}
- (void)dealloc{[self close];}
@end
