import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDate, formatRange } from '../dates.js';

const TYPES = [
  { key: 'daily', label: 'Daily' },
  { key: 'month-to-date', label: 'Month to date' },
  { key: 'monthly', label: 'Monthly' },
];

export default function Reports({ date, onDateChange, slots, refreshKey }) {
  const [type, setType] = useState('daily');
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    api
      .report(type, date)
      .then((result) => {
        if (!cancelled) setReport(result);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [type, date, refreshKey]);

  function slotLabel(key) {
    const slot = slots.find((item) => item.key === key);
    return slot ? slot.label : key;
  }

  return (
    <div>
      <div className="report-controls">
        <label>
          Date
          <input
            type="date"
            value={date}
            onChange={(event) => onDateChange(event.target.value)}
          />
        </label>
        <div className="tabs">
          {TYPES.map((item) => (
            <button
              key={item.key}
              type="button"
              className={type === item.key ? 'tab active' : 'tab'}
              onClick={() => setType(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="error banner">{error}</p>}

      {loading && <p className="muted">Loading report...</p>}

      {!loading && report && (
        <>
          <p className="range">{formatRange(report.from, report.to)}</p>

          {report.count === 0 ? (
            <p className="empty">
              No readings in this period yet. Once you add some, your highest, lowest and average
              will show up here.
            </p>
          ) : (
            <>
              <div className="stats">
                <div className="stat">
                  <span className="stat-label">Highest</span>
                  <span className="stat-value">{report.highest}</span>
                </div>
                <div className="stat">
                  <span className="stat-label">Lowest</span>
                  <span className="stat-value">{report.lowest}</span>
                </div>
                <div className="stat">
                  <span className="stat-label">Average</span>
                  <span className="stat-value">{report.average}</span>
                </div>
                <div className="stat">
                  <span className="stat-label">Readings</span>
                  <span className="stat-value">{report.count}</span>
                </div>
              </div>
              <p className="muted small">All values in mg/dl.</p>

              {report.readings && report.readings.length > 0 && (
                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Slot</th>
                      <th className="numeric">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.readings.map((reading) => (
                      <tr key={reading.id}>
                        <td>{formatDate(reading.date)}</td>
                        <td>{slotLabel(reading.slot)}</td>
                        <td className="numeric">{reading.value} mg/dl</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
