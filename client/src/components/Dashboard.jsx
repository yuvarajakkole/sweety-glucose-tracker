import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { today } from '../dates.js';
import ReadingForm from './ReadingForm.jsx';
import ReadingsList from './ReadingsList.jsx';
import Reports from './Reports.jsx';

export default function Dashboard({ user, slots, onLogout }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ readings: [], total: 0, page: 1, limit: 20 });
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [reportDate, setReportDate] = useState(today());
  const [refreshKey, setRefreshKey] = useState(0);

  const loadReadings = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.listReadings(page);
      setData(result);
      setNotice('');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadReadings();
  }, [loadReadings, refreshKey]);

  function refresh() {
    setRefreshKey((key) => key + 1);
  }

  async function handleSaved() {
    setEditing(null);
    setPage(1);
    refresh();
  }

  async function handleDelete(reading) {
    try {
      await api.deleteReading(reading.id);
      if (editing && editing.id === reading.id) setEditing(null);
      refresh();
    } catch (error) {
      setNotice(error.message);
    }
  }

  const pageCount = Math.max(1, Math.ceil(data.total / data.limit));

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <span className="brand">Sweety</span>
          <span className="muted"> signed in as {user.name}</span>
        </div>
        <button type="button" className="link" onClick={onLogout}>
          Log out
        </button>
      </header>

      {notice && <p className="error banner">{notice}</p>}

      <main className="layout">
        <section className="card">
          <h2>{editing ? 'Edit reading' : 'Add a reading'}</h2>
          <ReadingForm
            slots={slots}
            editing={editing}
            onSaved={handleSaved}
            onCancel={() => setEditing(null)}
          />
        </section>

        <section className="card">
          <h2>Your readings</h2>
          <ReadingsList
            readings={data.readings}
            slots={slots}
            loading={loading}
            total={data.total}
            page={page}
            pageCount={pageCount}
            onPageChange={setPage}
            onEdit={(reading) => setEditing(reading)}
            onDelete={handleDelete}
          />
        </section>

        <section className="card reports-card">
          <h2>Reports</h2>
          <Reports
            date={reportDate}
            onDateChange={setReportDate}
            slots={slots}
            refreshKey={refreshKey}
          />
        </section>
      </main>
    </div>
  );
}
