import { useEffect, useState } from 'react';
import { api, clearToken, getToken, setToken } from './api.js';
import AuthPage from './components/AuthPage.jsx';
import Dashboard from './components/Dashboard.jsx';

const FALLBACK_SLOTS = [
  { key: 'morning', label: 'Morning (fasting)' },
  { key: 'after_breakfast', label: 'After breakfast' },
  { key: 'after_lunch', label: 'After lunch' },
  { key: 'after_dinner', label: 'After dinner' },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [slots, setSlots] = useState(FALLBACK_SLOTS);
  const [checking, setChecking] = useState(Boolean(getToken()));

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      if (!getToken()) {
        setChecking(false);
        return;
      }
      try {
        const { user: currentUser } = await api.me();
        if (!cancelled) setUser(currentUser);
      } catch (error) {
        clearToken();
      } finally {
        if (!cancelled) setChecking(false);
      }
    }

    async function loadMeta() {
      try {
        const meta = await api.meta();
        if (!cancelled && meta.slots) setSlots(meta.slots);
      } catch (error) {
        // The fallback list above matches the API, so the UI still works.
      }
    }

    restoreSession();
    loadMeta();
    return () => {
      cancelled = true;
    };
  }, []);

  function handleAuthenticated({ token, user: nextUser }) {
    setToken(token);
    setUser(nextUser);
  }

  function handleLogout() {
    clearToken();
    setUser(null);
  }

  if (checking) {
    return <div className="centered">Loading...</div>;
  }

  if (!user) {
    return <AuthPage onAuthenticated={handleAuthenticated} />;
  }

  return <Dashboard user={user} slots={slots} onLogout={handleLogout} />;
}
