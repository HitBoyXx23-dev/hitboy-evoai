import {readFile} from 'node:fs/promises';
import {prepareAssets} from './media-prepare.js';
const area=process.argv[2];const plan=JSON.parse(await readFile('media-assets.json','utf8'));if(!Object.hasOwn(plan,area))throw Error('No asset plan for '+area);console.table(await prepareAssets(plan[area]));
