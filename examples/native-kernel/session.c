#include "session.h"
#include <quickjs.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <stdio.h>
#include <math.h>

struct FmcKernel {
 JSRuntime *rt;JSContext *ctx;JSValue instance;
 size_t width;char *layout;unsigned budget;int failed;
};
static int interrupt(JSContext *ctx,void *opaque){
 (void)ctx;FmcKernel *k=opaque;if(!k->budget)return 1;--k->budget;return 0;
}
static void failure(FmcKernel *k,int exception){
 k->failed=1;
 if(exception){JSValue e=JS_GetException(k->ctx);const char *msg=JS_ToCString(k->ctx,e);
  fprintf(stderr,"FMC session: %s\n",msg?msg:"exception");if(msg)JS_FreeCString(k->ctx,msg);JS_FreeValue(k->ctx,e);}
}
static JSValue call(FmcKernel *k,const char *name,int argc,JSValueConst *argv){
 k->budget=100000;JSValue fn=JS_GetPropertyStr(k->ctx,k->instance,name);
 if(JS_IsException(fn))return fn;
 if(!JS_IsFunction(k->ctx,fn)){JS_FreeValue(k->ctx,fn);return JS_ThrowTypeError(k->ctx,"missing session method");}
 JSValue v=JS_Call(k->ctx,fn,k->instance,argc,argv);JS_FreeValue(k->ctx,fn);return v;
}
static FmcKernel *create(const char *source,size_t length,const unsigned char *asset,size_t asset_length){
 if(asset&&(asset_length!=36344340))return NULL;
 if(!source||!length||length>4*1024*1024)return NULL;
 FmcKernel *k=calloc(1,sizeof(*k));if(!k)return NULL;k->instance=JS_UNDEFINED;
 k->rt=JS_NewRuntime();if(!k->rt)goto bad;
 JS_SetMemoryLimit(k->rt,(asset?160:64)*1024*1024);JS_SetMaxStackSize(k->rt,512*1024);
 k->budget=100000;JS_SetInterruptHandler(k->rt,interrupt,k);
 k->ctx=JS_NewContext(k->rt);if(!k->ctx)goto bad;
 char *script=malloc(length+1);if(!script)goto bad;
 memcpy(script,source,length);script[length]=0;
 JSValue v=JS_Eval(k->ctx,script,length,"fmc-local.js",JS_EVAL_TYPE_GLOBAL);free(script);
 if(JS_IsException(v)){failure(k,1);JS_FreeValue(k->ctx,v);goto bad;}JS_FreeValue(k->ctx,v);
 JSValue global=JS_GetGlobalObject(k->ctx),fn=JS_GetPropertyStr(k->ctx,global,asset?"fmcCreateVerifiedRealSession":"fmcCreateDiagnosticSession");
 if(JS_IsFunction(k->ctx,fn)){
  if(asset){JSValue input=JS_NewArrayBufferCopy(k->ctx,asset,asset_length);if(JS_IsException(input))k->instance=input;else {k->instance=JS_Call(k->ctx,fn,JS_UNDEFINED,1,&input);JS_FreeValue(k->ctx,input);}}
  else k->instance=JS_Call(k->ctx,fn,JS_UNDEFINED,0,NULL);
 }
 JS_FreeValue(k->ctx,fn);JS_FreeValue(k->ctx,global);
 if(JS_IsException(k->instance)){failure(k,1);goto bad;}
 if(!JS_IsObject(k->instance))goto bad;
 v=JS_GetPropertyStr(k->ctx,k->instance,"width");int32_t width=0;
 int ok=JS_ToInt32(k->ctx,&width,v);JS_FreeValue(k->ctx,v);
 if(ok<0||width<1||width>65536)goto bad;k->width=(size_t)width;
 v=JS_GetPropertyStr(k->ctx,k->instance,"layoutJSON");
 const char *layout=JS_IsString(v)?JS_ToCString(k->ctx,v):NULL;
 if(layout){size_t n=strlen(layout);if(n<=65536){k->layout=malloc(n+1);if(k->layout)memcpy(k->layout,layout,n+1);}JS_FreeCString(k->ctx,layout);}
 JS_FreeValue(k->ctx,v);if(!k->layout)goto bad;return k;
bad:fmc_kernel_destroy(k);return NULL;
}
FmcKernel *fmc_kernel_create(const char *source,size_t length){return create(source,length,NULL,0);}
FmcKernel *fmc_kernel_create_verified_asset(const char *source,size_t length,const unsigned char *asset,size_t asset_length){if(!asset||asset_length!=36344340)return NULL;return create(source,length,asset,asset_length);}
size_t fmc_kernel_width(const FmcKernel *k){return k?k->width:0;}
const char *fmc_kernel_layout(const FmcKernel *k){return k?k->layout:NULL;}
int fmc_kernel_command(FmcKernel *k,int opcode,double value){
 if(!k||k->failed||!isfinite(value))return -1;
 JSValue args[2]={JS_NewInt32(k->ctx,opcode),JS_NewFloat64(k->ctx,value)};
 JSValue v=call(k,"command",2,args);int result=-1;
 if(JS_IsException(v))failure(k,1);else if(JS_IsBool(v))result=JS_ToBool(k->ctx,v);else failure(k,0);
 JS_FreeValue(k->ctx,v);return result;
}
int fmc_kernel_step(FmcKernel *k,double dt,float *output,size_t count){
 /* Reject capacity/time before advancing the runtime. */
 if(!k||k->failed||!output||count!=k->width||!isfinite(dt)||dt<0||dt>60)return -1;
 JSValue arg=JS_NewFloat64(k->ctx,dt),v=call(k,"step",1,&arg);
 if(JS_IsException(v)){failure(k,1);JS_FreeValue(k->ctx,v);return -1;}
 size_t off=0,len=0,element=0,size=0;
 JSValue buffer=JS_GetTypedArrayBuffer(k->ctx,v,&off,&len,&element);
 int result=-1;
 if(JS_IsException(buffer))failure(k,1);
 else{
  uint8_t *bytes=JS_GetArrayBuffer(k->ctx,&size,buffer);
  if(bytes&&element==sizeof(float)&&len==count*sizeof(float)&&off<=size&&len<=size-off){
   int valid=1;for(size_t i=0;i<count;i++){float x;memcpy(&x,bytes+off+i*sizeof(float),sizeof(float));if(!isfinite(x)){valid=0;break;}}
   if(valid){memcpy(output,bytes+off,len);result=1;}else failure(k,0);
  }else failure(k,0);
 }
 JS_FreeValue(k->ctx,buffer);JS_FreeValue(k->ctx,v);return result;
}
void fmc_kernel_destroy(FmcKernel *k){
 if(!k)return;if(k->ctx){JS_FreeValue(k->ctx,k->instance);JS_FreeContext(k->ctx);}
 if(k->rt)JS_FreeRuntime(k->rt);free(k->layout);free(k);
}
