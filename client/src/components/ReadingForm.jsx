import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { today } from '../dates.js';

const EMPTY = { date: '', slot: '', value: '' };

export default function ReadingForm({ slots, editing, onSaved, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY, date: today(), slot: slots[0]?.key || '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (editing) {
      setForm({ date: editing.date, slot: editing.slot, value: String(editing.value) });
    } else {
      setForm({ ...EMPTY, date: today(), slot: slots[0]?.key || '' });
    }
    setErrors({});
    setMessage('');
  }, [editing, slots]);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    setMessage('');

    const payload = {
      date: form.date,
      slot: form.slot,
      // Send the raw string so the API's "please enter a value" rule applies
      // to an empty box instead of being swallowed by the input's number type.
      value: form.value,
    };

    try {
      if (editing) {
        await api.updateReading(editing.id, payload);
      } else {
        await api.createReading(payload);
      }
      setForm({ ...EMPTY, date: form.date, slot: form.slot });
      onSaved();
    } catch (error) {
      const fieldErrors = error.fieldErrors || {};
      setErrors(fieldErrors);
      // Field-level problems are shown next to the input; the banner is for
      // problems with the reading as a whole, like a taken slot or a full day.
      setMessage(Object.keys(fieldErrors).length > 0 ? '' : error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label>
        Date
        <input
          type="date"
          value={form.date}
          max={today()}
          onChange={(event) => update('date', event.target.value)}
        />
        {errors.date && <span className="error">{errors.date}</span>}
      </label>

      <label>
        Time slot
        <select value={form.slot} onChange={(event) => update('slot', event.target.value)}>
          {slots.map((slot) => (
            <option key={slot.key} value={slot.key}>
              {slot.label}
            </option>
          ))}
        </select>
        {errors.slot && <span className="error">{errors.slot}</span>}
      </label>

      <label>
        Value (mg/dl)
        <input
          type="number"
          inputMode="numeric"
          step="1"
          value={form.value}
          onChange={(event) => update('value', event.target.value)}
          placeholder="e.g. 126"
        />
        {errors.value && <span className="error">{errors.value}</span>}
      </label>

      {message && <p className="error banner">{message}</p>}

      <div className="row">
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Saving...' : editing ? 'Save changes' : 'Add reading'}
        </button>
        {editing && (
          <button type="button" className="link" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
