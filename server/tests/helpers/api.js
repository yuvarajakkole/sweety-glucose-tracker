const request = require('supertest');
const app = require('../../src/app');

let counter = 0;

async function registerUser(overrides = {}) {
  counter += 1;
  const payload = {
    name: 'Test Patient',
    email: `patient${counter}@example.com`,
    password: 'Password123',
    ...overrides,
  };
  const response = await request(app).post('/api/auth/register').send(payload);
  return { response, payload, token: response.body.token, user: response.body.user };
}

function authed(token) {
  return {
    get: (url) => request(app).get(url).set('Authorization', `Bearer ${token}`),
    post: (url, body) => request(app).post(url).set('Authorization', `Bearer ${token}`).send(body),
    put: (url, body) => request(app).put(url).set('Authorization', `Bearer ${token}`).send(body),
    delete: (url) => request(app).delete(url).set('Authorization', `Bearer ${token}`),
  };
}

module.exports = { app, request, registerUser, authed };
