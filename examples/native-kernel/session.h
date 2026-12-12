#ifndef FMC_KERNEL_SESSION_H
#define FMC_KERNEL_SESSION_H
#include <stddef.h>
#ifdef __cplusplus
extern "C" {
#endif
typedef struct FmcKernel FmcKernel;
/* Diagnostic ABI; a caller owns each handle, and calls it from its creation thread only.
 * No JavaScript objects cross this ABI. Layout JSON is initialization metadata only. */
FmcKernel *fmc_kernel_create(const char *source,size_t length);
/* Internal entry: native caller MUST verify exact frozen asset size and SHA-256 before use. */
FmcKernel *fmc_kernel_create_verified_asset(const char *source,size_t length,const unsigned char *asset,size_t asset_length);
size_t fmc_kernel_width(const FmcKernel *k);
const char *fmc_kernel_layout(const FmcKernel *k); /* borrowed until destroy */
int fmc_kernel_command(FmcKernel *k,int opcode,double value); /* 1 accepted, 0 rejected, -1 failure */
int fmc_kernel_step(FmcKernel *k,double dt,float *output,size_t count); /* 1 written, -1 failure */
void fmc_kernel_destroy(FmcKernel *k);
#ifdef __cplusplus
}
#endif
#endif
