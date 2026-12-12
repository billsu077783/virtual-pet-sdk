import {createFmcCanvasPet} from '../../packages/pet-core/src/fmc/fmc164-web-canvas.mjs';
export {createFmcCanvasPet};
export function create(container,profile,glb){return createFmcCanvasPet(container,{profile,glb:glb??undefined});}
