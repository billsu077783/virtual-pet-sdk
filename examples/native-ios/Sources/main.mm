#import <UIKit/UIKit.h>
#import <MetalKit/MetalKit.h>
#import <CommonCrypto/CommonDigest.h>
#include <filament/Engine.h>
#include <filament/Renderer.h>
#include <filament/Scene.h>
#include <filament/View.h>
#include <filament/Camera.h>
#include <filament/SwapChain.h>
#include <filament/LightManager.h>
#include <filament/Viewport.h>
#include <filament/TransformManager.h>
#include <filament/RenderableManager.h>
#include <math/mat4.h>
#include <vector>
#include <gltfio/AssetLoader.h>
#include <gltfio/ResourceLoader.h>
#include <gltfio/TextureProvider.h>
#include <gltfio/FilamentAsset.h>
#include <gltfio/FilamentInstance.h>
#include <gltfio/Animator.h>
#include <gltfio/materials/uberarchive.h>
#include <utils/EntityManager.h>
#include <algorithm>
#include <cmath>
#include <cstring>
#include <memory>
#include "session.h"

using namespace filament;
using namespace filament::gltfio;

// Standalone authored-clip renderer qualification, not the full FMC runtime.
// All engine operations and destruction occur on the UIKit main thread.
class Probe final {
public:
    Engine* engine=nullptr;
    SwapChain* swap=nullptr;
    Renderer* renderer=nullptr;
    Scene* scene=nullptr;
    View* view=nullptr;
    Camera* camera=nullptr;
    utils::Entity cameraEntity{}, light{};
    AssetLoader* loader=nullptr;
    MaterialProvider* materials=nullptr;
    FilamentAsset* asset=nullptr;
    Animator* animator=nullptr;
    size_t clip=0;
    bool hasClip=false;
    double time=0, previous=0;
    bool paused=false;
    bool overridePose=false;
    NSDictionary* packet=nil;
    FmcKernel* kernel=nullptr;
    struct LocalSlot{TransformManager::Instance id;size_t offset;};
    struct MorphSlot{RenderableManager::Instance id;size_t offset,count;};
    std::vector<LocalSlot> kernelLocals;
    std::vector<MorphSlot> kernelMorphs;
    std::vector<float> kernelFrame;
    bool kernelFailed=false;

    bool init(void* layer, NSData* bytes, const char* expected) {
        engine=Engine::create(Engine::Backend::METAL);
        if(!engine)return false;
        swap=engine->createSwapChain(layer);
        renderer=engine->createRenderer();
        scene=engine->createScene();
        view=engine->createView();
        cameraEntity=utils::EntityManager::get().create();
        camera=engine->createCamera(cameraEntity);
        view->setScene(scene);view->setCamera(camera);
        light=utils::EntityManager::get().create();
        LightManager::Builder(LightManager::Type::DIRECTIONAL)
            .color({1.0f,0.95f,0.88f}).intensity(100000.0f)
            .direction({-0.4f,-0.8f,-0.6f}).castShadows(false).build(*engine,light);
        scene->addEntity(light);
        materials=createUbershaderProvider(engine,UBERARCHIVE_DEFAULT_DATA,UBERARCHIVE_DEFAULT_SIZE);
        if(!materials)return false;
        loader=AssetLoader::create({engine,materials});
        if(!loader)return false;
        asset=loader->createAsset(static_cast<const uint8_t*>(bytes.bytes),static_cast<uint32_t>(bytes.length));
        if(!asset)return false;
        // Decoder lifetime must extend beyond ResourceLoader destruction.
        std::unique_ptr<TextureProvider> stb(createStbProvider(engine)),ktx(createKtx2Provider(engine));
        {
            ResourceLoader resources({.engine=engine,.gltfPath=nullptr,.normalizeSkinningWeights=true});
            resources.addTextureProvider("image/png",stb.get());
            resources.addTextureProvider("image/jpeg",stb.get());
            resources.addTextureProvider("image/ktx2",ktx.get());
            if(!resources.loadResources(asset))return false;
        }
        scene->addEntities(asset->getEntities(),asset->getEntityCount());
        const auto box=asset->getBoundingBox();
        const auto c=box.center();
        const auto extent=box.extent();
        const float radius=std::max({extent.x,extent.y,extent.z,0.1f});
        camera->lookAt({c.x,c.y+radius*0.15,c.z+radius*3.5},{c.x,c.y,c.z});
        camera->setProjection(34.0,1.0,0.001,radius*100.0,Camera::Fov::VERTICAL);
        animator=asset->getInstance()->getAnimator();
        if(animator)for(size_t i=0;i<animator->getAnimationCount();++i){
            const char* name=animator->getAnimationName(i);
            if(name&&std::strcmp(name,expected)==0){clip=i;hasClip=true;break;}
        }
        if(!hasClip)return false;
        asset->releaseSourceData();
        return true;
    }
    bool attachKernel(NSData* source,NSData* verifiedAsset){
        if(!source||!asset||kernel)return false;
        const bool real=verifiedAsset!=nil;
        kernel=real?fmc_kernel_create_verified_asset(static_cast<const char*>(source.bytes),source.length,static_cast<const unsigned char*>(verifiedAsset.bytes),verifiedAsset.length):fmc_kernel_create(static_cast<const char*>(source.bytes),source.length);
        if(!kernel)return false;
        size_t width=fmc_kernel_width(kernel);if(width!=(real?851:18))return false;
        NSString* layout=[NSString stringWithUTF8String:fmc_kernel_layout(kernel)];
        NSData* data=[layout dataUsingEncoding:NSUTF8StringEncoding];
        NSDictionary* j=data?[NSJSONSerialization JSONObjectWithData:data options:0 error:nullptr]:nil;
        if(![j isKindOfClass:NSDictionary.class]||![j[@"version"] isEqual:@1])return false;
        NSArray* nodes=j[@"nodes"];NSArray* morphs=j[@"morphs"];
        if(![nodes isKindOfClass:NSArray.class]||![morphs isKindOfClass:NSArray.class]||nodes.count!=(real?49:1)||morphs.count!=(real?6:1))return false;
        auto& tm=engine->getTransformManager();auto& rm=engine->getRenderableManager();
        NSMutableSet* names=[NSMutableSet set];size_t offset=1,primitives=0;
        for(NSString* name in nodes){
            if(![name isKindOfClass:NSString.class]||[names containsObject:name])return false;
            [names addObject:name];utils::Entity entities[2];if(asset->getEntitiesByName(name.UTF8String,entities,2)!=1)return false;
            auto id=tm.getInstance(entities[0]);if(!id)return false;kernelLocals.push_back({id,offset});offset+=16;
        }
        NSMutableSet* morphNames=[NSMutableSet set];
        for(NSDictionary* m in morphs){
            if(![m isKindOfClass:NSDictionary.class])return false;NSString* name=m[@"name"];
            if(![name isKindOfClass:NSString.class]||[morphNames containsObject:name]||(real&&![names containsObject:name]))return false;
            [morphNames addObject:name];utils::Entity entities[2];if(asset->getEntitiesByName(name.UTF8String,entities,2)!=1)return false;
            size_t count=[m[@"count"] unsignedIntegerValue],p=m[@"primitives"]?[m[@"primitives"] unsignedIntegerValue]:1;auto id=rm.getInstance(entities[0]);
            if(!id||!count||rm.getMorphTargetCount(id)!=count||rm.getPrimitiveCount(id)!=p)return false;
            kernelMorphs.push_back({id,offset,count});offset+=count;primitives+=p;
        }
        if(offset!=width||primitives!=(real?14:1))return false;
        kernelFrame.resize(width);
        return fmc_kernel_command(kernel,1,0)==1&&(real||fmc_kernel_command(kernel,3,0)==1)&&stepKernel(0);
    }
    bool stepKernel(double dt){
        if(fmc_kernel_step(kernel,dt,kernelFrame.data(),kernelFrame.size())!=1)return false;
        auto& tm=engine->getTransformManager();auto& rm=engine->getRenderableManager();
        for(auto& l:kernelLocals){math::mat4f m;for(size_t j=0;j<16;j++)m[j/4][j%4]=kernelFrame[l.offset+j];tm.setTransform(l.id,m);}
        for(auto& m:kernelMorphs)rm.setMorphWeights(m.id,kernelFrame.data()+m.offset,m.count);
        return true;
    }
    void resize(CGSize size) {
        if(!view||!camera||size.width<1||size.height<1)return;
        view->setViewport({0,0,static_cast<uint32_t>(size.width),static_cast<uint32_t>(size.height)});
        camera->setProjection(34.0,size.width/size.height,0.001,1000.0,Camera::Fov::VERTICAL);
    }
    void draw(double now) {
        if(!renderer||!swap||!hasClip)return;
        const double dt=previous>0?now-previous:0;previous=now;
        if(!paused&&dt>=0&&dt<=0.25)time+=std::min(dt,0.12);
        const float duration=animator->getAnimationDuration(clip);
        if(!kernel&&duration>0)animator->applyAnimation(clip,static_cast<float>(std::fmod(time,duration)));
        if(overridePose && packet) { if(!applyPose(packet)) {kernelFailed=true;return;} }
        else if(kernel&&!stepKernel(!paused&&dt>=0&&dt<=0.25?std::min(dt,0.12):0)){kernelFailed=true;return;}
        animator->updateBoneMatrices();
        if(renderer->beginFrame(swap)){renderer->render(view);renderer->endFrame();}
    }
    bool applyPose(NSDictionary* p){
        if(![p[@"version"] isEqual:@1])return false;
        NSArray* transforms=p[@"transforms"];NSArray* morphs=p[@"morphs"];
        if(![transforms isKindOfClass:NSArray.class]||![morphs isKindOfClass:NSArray.class])return false;
        auto& tm=engine->getTransformManager();auto& rm=engine->getRenderableManager();
        struct Local { TransformManager::Instance id; math::mat4f matrix; };
        struct Morph { RenderableManager::Instance id; std::vector<float> weights; };
        std::vector<Local> locals;std::vector<Morph> weights;
        NSMutableSet* names=[NSMutableSet set];
        for(NSDictionary* item in transforms){
            if(![item isKindOfClass:NSDictionary.class])return false;
            NSString* name=item[@"name"];NSArray* v=item[@"matrix"];
            if(![name isKindOfClass:NSString.class]||[names containsObject:name]||![v isKindOfClass:NSArray.class]||v.count!=16)return false;
            [names addObject:name];utils::Entity entity[2];
            if(asset->getEntitiesByName(name.UTF8String,entity,2)!=1)return false;
            auto id=tm.getInstance(entity[0]);if(!id)return false;
            math::mat4f m;
            for(NSUInteger j=0;j<16;j++){if(![v[j] isKindOfClass:NSNumber.class])return false;float x=[v[j] floatValue];if(!std::isfinite(x))return false;m[j/4][j%4]=x;}
            locals.push_back({id,m});
        }
        [names removeAllObjects];
        for(NSDictionary* item in morphs){
            if(![item isKindOfClass:NSDictionary.class])return false;
            NSString* name=item[@"name"];NSArray* v=item[@"weights"];
            if(![name isKindOfClass:NSString.class]||[names containsObject:name]||![v isKindOfClass:NSArray.class]||v.count==0)return false;
            [names addObject:name];utils::Entity entity[2];
            if(asset->getEntitiesByName(name.UTF8String,entity,2)!=1)return false;
            auto id=rm.getInstance(entity[0]);if(!id||v.count!=rm.getMorphTargetCount(id))return false;
            std::vector<float> a;for(NSNumber* n in v){if(![n isKindOfClass:NSNumber.class]||!std::isfinite(n.floatValue))return false;a.push_back(n.floatValue);}
            weights.push_back({id,std::move(a)});
        }
        for(auto& l:locals)tm.setTransform(l.id,l.matrix);
        for(auto& m:weights)rm.setMorphWeights(m.id,m.weights.data(),m.weights.size());
        return true;
    }
    ~Probe(){
        fmc_kernel_destroy(kernel);kernel=nullptr;
        if(!engine)return;
        if(asset){scene->removeEntities(asset->getEntities(),asset->getEntityCount());loader->destroyAsset(asset);}
        if(loader)AssetLoader::destroy(&loader);
        if(materials){materials->destroyMaterials();delete materials;}
        if(view)engine->destroy(view);
        if(scene)engine->destroy(scene);
        if(renderer)engine->destroy(renderer);
        if(light){engine->destroy(light);utils::EntityManager::get().destroy(light);}
        if(camera){engine->destroyCameraComponent(cameraEntity);utils::EntityManager::get().destroy(cameraEntity);}
        if(swap)engine->destroy(swap);
        Engine::destroy(&engine);
    }
};

static BOOL validPrivate(NSData* data) {
    if(data.length!=36344340)return NO;
    unsigned char digest[CC_SHA256_DIGEST_LENGTH];
    CC_SHA256(data.bytes,(CC_LONG)data.length,digest);
    NSMutableString* hex=[NSMutableString string];
    for(unsigned char b:digest)[hex appendFormat:@"%02x",b];
    return [hex isEqualToString:@"9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16"];
}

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
