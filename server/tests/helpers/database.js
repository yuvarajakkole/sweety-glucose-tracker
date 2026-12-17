const fs = require('fs');
const path = require('path');
const { pool } = require('../../src/db');

async function applySchema() {
  const schema = fs.readFileSync(path.resolve(__dirname, '../../db/schema.sql'), 'utf8');
  await pool.query(schema);
}

async function truncateAll() {
  await pool.query('TRUNCATE readings, users RESTART IDENTITY CASCADE');
}

async function closePool() {
  await pool.end();
}

module.exports = { applySchema, truncateAll, closePool };
