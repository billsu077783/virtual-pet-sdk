// Pinned diagnostic assets. Non-default profiles require explicit opt-in.
export const FMC_ASSET_PROFILES=Object.freeze({
 fmc128:Object.freeze({bytes:38378908,sha256:'fc6d8847a9ba63ec553038af373957839a8451478d20be288fa414b10ebee28a'}),
 fmc140:Object.freeze({bytes:37634688,sha256:'c27d6d46f5690b171ec4af04b639df9f62711b29869620420541ce9b4bda3c91'}),
 fmc144:Object.freeze({bytes:36344340,sha256:'9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16'})
});
export function isFmcAssetSHA256(value){return Object.values(FMC_ASSET_PROFILES).some(p=>p.sha256===value);}
export async function verifyFmcAsset(bytes,profile='fmc128'){
 if(!Object.hasOwn(FMC_ASSET_PROFILES,profile))throw new RangeError('unknown FMC asset profile');
 const p=FMC_ASSET_PROFILES[profile];
 if(!(bytes instanceof Uint8Array)||bytes.byteLength!==p.bytes)throw new RangeError('FMC asset size mismatch');
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!==p.sha256)throw new RangeError('FMC asset SHA mismatch');
 return digest;
}
