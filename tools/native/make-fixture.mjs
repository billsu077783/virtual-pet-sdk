import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createFixture} from './fixture-data.mjs';
export {createFixture};
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const target=process.argv[2];if(!target)throw Error('output path required');await mkdir(dirname(target),{recursive:true});await writeFile(target,createFixture());
}
