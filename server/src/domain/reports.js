// Date ranges for the three reports described in the brief.
// All ranges are inclusive and expressed as YYYY-MM-DD strings.

function pad(value) {
  return String(value).padStart(2, '0');
}

function parseDateString(value) {
  const [year, month, day] = value.split('-').map(Number);
  return { year, month, day };
}

function formatDate({ year, month, day }) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function lastDayOfMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

// Daily: the selected date only.
function dailyRange(date) {
  return { from: date, to: date };
}

// Month to date: the 1st of the selected month up to the selected date.
function monthToDateRange(date) {
  const { year, month } = parseDateString(date);
  return { from: formatDate({ year, month, day: 1 }), to: date };
}

// Monthly: the whole previous calendar month.
function previousMonthRange(date) {
  const { year, month } = parseDateString(date);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  return {
    from: formatDate({ year: prevYear, month: prevMonth, day: 1 }),
    to: formatDate({ year: prevYear, month: prevMonth, day: lastDayOfMonth(prevYear, prevMonth) }),
  };
}

module.exports = { dailyRange, monthToDateRange, previousMonthRange };
