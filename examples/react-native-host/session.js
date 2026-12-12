// Correlation only, never authentication. Per-instance nonce; no private data.
let counter=0;
export function newSession(){
 const random=globalThis.crypto?.getRandomValues?.(new Uint8Array(16));
 return random?Array.from(random,b=>b.toString(16).padStart(2,'0')).join(''):
 'rn_'+Date.now().toString(36)+'_'+(++counter).toString(36)+'_'+Math.random().toString(36).slice(2).padEnd(12,'0');
}
