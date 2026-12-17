const { registerUser, authed } = require('./helpers/api');
const { applySchema, truncateAll, closePool } = require('./helpers/database');
const { previousMonthRange, monthToDateRange, dailyRange } = require('../src/domain/reports');

beforeAll(applySchema);
beforeEach(truncateAll);
afterAll(closePool);

function pad(value) {
  return String(value).padStart(2, '0');
}

function isoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function daysAgo(count) {
  const date = new Date();
  date.setDate(date.getDate() - count);
  return isoDate(date);
}

describe('report date ranges', () => {
  it('uses the selected day for the daily report', () => {
    expect(dailyRange('2026-10-15')).toEqual({ from: '2026-10-15', to: '2026-10-15' });
  });

  it('runs month to date from the 1st', () => {
    expect(monthToDateRange('2026-10-15')).toEqual({ from: '2026-10-01', to: '2026-10-15' });
  });

  it('uses the whole previous month for the monthly report', () => {
    expect(previousMonthRange('2026-10-15')).toEqual({ from: '2026-09-01', to: '2026-09-30' });
  });

  it('rolls the monthly range back over a year boundary', () => {
    expect(previousMonthRange('2026-01-10')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
  });
});

describe('reports over stored readings', () => {
  it('summarises the selected day and lists its readings with slots', async () => {
    const { token } = await registerUser();
    const api = authed(token);
    const date = isoDate(new Date());

    await api.post('/api/readings', { date, slot: 'morning', value: 95 });
    await api.post('/api/readings', { date, slot: 'after_lunch', value: 160 });

    const report = await api.get(`/api/reports/daily?date=${date}`);
    expect(report.status).toBe(200);
    expect(report.body).toMatchObject({
      from: date,
      to: date,
      count: 2,
      highest: 160,
      lowest: 95,
      average: 127.5,
    });
    expect(report.body.readings.map((reading) => reading.slotLabel)).toEqual([
      'Morning (fasting)',
      'After lunch',
    ]);
  });

  it('rounds the average to one decimal place', async () => {
    const { token } = await registerUser();
    const api = authed(token);
    const date = isoDate(new Date());

    await api.post('/api/readings', { date, slot: 'morning', value: 100 });
    await api.post('/api/readings', { date, slot: 'after_breakfast', value: 111 });
    await api.post('/api/readings', { date, slot: 'after_lunch', value: 122 });

    const report = await api.get(`/api/reports/daily?date=${date}`);
    expect(report.body.average).toBe(111);
  });

  it('returns an empty summary when there are no readings', async () => {
    const { token } = await registerUser();
    const report = await authed(token).get(`/api/reports/monthly?date=${isoDate(new Date())}`);

    expect(report.status).toBe(200);
    expect(report.body.count).toBe(0);
    expect(report.body.highest).toBeNull();
    expect(report.body.lowest).toBeNull();
    expect(report.body.average).toBeNull();
  });

  it('covers month to date but not older readings', async () => {
    const { token } = await registerUser();
    const api = authed(token);

    await api.post('/api/readings', { date: daysAgo(1), slot: 'morning', value: 120 });
    // 40 days back is in a previous month, so month-to-date must skip it.
    await api.post('/api/readings', { date: daysAgo(40), slot: 'morning', value: 300 });

    const report = await api.get(`/api/reports/month-to-date?date=${isoDate(new Date())}`);
    expect(report.body.count).toBe(1);
    expect(report.body.highest).toBe(120);
  });

  it('reports the whole previous month only', async () => {
    const { token } = await registerUser();
    const api = authed(token);

    const { from, to } = previousMonthRange(isoDate(new Date()));
    await api.post('/api/readings', { date: from, slot: 'morning', value: 88 });
    await api.post('/api/readings', { date: to, slot: 'after_dinner', value: 170 });
    await api.post('/api/readings', { date: isoDate(new Date()), slot: 'morning', value: 500 });

    const report = await api.get(`/api/reports/monthly?date=${isoDate(new Date())}`);
    expect(report.body).toMatchObject({ from, to, count: 2, highest: 170, lowest: 88, average: 129 });
  });

  it('rejects an unknown report type and a malformed date', async () => {
    const { token } = await registerUser();
    const api = authed(token);

    expect((await api.get('/api/reports/weekly')).status).toBe(400);
    expect((await api.get('/api/reports/daily?date=17-12-2026')).status).toBe(400);
  });
});
