const { registerUser, authed } = require('./helpers/api');
const { applySchema, truncateAll, closePool } = require('./helpers/database');

beforeAll(applySchema);
beforeEach(truncateAll);
afterAll(closePool);

function isoDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

describe('readings', () => {
  it('adds a reading and lists it back', async () => {
    const { token } = await registerUser();
    const api = authed(token);

    const created = await api.post('/api/readings', {
      date: isoDate(),
      slot: 'after_breakfast',
      value: 142,
    });

    expect(created.status).toBe(201);
    expect(created.body.reading).toMatchObject({
      date: isoDate(),
      slot: 'after_breakfast',
      value: 142,
    });

    const list = await api.get('/api/readings');
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);
    expect(list.body.readings[0].value).toBe(142);
  });

  it('refuses a second reading in the same slot on the same day', async () => {
    const { token } = await registerUser();
    const api = authed(token);

    await api.post('/api/readings', { date: isoDate(), slot: 'after_lunch', value: 130 });
    const duplicate = await api.post('/api/readings', {
      date: isoDate(),
      slot: 'after_lunch',
      value: 150,
    });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toBe('You already have an After lunch reading for this date.');
  });

  it('allows four readings a day and refuses the fifth', async () => {
    const { token } = await registerUser();
    const api = authed(token);
    const date = isoDate();

    for (const [index, slot] of ['morning', 'after_breakfast', 'after_lunch', 'after_dinner'].entries()) {
      const response = await api.post('/api/readings', { date, slot, value: 100 + index });
      expect(response.status).toBe(201);
    }

    const full = await api.post('/api/readings', { date, slot: 'morning', value: 111 });
    expect(full.status).toBe(409);
    expect(full.body.message).toBe('You can add only 4 readings per day.');
  });

  it('refuses a future date and a value out of range', async () => {
    const { token } = await registerUser();
    const api = authed(token);

    const future = await api.post('/api/readings', { date: isoDate(1), slot: 'morning', value: 100 });
    expect(future.status).toBe(400);
    expect(future.body.errors).toContainEqual({ field: 'date', message: 'Date cannot be in the future.' });

    const outOfRange = await api.post('/api/readings', { date: isoDate(), slot: 'morning', value: 700 });
    expect(outOfRange.status).toBe(400);
    expect(outOfRange.body.errors[0].message).toBe('Value must be between 40 and 600 mg/dl.');
  });

  it('keeps one user out of another user\'s readings', async () => {
    const first = await registerUser();
    const second = await registerUser();

    const created = await authed(first.token).post('/api/readings', {
      date: isoDate(),
      slot: 'morning',
      value: 95,
    });

    const otherList = await authed(second.token).get('/api/readings');
    expect(otherList.body.total).toBe(0);

    const otherDelete = await authed(second.token).delete(`/api/readings/${created.body.reading.id}`);
    expect(otherDelete.status).toBe(404);

    const otherUpdate = await authed(second.token).put(`/api/readings/${created.body.reading.id}`, {
      date: isoDate(),
      slot: 'morning',
      value: 120,
    });
    expect(otherUpdate.status).toBe(404);
  });

  it('edits and deletes a reading', async () => {
    const { token } = await registerUser();
    const api = authed(token);

    const created = await api.post('/api/readings', { date: isoDate(), slot: 'morning', value: 95 });
    const id = created.body.reading.id;

    const updated = await api.put(`/api/readings/${id}`, {
      date: isoDate(),
      slot: 'morning',
      value: 101,
    });
    expect(updated.status).toBe(200);
    expect(updated.body.reading.value).toBe(101);

    const deleted = await api.delete(`/api/readings/${id}`);
    expect(deleted.status).toBe(200);

    const list = await api.get('/api/readings');
    expect(list.body.total).toBe(0);
  });

  it('moves a reading into an occupied slot only when that slot is free', async () => {
    const { token } = await registerUser();
    const api = authed(token);
    const date = isoDate();

    await api.post('/api/readings', { date, slot: 'morning', value: 90 });
    const second = await api.post('/api/readings', { date, slot: 'after_dinner', value: 150 });

    const clash = await api.put(`/api/readings/${second.body.reading.id}`, {
      date,
      slot: 'morning',
      value: 150,
    });
    expect(clash.status).toBe(409);

    const fine = await api.put(`/api/readings/${second.body.reading.id}`, {
      date: isoDate(-1),
      slot: 'morning',
      value: 150,
    });
    expect(fine.status).toBe(200);
  });

  it('paginates the reading list', async () => {
    const { token } = await registerUser();
    const api = authed(token);

    for (let day = 1; day <= 3; day += 1) {
      await api.post('/api/readings', { date: isoDate(-day), slot: 'morning', value: 90 + day });
    }

    const pageOne = await api.get('/api/readings?page=1&limit=2');
    expect(pageOne.body.readings).toHaveLength(2);
    expect(pageOne.body.total).toBe(3);

    const pageTwo = await api.get('/api/readings?page=2&limit=2');
    expect(pageTwo.body.readings).toHaveLength(1);
  });
});
