/* Native in-process VM diagnostic. No browser, DOM, libc modules or native callbacks. */
#include <quickjs.h>
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>

static int interrupt(JSContext *ctx, void *opaque) {
    (void)ctx;
    unsigned *budget=opaque;
    if(!*budget)return 1;
    --*budget;
    return 0;
}
static void report(JSContext *ctx) {
    JSValue error=JS_GetException(ctx);
    const char *message=JS_ToCString(ctx,error);
    fprintf(stderr,"FMC kernel error: %s\n",message?message:"unknown");
    if(message)JS_FreeCString(ctx,message);
    JS_FreeValue(ctx,error);
}
int main(int argc,char **argv){
    if(argc!=2)return 2;
    FILE *file=fopen(argv[1],"rb");if(!file)return 2;
    if(fseek(file,0,SEEK_END)!=0){fclose(file);return 2;}
    long size=ftell(file);if(size<=0||size>4*1024*1024||fseek(file,0,SEEK_SET)!=0){fclose(file);return 2;}
    char *script=malloc((size_t)size+1);if(!script){fclose(file);return 2;}
    if(fread(script,1,(size_t)size,file)!=(size_t)size){free(script);fclose(file);return 2;}
    fclose(file);script[size]=0;
    JSRuntime *rt=JS_NewRuntime();if(!rt){free(script);return 2;}
    JS_SetMemoryLimit(rt,64*1024*1024);JS_SetMaxStackSize(rt,512*1024);
    unsigned budget=100000;JS_SetInterruptHandler(rt,interrupt,&budget);
    JSContext *ctx=JS_NewContext(rt);if(!ctx){free(script);JS_FreeRuntime(rt);return 2;}
    int status=1;
    JSValue loaded=JS_Eval(ctx,script,(size_t)size,"fmc-kernel.js",JS_EVAL_TYPE_GLOBAL);
    free(script);
    if(JS_IsException(loaded)){report(ctx);JS_FreeValue(ctx,loaded);goto done;}
    JS_FreeValue(ctx,loaded);
    JSValue global=JS_GetGlobalObject(ctx);
    JSValue fn=JS_GetPropertyStr(ctx,global,"fmcDiagnosticRun");
    if(JS_IsFunction(ctx,fn)){
        JSValue value=JS_Call(ctx,fn,JS_UNDEFINED,0,NULL);
        if(JS_IsException(value))report(ctx);
        else if(JS_IsString(value)){
            const char *json=JS_ToCString(ctx,value);
            if(json){puts(json);JS_FreeCString(ctx,json);status=0;}
        }
        JS_FreeValue(ctx,value);
    }else fprintf(stderr,"missing diagnostic entry\n");
    JS_FreeValue(ctx,fn);JS_FreeValue(ctx,global);
done:
    JS_FreeContext(ctx);JS_FreeRuntime(rt);
    return status;
}
