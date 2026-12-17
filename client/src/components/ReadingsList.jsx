import { formatDate } from '../dates.js';

export default function ReadingsList({
  readings,
  slots,
  loading,
  total,
  page,
  pageCount,
  onPageChange,
  onEdit,
  onDelete,
}) {
  function slotLabel(key) {
    const slot = slots.find((item) => item.key === key);
    return slot ? slot.label : key;
  }

  if (loading) return <p className="muted">Loading readings...</p>;

  if (total === 0) {
    return <p className="empty">No readings yet. Add your first one on the left.</p>;
  }

  return (
    <>
      <table className="table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Slot</th>
            <th className="numeric">Value</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {readings.map((reading) => (
            <tr key={reading.id}>
              <td>{formatDate(reading.date)}</td>
              <td>{slotLabel(reading.slot)}</td>
              <td className="numeric">{reading.value} mg/dl</td>
              <td className="actions">
                <button type="button" className="link" onClick={() => onEdit(reading)}>
                  Edit
                </button>
                <button type="button" className="link danger" onClick={() => onDelete(reading)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="pager">
        <button
          type="button"
          className="link"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <span className="muted">
          Page {page} of {pageCount} - {total} readings
        </span>
        <button
          type="button"
          className="link"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}
