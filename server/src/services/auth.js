const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');
const config = require('../config');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

function validateRegistration(input = {}) {
  const errors = [];
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (name.length < 2) {
    errors.push({ field: 'name', message: 'Please enter your name.' });
  }
  if (!EMAIL_PATTERN.test(email)) {
    errors.push({ field: 'email', message: 'Please enter a valid email address.' });
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    errors.push({
      field: 'password',
      message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    });
  }

  return { errors, value: errors.length === 0 ? { name, email, password } : null };
}

function signToken(user) {
  return jwt.sign({ sub: String(user.id) }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email };
}

async function register(input) {
  const { errors, value } = validateRegistration(input);
  if (errors.length > 0) {
    return { status: 400, body: { errors } };
  }

  const existing = await db.query('SELECT id FROM users WHERE email = $1', [value.email]);
  if (existing.rowCount > 0) {
    return {
      status: 409,
      body: { message: 'An account with this email already exists.' },
    };
  }

  const passwordHash = await bcrypt.hash(value.password, config.bcryptRounds);
  const inserted = await db.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, name, email`,
    [value.name, value.email, passwordHash]
  );

  const user = inserted.rows[0];
  return { status: 201, body: { token: signToken(user), user: publicUser(user) } };
}

async function login(input = {}) {
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (!email || !password) {
    return {
      status: 400,
      body: { message: 'Please enter your email and password.' },
    };
  }

  const result = await db.query(
    'SELECT id, name, email, password_hash FROM users WHERE email = $1',
    [email]
  );

  // Same response for an unknown email and a wrong password, so the endpoint
  // does not tell anyone which emails have accounts.
  const invalid = {
    status: 401,
    body: { message: 'Email or password is incorrect.' },
  };

  if (result.rowCount === 0) return invalid;

  const user = result.rows[0];
  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) return invalid;

  return {
    status: 200,
    body: { token: signToken(user), user: publicUser(user) },
  };
}

async function findUserById(id) {
  const result = await db.query('SELECT id, name, email FROM users WHERE id = $1', [id]);
  return result.rows[0] || null;
}

module.exports = { register, login, findUserById, validateRegistration, publicUser };
