import { defineConfig } from 'vite';
export default defineConfig({base:'./',build:{target:'es2022',rollupOptions:{input:{main:'index.html',lab:'lab.html',assetReview:'asset-review.html',assetCompare:'asset-compare.html',meshProbe:'mesh-probe.html',fmc01:'fmc01.html',fmc134:'fmc134.html',fmc152:'fmc152.html',fmc156:'fmc156.html',fmc164:'fmc164.html'}}}});
