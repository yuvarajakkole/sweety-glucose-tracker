const db = require('../db');
const { dailyRange, monthToDateRange, previousMonthRange } = require('../domain/reports');
const { slotLabel, SLOT_KEYS } = require('../domain/readings');

const RANGES = {
  daily: dailyRange,
  'month-to-date': monthToDateRange,
  monthly: previousMonthRange,
};

async function summarise(userId, { from, to }, { withReadings = false } = {}) {
  const totals = await db.query(
    `SELECT count(*)::int             AS count,
            max(value)                AS highest,
            min(value)                AS lowest,
            round(avg(value)::numeric, 1) AS average
       FROM readings
      WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
    [userId, from, to]
  );

  const row = totals.rows[0];
  const report = {
    from,
    to,
    count: row.count,
    highest: row.highest,
    lowest: row.lowest,
    // pg returns NUMERIC as a string; the API speaks numbers.
    average: row.average === null ? null : Number(row.average),
  };

  if (withReadings) {
    const rows = await db.query(
      `SELECT id, reading_date::text AS reading_date, slot, value
         FROM readings
        WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
        ORDER BY reading_date DESC,
                 array_position($4::text[], slot) ASC`,
      [userId, from, to, SLOT_KEYS]
    );
    report.readings = rows.rows.map((reading) => ({
      id: reading.id,
      date: reading.reading_date,
      slot: reading.slot,
      slotLabel: slotLabel(reading.slot),
      value: reading.value,
    }));
  }

  return report;
}

async function getReport(userId, type, date) {
  const rangeFor = RANGES[type];
  if (!rangeFor) {
    return { status: 400, body: { message: 'Unknown report type.' } };
  }

  const range = rangeFor(date);
  const report = await summarise(userId, range, { withReadings: type === 'daily' });
  return { status: 200, body: { reportType: type, ...report } };
}

module.exports = { getReport, summarise, RANGES };
