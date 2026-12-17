const db = require('../db');
const {
  validateReadingInput,
  validateAgainstExisting,
  SLOT_KEYS,
} = require('../domain/readings');

const DUPLICATE_SLOT_CONSTRAINT = 'readings_user_date_slot_key';

function toApiReading(row) {
  return {
    id: row.id,
    date: row.reading_date,
    slot: row.slot,
    value: row.value,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function listReadings(userId, { page = 1, limit = 20 } = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  const offset = (safePage - 1) * safeLimit;

  const [rows, count] = await Promise.all([
    db.query(
      `SELECT id, reading_date::text AS reading_date, slot, value, created_at, updated_at
         FROM readings
        WHERE user_id = $1
        ORDER BY reading_date DESC,
                 array_position($3::text[], slot) ASC
        LIMIT $2 OFFSET $4`,
      [userId, safeLimit, SLOT_KEYS, offset]
    ),
    db.query('SELECT count(*)::int AS total FROM readings WHERE user_id = $1', [userId]),
  ]);

  return {
    readings: rows.rows.map(toApiReading),
    page: safePage,
    limit: safeLimit,
    total: count.rows[0].total,
  };
}

async function readingsOnDate(userId, date, { excludeId = null } = {}) {
  const params = [userId, date];
  let sql =
    'SELECT id, slot FROM readings WHERE user_id = $1 AND reading_date = $2';
  if (excludeId !== null) {
    params.push(excludeId);
    sql += ' AND id <> $3';
  }
  const result = await db.query(sql, params);
  return result.rows;
}

async function createReading(userId, input) {
  const { errors, value } = validateReadingInput(input);
  if (errors.length > 0) return { status: 400, body: { errors } };

  const existing = await readingsOnDate(userId, value.date);
  const conflict = validateAgainstExisting(existing, value);
  if (conflict) {
    return { status: 409, body: { message: conflict } };
  }

  try {
    const inserted = await db.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       RETURNING id, reading_date::text AS reading_date, slot, value, created_at, updated_at`,
      [userId, value.date, value.slot, value.value]
    );
    return { status: 201, body: { reading: toApiReading(inserted.rows[0]) } };
  } catch (err) {
    // Two requests in flight at once can both pass the check above; the unique
    // index is the real guard, so translate its error into the same message.
    if (err.code === '23505' && err.constraint === DUPLICATE_SLOT_CONSTRAINT) {
      const conflictAfterRace = validateAgainstExisting(
        await readingsOnDate(userId, value.date),
        value
      );
      return {
        status: 409,
        body: {
          message:
            conflictAfterRace ||
            'You already have a reading in this time slot for this date.',
        },
      };
    }
    throw err;
  }
}

async function updateReading(userId, id, input) {
  const existingReading = await db.query(
    'SELECT id FROM readings WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (existingReading.rowCount === 0) {
    return { status: 404, body: { message: 'Reading not found.' } };
  }

  const { errors, value } = validateReadingInput(input);
  if (errors.length > 0) return { status: 400, body: { errors } };

  const sameDay = await readingsOnDate(userId, value.date, { excludeId: Number(id) });
  const conflict = validateAgainstExisting(sameDay, value);
  if (conflict) {
    return { status: 409, body: { message: conflict } };
  }

  try {
    const updated = await db.query(
      `UPDATE readings
          SET reading_date = $1, slot = $2, value = $3, updated_at = now()
        WHERE id = $4 AND user_id = $5
        RETURNING id, reading_date::text AS reading_date, slot, value, created_at, updated_at`,
      [value.date, value.slot, value.value, id, userId]
    );
    return { status: 200, body: { reading: toApiReading(updated.rows[0]) } };
  } catch (err) {
    if (err.code === '23505' && err.constraint === DUPLICATE_SLOT_CONSTRAINT) {
      return {
        status: 409,
        body: { message: 'You already have a reading in this time slot for this date.' },
      };
    }
    throw err;
  }
}

async function deleteReading(userId, id) {
  const deleted = await db.query(
    'DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (deleted.rowCount === 0) {
    return { status: 404, body: { message: 'Reading not found.' } };
  }
  return { status: 200, body: { deleted: true } };
}

module.exports = {
  listReadings,
  createReading,
  updateReading,
  deleteReading,
  toApiReading,
};
