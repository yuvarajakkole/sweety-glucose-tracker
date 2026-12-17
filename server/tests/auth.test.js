const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');
const { applySchema, truncateAll, closePool } = require('./helpers/database');

beforeAll(applySchema);
beforeEach(truncateAll);
afterAll(closePool);

describe('sign up and log in', () => {
  it('registers a user and returns a token', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Yuvaraj', email: 'yuvaraj@example.com', password: 'Password123' });

    expect(response.status).toBe(201);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({ name: 'Yuvaraj', email: 'yuvaraj@example.com' });
    expect(response.body.user).not.toHaveProperty('password_hash');
  });

  it('stores the password as a bcrypt hash, never as plain text', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Yuvaraj', email: 'yuvaraj@example.com', password: 'Password123' });

    const stored = await db.query('SELECT password_hash FROM users WHERE email = $1', [
      'yuvaraj@example.com',
    ]);
    const hash = stored.rows[0].password_hash;
    expect(hash).not.toBe('Password123');
    expect(hash.startsWith('$2')).toBe(true);
  });

  it('rejects a duplicate email', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Yuvaraj', email: 'yuvaraj@example.com', password: 'Password123' });

    const second = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Someone Else', email: 'YUVARAJ@example.com', password: 'Password123' });

    expect(second.status).toBe(409);
    expect(second.body.message).toMatch(/already exists/i);
  });

  it('rejects a short password and a bad email', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Y', email: 'not-an-email', password: 'short' });

    expect(response.status).toBe(400);
    const fields = response.body.errors.map((error) => error.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('logs in with the right password and refuses the wrong one', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Yuvaraj', email: 'yuvaraj@example.com', password: 'Password123' });

    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: 'yuvaraj@example.com', password: 'Password123' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toEqual(expect.any(String));

    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: 'yuvaraj@example.com', password: 'Password124' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.message).toBe('Email or password is incorrect.');
  });

  it('returns the current user for a valid token', async () => {
    const registered = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Yuvaraj', email: 'yuvaraj@example.com', password: 'Password123' });

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${registered.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('yuvaraj@example.com');
  });

  it('refuses readings without a token', async () => {
    const response = await request(app).get('/api/readings');
    expect(response.status).toBe(401);
  });
});
