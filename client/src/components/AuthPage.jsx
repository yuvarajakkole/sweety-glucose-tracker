import { useState } from 'react';
import { api } from '../api.js';

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    setMessage('');

    try {
      const payload =
        mode === 'login'
          ? { email: form.email, password: form.password }
          : { name: form.name, email: form.email, password: form.password };
      const result = mode === 'login' ? await api.login(payload) : await api.register(payload);
      onAuthenticated(result);
    } catch (error) {
      setErrors(error.fieldErrors || {});
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="centered">
      <div className="card auth-card">
        <h1 className="brand">Sweety</h1>
        <p className="muted">Track up to four blood glucose readings a day.</p>

        <div className="tabs">
          <button
            type="button"
            className={mode === 'login' ? 'tab active' : 'tab'}
            onClick={() => setMode('login')}
          >
            Log in
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'tab active' : 'tab'}
            onClick={() => setMode('register')}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {mode === 'register' && (
            <label>
              Name
              <input
                type="text"
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                autoComplete="name"
              />
              {errors.name && <span className="error">{errors.name}</span>}
            </label>
          )}

          <label>
            Email
            <input
              type="email"
              value={form.email}
              onChange={(event) => update('email', event.target.value)}
              autoComplete="email"
            />
            {errors.email && <span className="error">{errors.email}</span>}
          </label>

          <label>
            Password
            <input
              type="password"
              value={form.password}
              onChange={(event) => update('password', event.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
            {errors.password && <span className="error">{errors.password}</span>}
          </label>

          {message && <p className="error banner">{message}</p>}

          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>
      </div>
    </div>
  );
}
