import { readFileSync, writeFileSync, readdirSync } from 'fs';
import { join, basename } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dataDir = join(__dirname, '..', 'data');
const outFile = join(__dirname, '..', 'src', 'api', 'mockData.json');

function parseCSV(text) {
  const lines = text.split('\n').filter(l => l.trim());
  if (lines.length === 0) return [];

  const headers = parseCSVLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    const obj = {};
    headers.forEach((h, idx) => {
      let val = values[idx] ?? '';
      // Parse booleans
      if (val === 'true') val = true;
      else if (val === 'false') val = false;
      // Parse numbers (but not IDs, dates, codes, or empty strings)
      else if (val !== '' && !isNaN(val) && !h.includes('id') && !h.includes('date') && !h.includes('code') && !h.includes('number') && !h.includes('invoice')) {
        val = Number(val);
      }
      // Parse JSON arrays
      else if (typeof val === 'string' && val.startsWith('[') && val.endsWith(']')) {
        try { val = JSON.parse(val.replace(/""/g, '"')); } catch {}
      }
      obj[h] = val;
    });
    rows.push(obj);
  }
  return rows;
}

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current);
  return result;
}

// Entity name mapping: filename -> entity name
const entityMap = {
  'AuditLog_export': 'AuditLog',
  'BusinessRule_export': 'BusinessRule',
  'Customer_export': 'Customer',
  'PriceRecord_export': 'PriceRecord',
  'Product_export': 'Product',
  'Promotion_export': 'Promotion',
  'Proposal_export': 'Proposal',
  'RealizedSale_export': 'RealizedSale',
};

const data = {};
for (const file of readdirSync(dataDir).filter(f => f.endsWith('.csv'))) {
  const name = basename(file, '.csv');
  const entityName = entityMap[name] || name;
  const csv = readFileSync(join(dataDir, file), 'utf-8');
  data[entityName] = parseCSV(csv);
  console.log(`${entityName}: ${data[entityName].length} records`);
}

writeFileSync(outFile, JSON.stringify(data, null, 2));
console.log(`\nWrote ${outFile}`);
