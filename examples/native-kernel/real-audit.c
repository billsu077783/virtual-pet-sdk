/* Private qualification CLI. Invoke only through audit-real-native.mjs, which verifies
 * the exact asset SHA256 before supplying its bytes. No public asset publishing. */
#include "session.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
static unsigned char *read_file(const char *path,size_t *size,size_t limit){
 FILE *f=fopen(path,"rb");if(!f)return NULL;
 if(fseek(f,0,SEEK_END)){fclose(f);return NULL;}
 long n=ftell(f);if(n<=0||(size_t)n>limit||fseek(f,0,SEEK_SET)){fclose(f);return NULL;}
 unsigned char *b=malloc((size_t)n);if(!b){fclose(f);return NULL;}
 if(fread(b,1,(size_t)n,f)!=(size_t)n){free(b);fclose(f);return NULL;}
 fclose(f);*size=(size_t)n;return b;
}
static int frame(FmcKernel *k,double dt,FILE *out,size_t *frames){
 float v[851];if(fmc_kernel_step(k,dt,v,851)!=1||fwrite(v,sizeof(float),851,out)!=851)return 0;
 ++*frames;return 1;
}
int main(int argc,char **argv){
 if(argc!=4)return 2;
 size_t ns=0,na=0,frames=0;unsigned char *src=read_file(argv[1],&ns,4*1024*1024),*asset=read_file(argv[2],&na,36344340);
 FmcKernel *a=NULL,*b=NULL;FILE *out=NULL;int result=1;
 if(!src||!asset||na!=36344340)goto done;
 clock_t start=clock();a=fmc_kernel_create_verified_asset((const char*)src,ns,asset,na);b=fmc_kernel_create_verified_asset((const char*)src,ns,asset,na);
 if(!a||!b||fmc_kernel_width(a)!=851||fmc_kernel_width(b)!=851||strcmp(fmc_kernel_layout(a),fmc_kernel_layout(b)))goto done;
 fprintf(stderr,"native two instance init CPU ms %.3f\n",1000.0*(clock()-start)/CLOCKS_PER_SEC);
 out=fopen(argv[3],"wb");if(!out)goto done;start=clock();
 #define CMD(op,v) do{if(fmc_kernel_command(a,op,v)!=1)goto done;}while(0)
 #define FRAME(dt) do{if(!frame(a,dt,out,&frames))goto done;}while(0)
 FRAME(0);CMD(1,0);for(int i=0;i<60;i++)FRAME(1.0/60);
 CMD(2,.8);for(int i=0;i<100;i++)FRAME(1.0/60);
 CMD(3,0);for(int i=0;i<120;i++)FRAME(1.0/60);
 CMD(8,0);for(int op=10;op<=13;op++){CMD(op,0);for(int i=0;i<1000;i++)FRAME(.02);CMD(14,0);for(int i=0;i<1000;i++)FRAME(.02);}
 CMD(5,0);FRAME(0);FRAME(1);CMD(6,0);FRAME(.1);CMD(7,0);FRAME(0);
 if(!frame(b,0,out,&frames))goto done;
 fprintf(stderr,"native %zu frames CPU ms %.3f\n",frames,1000.0*(clock()-start)/CLOCKS_PER_SEC);
 result=0;
done:if(out&&fclose(out))result=1;fmc_kernel_destroy(a);fmc_kernel_destroy(b);free(src);free(asset);return result;
}
