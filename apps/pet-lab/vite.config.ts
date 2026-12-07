import { defineConfig } from 'vite';
export default defineConfig({base:'./', build:{target:'es2022',rollupOptions:{input:{main:'index.html',comparison:'comparison.html',ab2:'comparison-ab2.html',bc1:'comparison-bc1.html',cd1:'comparison-cd1.html',de1:'comparison-de1.html'}}}});
