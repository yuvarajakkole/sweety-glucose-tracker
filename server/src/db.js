const { Pool } = require('pg');
const config = require('./config');

const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
});

pool.on('error', (err) => {
  console.error('Unexpected database error', err);
});

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
};
