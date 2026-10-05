import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const fileArg = process.argv[2];
if (!fileArg) {
  console.log('Usage: node scripts/import-bd-medicines.mjs <path-to-medex-csv-or-json>');
  process.exit(1);
}

const fullPath = path.resolve(process.cwd(), fileArg);
if (!fs.existsSync(fullPath)) {
  console.error('File not found:', fullPath);
  process.exit(1);
}

const dbPath = path.join(process.cwd(), 'data', 'hdms.db');
const db = new DatabaseSync(dbPath);
const raw = fs.readFileSync(fullPath, 'utf8');

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

let rows = [];
if (fullPath.endsWith('.json')) {
  rows = JSON.parse(raw);
} else {
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    rows.push({
      brand_name: obj.brand_name || obj.brand || obj.name || '',
      generic_name: obj.generic_name || obj.generic || 'Unknown Generic',
      strength: obj.strength || obj.dose || '-',
      dosage_form: obj.dosage_form || obj.type || 'Tablet',
      manufacturer: obj.manufacturer || obj.company || 'Local Pharma',
      mrp_per_unit: Number(obj.mrp_per_unit || obj.price || obj.unit_price || 0) || 1,
      strip_size: Number(obj.units_per_strip || obj.strip_size || 10) || 10,
      box_size:
        (Number(obj.units_per_strip || obj.strip_size || 10) || 10) *
        (Number(obj.strips_per_box || 10) || 10),
    });
  }
}

const insertStmt = db.prepare(
  `INSERT INTO pharmacy_medicines
   (brand_name, generic_name, manufacturer, dosage_form, strength, unit_name, strip_size, box_size, mrp_per_unit, reorder_level)
   VALUES (?, ?, ?, ?, ?, 'Pcs', ?, ?, ?, 50)`
);

let imported = 0;
db.exec('BEGIN TRANSACTION;');
try {
  for (const r of rows) {
    if (!r.brand_name) continue;
    insertStmt.run(
      r.brand_name,
      r.generic_name || 'Unknown',
      r.manufacturer || 'Local Pharma',
      r.dosage_form || 'Tablet',
      r.strength || '-',
      Number(r.strip_size || r.units_per_strip || 10),
      Number(r.box_size || 100),
      Number(r.mrp_per_unit || 1)
    );
    imported++;
  }
  db.exec('COMMIT;');
  console.log(`Imported ${imported} Bangladeshi medicines into pharmacy_medicines.`);
} catch (err) {
  db.exec('ROLLBACK;');
  console.error('Import failed:', err);
  process.exit(1);
} finally {
  db.close();
}

