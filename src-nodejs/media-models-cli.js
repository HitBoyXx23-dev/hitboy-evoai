import {readMediaConfig} from './media-backends.js';
import {auditMediaModels} from './media-model-manager.js';
const rows=await auditMediaModels(await readMediaConfig());
console.table(rows);
console.log('Ready for backend test does not imply installed model weights or verified generation.');
if(rows.some(row=>['invalid','missing weights'].includes(row.status)))process.exitCode=1;
