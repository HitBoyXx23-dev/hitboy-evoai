import {readFile} from 'node:fs/promises';
import {compatibilityRows} from './compatibility.js';
const catalog=JSON.parse(await readFile(new URL('./catalog.json',import.meta.url)));
const rows=compatibilityRows(catalog);
console.table(rows);
console.log(`${rows.length} unique candidates; no inference is certified by this report.`);
