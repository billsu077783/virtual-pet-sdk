/* Actual C client: JSON printing is test evidence only, not the frame ABI. */
#include "session.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static void emit(const float *v,size_t n){
 putchar('[');for(size_t i=0;i<n;i++)printf("%s%.9g",i?",":"",(double)v[i]);putchar(']');
}
int main(int argc,char **argv){
 if(argc!=2)return 2;
 FILE *file=fopen(argv[1],"rb");if(!file)return 2;
 if(fseek(file,0,SEEK_END)){fclose(file);return 2;}
 long n=ftell(file);if(n<=0||n>4*1024*1024||fseek(file,0,SEEK_SET)){fclose(file);return 2;}
 char *source=malloc((size_t)n+1);if(!source){fclose(file);return 2;}
 if(fread(source,1,(size_t)n,file)!=(size_t)n){free(source);fclose(file);return 2;}fclose(file);source[n]=0;
 FmcKernel *a=fmc_kernel_create(source,(size_t)n),*b=fmc_kernel_create(source,(size_t)n);free(source);
 int status=1;float *frame=NULL;
 if(!a||!b)goto done;
 size_t width=fmc_kernel_width(a);
 if(!width||width!=fmc_kernel_width(b)||strcmp(fmc_kernel_layout(a),fmc_kernel_layout(b)))goto done;
 frame=malloc(width*sizeof(float));if(!frame)goto done;
 /* Bad capacity and dt must not change the clock or caller memory. */
 frame[0]=12345;if(fmc_kernel_step(a,0,frame,width-1)!=-1||frame[0]!=12345||fmc_kernel_step(a,-1,frame,width)!=-1||frame[0]!=12345)goto done;
 printf("{\"layout\":%s,\"frames\":[",fmc_kernel_layout(a));
 #define CMD(op,v) if(fmc_kernel_command(a,op,v)!=1)goto done
 #define FRAME(dt,sep) if(fmc_kernel_step(a,dt,frame,width)!=1)goto done;fputs(sep,stdout);emit(frame,width)
 CMD(1,0);FRAME(.25,"");CMD(2,.8);FRAME(.24,",");CMD(3,0);FRAME(.2,",");FRAME(.3,",");
 CMD(4,1);FRAME(.1,",");CMD(5,0);FRAME(1,",");CMD(6,0);CMD(4,0);FRAME(.2,",");CMD(7,0);FRAME(0,",");
 fputs("],\"isolated\":",stdout);
 if(fmc_kernel_step(b,0,frame,width)!=1||frame[0]!=0)goto done;emit(frame,width);puts("}");
 status=0;
done:free(frame);fmc_kernel_destroy(a);fmc_kernel_destroy(b);return status;
}
