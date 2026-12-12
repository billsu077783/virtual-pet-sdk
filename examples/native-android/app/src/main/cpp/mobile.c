#include <jni.h>
#include <stdint.h>
#include <stdlib.h>
#include "session.h"
static FmcKernel *ptr(jlong h){return (FmcKernel *)(intptr_t)h;}
JNIEXPORT jlong JNICALL Java_com_virtualpet_nativeprobe_MobileKernel_nativeCreate(JNIEnv *e,jobject self,jbyteArray bytes,jbyteArray verifiedAsset){
 (void)self;if(!bytes)return 0;jsize n=(*e)->GetArrayLength(e,bytes);if(n<=0||n>4*1024*1024)return 0;
 jbyte *p=(*e)->GetByteArrayElements(e,bytes,NULL);if(!p)return 0;
 FmcKernel *k=NULL;
 if(verifiedAsset){jsize size=(*e)->GetArrayLength(e,verifiedAsset);if(size==36344340){jbyte *a=(*e)->GetByteArrayElements(e,verifiedAsset,NULL);if(a){k=fmc_kernel_create_verified_asset((const char*)p,(size_t)n,(const unsigned char*)a,(size_t)size);(*e)->ReleaseByteArrayElements(e,verifiedAsset,a,JNI_ABORT);}}}
 else k=fmc_kernel_create((const char*)p,(size_t)n);
 (*e)->ReleaseByteArrayElements(e,bytes,p,JNI_ABORT);
 if(k&&fmc_kernel_width(k)!=(verifiedAsset?851:18)){fmc_kernel_destroy(k);k=NULL;}
 return (jlong)(intptr_t)k;
}
JNIEXPORT jint JNICALL Java_com_virtualpet_nativeprobe_MobileKernel_nativeWidth(JNIEnv *e,jobject self,jlong h){(void)e;(void)self;return (jint)fmc_kernel_width(ptr(h));}
JNIEXPORT jstring JNICALL Java_com_virtualpet_nativeprobe_MobileKernel_nativeLayout(JNIEnv *e,jobject self,jlong h){(void)self;const char *s=fmc_kernel_layout(ptr(h));return s?(*e)->NewStringUTF(e,s):NULL;}
JNIEXPORT jint JNICALL Java_com_virtualpet_nativeprobe_MobileKernel_nativeCommand(JNIEnv *e,jobject self,jlong h,jint op,jdouble value){(void)e;(void)self;return fmc_kernel_command(ptr(h),op,value);}
JNIEXPORT jboolean JNICALL Java_com_virtualpet_nativeprobe_MobileKernel_nativeStep(JNIEnv *e,jobject self,jlong h,jdouble dt,jfloatArray output){
 (void)self;float frame[851];size_t width=fmc_kernel_width(ptr(h));
 if(!output||(width!=18&&width!=851)||(*e)->GetArrayLength(e,output)!=(jsize)width||fmc_kernel_step(ptr(h),dt,frame,width)!=1)return JNI_FALSE;
 (*e)->SetFloatArrayRegion(e,output,0,(jsize)width,frame);return (*e)->ExceptionCheck(e)?JNI_FALSE:JNI_TRUE;
}
JNIEXPORT void JNICALL Java_com_virtualpet_nativeprobe_MobileKernel_nativeDestroy(JNIEnv *e,jobject self,jlong h){(void)e;(void)self;fmc_kernel_destroy(ptr(h));}
