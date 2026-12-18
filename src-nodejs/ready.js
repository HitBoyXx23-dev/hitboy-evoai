import {selectedModels,describeModels} from './backbone.js';
import {findLocal} from './local.js';
import {readFile} from 'node:fs/promises';
const models=selectedModels(JSON.parse(await readFile(new URL('./models.json',import.meta.url))));for(const m of models)if(!await findLocal(m))process.exit(1);
