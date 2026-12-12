#include "NativeProbe.hpp"

@interface ProbeController : UIViewController <MTKViewDelegate>
@end
@implementation ProbeController {
    MTKView* _surface;
    UILabel* _status;
    std::unique_ptr<Probe> _probe;
    BOOL _walking;
    BOOL _resting;
}
- (void)viewDidLoad {
    [super viewDidLoad];
    self.view.backgroundColor=UIColor.systemBackgroundColor;
    _surface=[[MTKView alloc] initWithFrame:CGRectZero device:MTLCreateSystemDefaultDevice()];
    _surface.paused=YES;
    _surface.translatesAutoresizingMaskIntoConstraints=NO;
    _status=[UILabel new];_status.numberOfLines=0;_status.textAlignment=NSTextAlignmentCenter;
    UIButton* button=[UIButton buttonWithType:UIButtonTypeSystem];
    [button setTitle:@"Pause / resume" forState:UIControlStateNormal];
    [button addTarget:self action:@selector(toggle:) forControlEvents:UIControlEventTouchUpInside];
    UIButton* pose=[UIButton buttonWithType:UIButtonTypeSystem];
    [pose setTitle:@"Synthetic final pose override" forState:UIControlStateNormal];
    [pose addTarget:self action:@selector(togglePose:) forControlEvents:UIControlEventTouchUpInside];pose.enabled=NO;
    UIButton* impulse=[UIButton buttonWithType:UIButtonTypeSystem];
    [impulse setTitle:@"Shared runtime tail impulse" forState:UIControlStateNormal];
    [impulse addTarget:self action:@selector(impulse:) forControlEvents:UIControlEventTouchUpInside];impulse.enabled=NO;
    UIButton* walk=[UIButton buttonWithType:UIButtonTypeSystem];[walk setTitle:@"Walk / idle" forState:UIControlStateNormal];[walk addTarget:self action:@selector(walk:) forControlEvents:UIControlEventTouchUpInside];walk.enabled=NO;
    UIButton* rest=[UIButton buttonWithType:UIButtonTypeSystem];[rest setTitle:@"Prone / exit" forState:UIControlStateNormal];[rest addTarget:self action:@selector(rest:) forControlEvents:UIControlEventTouchUpInside];rest.enabled=NO;
    UIStackView* stack=[[UIStackView alloc] initWithArrangedSubviews:@[_status,_surface,button,pose,impulse,walk,rest]];
    stack.axis=UILayoutConstraintAxisVertical;stack.translatesAutoresizingMaskIntoConstraints=NO;
    [self.view addSubview:stack];
    UILayoutGuide* safe=self.view.safeAreaLayoutGuide;
    [NSLayoutConstraint activateConstraints:@[[stack.leadingAnchor constraintEqualToAnchor:safe.leadingAnchor],[stack.trailingAnchor constraintEqualToAnchor:safe.trailingAnchor],[stack.topAnchor constraintEqualToAnchor:safe.topAnchor],[stack.bottomAnchor constraintEqualToAnchor:safe.bottomAnchor],[_status.heightAnchor constraintGreaterThanOrEqualToConstant:44],[button.heightAnchor constraintEqualToConstant:44]]];
    NSString* privatePath=[[NSBundle mainBundle] pathForResource:@"fmc144" ofType:@"glb"];
    NSString* path=privatePath?:[[NSBundle mainBundle] pathForResource:@"native-probe" ofType:@"glb"];
    NSData* data=path?[NSData dataWithContentsOfFile:path]:nil;
    if(!data||(privatePath&&!validPrivate(data))||!_surface.device){_status.text=@"Asset / Metal unavailable or integrity failure";return;}
    _probe=std::make_unique<Probe>();
    if(!_probe->init((__bridge void*)_surface.layer,data,privatePath?"FMC119_Idle_D":"NativeProbe")){
        _probe.reset();_status.text=@"Native GLB / clip qualification failed";return;
    }
    if(!privatePath){NSString* posePath=[[NSBundle mainBundle] pathForResource:@"native-pose" ofType:@"json"];
        NSData* poseData=posePath?[NSData dataWithContentsOfFile:posePath]:nil;
        id parsed=poseData?[NSJSONSerialization JSONObjectWithData:poseData options:0 error:nullptr]:nil;
        if([parsed isKindOfClass:NSDictionary.class]){_probe->packet=parsed;pose.enabled=YES;}}
    {NSString* script=[[NSBundle mainBundle] pathForResource:@"fmc-mobile" ofType:@"js"];
        NSData* source=script?[NSData dataWithContentsOfFile:script]:nil;
        if(!_probe->attachKernel(source,privatePath?data:nil)){_probe.reset();_status.text=@"Shared native kernel init/layout failed";return;}impulse.enabled=YES;}
    _status.text=privatePath?@"FMC144 shared native Runtime (contact geometry pending)":@"Shared Runtime → native GPU (synthetic projection, not the dragon)";
    walk.enabled=privatePath!=nil;rest.enabled=privatePath!=nil;
    _surface.delegate=self;_surface.preferredFramesPerSecond=60;
    [_surface setNeedsLayout];
    _probe->resize(_surface.drawableSize);
    [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(background:) name:UIApplicationWillResignActiveNotification object:nil];
    [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(foreground:) name:UIApplicationDidBecomeActiveNotification object:nil];
}
- (void)viewDidAppear:(BOOL)animated{[super viewDidAppear:animated];if(_probe){_probe->previous=0;_surface.paused=NO;}}
- (void)viewWillDisappear:(BOOL)animated{_surface.paused=YES;if(_probe)_probe->previous=0;[super viewWillDisappear:animated];}
- (void)background:(NSNotification*)n{_surface.paused=YES;if(_probe)_probe->previous=0;}
- (void)foreground:(NSNotification*)n{if(_probe&&self.view.window){_probe->previous=0;_surface.paused=NO;}}
- (void)impulse:(id)sender{if(_probe&&_probe->kernel&&fmc_kernel_command(_probe->kernel,2,.8)<0){_surface.paused=YES;_status.text=@"Native command failed";}}
- (void)walk:(id)sender{if(_probe&&_probe->kernel){int r=fmc_kernel_command(_probe->kernel,_walking?8:3,0);if(r==1)_walking=!_walking;else if(r<0){_surface.paused=YES;_status.text=@"Native command failed";}}}
- (void)rest:(id)sender{if(_probe&&_probe->kernel){int r=fmc_kernel_command(_probe->kernel,_resting?14:13,0);if(r==1)_resting=!_resting;else if(r<0){_surface.paused=YES;_status.text=@"Native command failed";}}}
- (void)togglePose:(id)sender{if(_probe&&_probe->packet){_probe->overridePose=!_probe->overridePose;_probe->previous=0;}}
- (void)toggle:(id)sender{if(_probe){_probe->paused=!_probe->paused;_probe->previous=0;if(_probe->kernel&&fmc_kernel_command(_probe->kernel,_probe->paused?5:6,0)<0){_surface.paused=YES;_status.text=@"Native command failed";}}}
- (void)mtkView:(MTKView*)view drawableSizeWillChange:(CGSize)size{if(_probe)_probe->resize(size);}
- (void)drawInMTKView:(MTKView*)view{if(_probe){_probe->draw(CACurrentMediaTime());if(_probe->kernelFailed){_surface.paused=YES;_status.text=@"Native frame failed";}}}
- (void)dealloc{[[NSNotificationCenter defaultCenter] removeObserver:self];_surface.paused=YES;_surface.delegate=nil;_probe.reset();}
@end

@interface AppDelegate : UIResponder <UIApplicationDelegate>
@property(nonatomic,strong) UIWindow* window;
@end
@implementation AppDelegate
- (BOOL)application:(UIApplication*)app didFinishLaunchingWithOptions:(NSDictionary*)options{
    self.window=[[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
    self.window.rootViewController=[ProbeController new];[self.window makeKeyAndVisible];return YES;
}
@end
int main(int argc,char* argv[]){@autoreleasepool{return UIApplicationMain(argc,argv,nil,NSStringFromClass(AppDelegate.class));}}
