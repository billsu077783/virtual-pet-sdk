#include <jni.h>
#include <stdint.h>
#include <string.h>
#include "session.h"
static FmcKernel *ptr(jlong h){return (FmcKernel *)(intptr_t)h;}
JNIEXPORT jlong JNICALL Java_com_virtualpet_nativeprobe_MobileKernel_nativeCreate(JNIEnv *e,jobject self,jbyteArray bytes){
 (void)self;if(!bytes)return 0;jsize n=(*e)->GetArrayLength(e,bytes);if(n<=0||n>4*1024*1024)return 0;
 jbyte *p=(*e)->GetByteArrayElements(e,bytes,NULL);if(!p)return 0;
 FmcKernel *k=fmc_kernel_create((const char*)p,(size_t)n);(*e)->ReleaseByteArrayElements(e,bytes,p,JNI_ABORT);
 if(k&&(fmc_kernel_width(k)!=18||strcmp(fmc_kernel_layout(k),"{\"version\":1,\"nodes\":[\"ProbeJoint\"],\"morphs\":[{\"name\":\"ProbeMesh\",\"count\":1}]}"))){fmc_kernel_destroy(k);k=NULL;}
 return (jlong)(intptr_t)k;
}
JNIEXPORT jint JNICALL Java_com_virtualpet_nativeprobe_MobileKernel_nativeCommand(JNIEnv *e,jobject self,jlong h,jint op,jdouble value){
 (void)e;(void)self;return fmc_kernel_command(ptr(h),op,value);
}
JNIEXPORT jboolean JNICALL Java_com_virtualpet_nativeprobe_MobileKernel_nativeStep(JNIEnv *e,jobject self,jlong h,jdouble dt,jfloatArray output){
 (void)self;float frame[18];if(!output||(*e)->GetArrayLength(e,output)!=18||fmc_kernel_step(ptr(h),dt,frame,18)!=1)return JNI_FALSE;
 (*e)->SetFloatArrayRegion(e,output,0,18,frame);return (*e)->ExceptionCheck(e)?JNI_FALSE:JNI_TRUE;
}
JNIEXPORT void JNICALL Java_com_virtualpet_nativeprobe_MobileKernel_nativeDestroy(JNIEnv *e,jobject self,jlong h){(void)e;(void)self;fmc_kernel_destroy(ptr(h));}
