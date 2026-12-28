import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const localesDir = path.resolve(__dirname, '../src/locales');

const enFiles = fs.readdirSync(path.join(localesDir, 'en')).filter((f) => f.endsWith('.json')).sort();
const hiFiles = fs.readdirSync(path.join(localesDir, 'hi')).filter((f) => f.endsWith('.json')).sort();

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flatten(v, key, out);
    } else {
      out[key] = v;
    }
  }
  return out;
}

function getPlaceholders(str) {
  if (typeof str !== 'string') return [];
  const matches = str.match(/\{\{(\w+)\}\}/g) || [];
  return Array.from(new Set(matches)).sort();
}

let errors = 0;
let totalKeys = 0;

for (const file of enFiles) {
  if (!hiFiles.includes(file)) {
    console.error(`[MISSING FILE] hi/${file}`);
    errors++;
  }
}
for (const file of hiFiles) {
  if (!enFiles.includes(file)) {
    console.error(`[MISSING FILE] en/${file}`);
    errors++;
  }
}

for (const file of enFiles) {
  if (!hiFiles.includes(file)) continue;
  const enObj = flatten(JSON.parse(fs.readFileSync(path.join(localesDir, 'en', file), 'utf8')));
  const hiObj = flatten(JSON.parse(fs.readFileSync(path.join(localesDir, 'hi', file), 'utf8')));
  const enKeys = Object.keys(enObj);
  const hiKeys = Object.keys(hiObj);
  totalKeys += enKeys.length;

  let fileIssues = 0;
  for (const k of enKeys) {
    if (!(k in hiObj)) {
      console.error(`[MISSING IN HI] ${file}: ${k}`);
      errors++;
      fileIssues++;
    } else if (typeof hiObj[k] !== 'string' || hiObj[k].trim() === '') {
      console.error(`[EMPTY IN HI] ${file}: ${k}`);
      errors++;
      fileIssues++;
    } else {
      const enVars = getPlaceholders(enObj[k]).join(',');
      const hiVars = getPlaceholders(hiObj[k]).join(',');
      if (enVars !== hiVars) {
        console.error(`[PLACEHOLDER MISMATCH] ${file}: ${k} (en: [${enVars}], hi: [${hiVars}])`);
        errors++;
        fileIssues++;
      }
    }
  }
  for (const k of hiKeys) {
    if (!(k in enObj)) {
      console.error(`[MISSING IN EN] ${file}: ${k}`);
      errors++;
      fileIssues++;
    } else if (typeof enObj[k] !== 'string' || enObj[k].trim() === '') {
      console.error(`[EMPTY IN EN] ${file}: ${k}`);
      errors++;
      fileIssues++;
    }
  }
  console.log(`✓ ${file.padEnd(20)} ${String(enKeys.length).padStart(4)} keys — ${fileIssues === 0 ? 'OK' : `${fileIssues} issue(s)`}`);
}

console.log(`\nTotal keys verified: ${totalKeys} across ${enFiles.length} namespace files.`);
if (errors > 0) {
  console.error(`FAILED with ${errors} i18n error(s).`);
  process.exit(1);
}
console.log('ALL EN/HI TRANSLATION FILES ARE 100% IN SYNC.');
