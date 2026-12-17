// Creates a demo account with a couple of months of plausible readings so the
// reports have something to show straight after setup.
//
//   demo@sweety.app / Demo@1234

const bcrypt = require('bcrypt');
const { pool } = require('../src/db');
const config = require('../src/config');
const { SLOTS } = require('../src/domain/readings');

const DEMO_EMAIL = 'demo@sweety.app';
const DEMO_PASSWORD = 'Demo@1234';

// Small deterministic generator so the seed produces the same data every run.
function makeRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function formatDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

// Realistic-ish resting and post-meal ranges.
const VALUE_RANGES = {
  morning: [84, 132],
  after_breakfast: [118, 186],
  after_lunch: [112, 178],
  after_dinner: [108, 172],
};

async function main() {
  const random = makeRandom(20261217);
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, config.bcryptRounds);

  const user = await pool.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash
     RETURNING id`,
    ['Demo Patient', DEMO_EMAIL, passwordHash]
  );
  const userId = user.rows[0].id;

  await pool.query('DELETE FROM readings WHERE user_id = $1', [userId]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const rows = [];

  for (let day = new Date(start); day <= today; day.setDate(day.getDate() + 1)) {
    // Leave the odd day empty, the way real use looks.
    if (random() < 0.12) continue;

    const howMany = random() < 0.55 ? 4 : random() < 0.6 ? 3 : 2;
    for (let index = 0; index < howMany; index += 1) {
      const slot = SLOTS[index].key;
      const [min, max] = VALUE_RANGES[slot];
      const value = Math.round(min + random() * (max - min));
      rows.push([userId, formatDate(day), slot, value]);
    }
  }

  for (const row of rows) {
    await pool.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, reading_date, slot) DO NOTHING`,
      row
    );
  }

  console.log(`Seeded demo user ${DEMO_EMAIL} (password ${DEMO_PASSWORD}) with ${rows.length} readings.`);
  await pool.end();
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
