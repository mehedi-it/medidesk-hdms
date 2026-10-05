import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'data');
const DB_PATH = path.join(DATA_DIR, 'hdms.db');
const MIGRATIONS_DIR = path.join(ROOT, 'db', 'migrations');
const SEED_PATH = path.join(ROOT, 'db', 'seed.sql');

const command = process.argv[2] || 'migrate';

fs.mkdirSync(DATA_DIR, { recursive: true });

if (command === 'reset' && fs.existsSync(DB_PATH)) {
  fs.rmSync(DB_PATH);
  console.log('Removed existing database:', DB_PATH);
}

const db = new DatabaseSync(DB_PATH);

function runMigrations() {
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    db.exec(sql);
    console.log('Applied migration:', file);
  }
}

function runSeed() {
  const sql = fs.readFileSync(SEED_PATH, 'utf8');
  db.exec(sql);
  console.log('Seeded database from db/seed.sql');
}

function printSummary() {
  const tables = [
    'users',
    'shifts',
    'patients',
    'doctors',
    'doctor_serials',
    'referrers_pc',
    'tests_catalog',
    'invoices',
    'invoice_items',
    'lab_samples_reports',
    'commission_ledger',
    'pharmacy_medicines',
    'pharmacy_batches',
    'pharmacy_sales',
    'cash_ledger',
    'audit_logs',
  ];
  console.log('\nDatabase table counts:');
  for (const table of tables) {
    const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get();
    console.log(`  - ${table}: ${row.count}`);
  }
}

if (command === 'migrate') {
  runMigrations();
} else if (command === 'seed') {
  runMigrations();
  runSeed();
  printSummary();
} else if (command === 'reset') {
  runMigrations();
  runSeed();
  printSummary();
} else {
  console.error('Unknown command. Use: migrate | seed | reset');
  process.exit(1);
}

db.close();

