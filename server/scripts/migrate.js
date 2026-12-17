const fs = require('fs');
const path = require('path');
const { pool } = require('../src/db');
const config = require('../src/config');

async function main() {
  const schema = fs.readFileSync(path.resolve(__dirname, '../db/schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('Schema applied.');
  console.log(`Database: ${config.databaseUrl.replace(/:[^:@/]+@/, ':****@')}`);
  await pool.end();
}

main().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
