// Shared reading rules: the time slots, the limits, and the validation used by
// both the API and (in spirit) the UI. Keeping the rules in one place means the
// messages the user sees never drift from the ones the API returns.

const SLOTS = [
  { key: 'morning', label: 'Morning (fasting)' },
  { key: 'after_breakfast', label: 'After breakfast' },
  { key: 'after_lunch', label: 'After lunch' },
  { key: 'after_dinner', label: 'After dinner' },
];

const SLOT_KEYS = SLOTS.map((slot) => slot.key);

const MIN_VALUE = 40;
const MAX_VALUE = 600;
const MAX_READINGS_PER_DAY = 4;

const MESSAGES = {
  valueRequired: 'Please enter a glucose value.',
  valueRange: 'Value must be between 40 and 600 mg/dl.',
  duplicateSlot: (label) =>
    `You already have ${article(label)} ${label} reading for this date.`,
  dailyLimit: 'You can add only 4 readings per day.',
  futureDate: 'Date cannot be in the future.',
};

function article(label) {
  return /^[aeiou]/i.test(label) ? 'an' : 'a';
}

function slotLabel(key) {
  const slot = SLOTS.find((item) => item.key === key);
  return slot ? slot.label : key;
}

function todayAsDateString(now = new Date()) {
  // The app deals in plain calendar days, not instants. We use the server's
  // local day so "today" matches the machine the app runs on.
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// Field-level rules. These do not need the database.
function validateReadingInput(input = {}, { today = todayAsDateString() } = {}) {
  const errors = [];
  const { date, slot } = input;
  const rawValue = input.value;

  if (!isValidDateString(date)) {
    errors.push({ field: 'date', message: 'Please choose a valid date.' });
  }

  if (!SLOT_KEYS.includes(slot)) {
    errors.push({ field: 'slot', message: 'Please choose a time slot.' });
  }

  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    errors.push({ field: 'value', message: MESSAGES.valueRequired });
  } else {
    const value = Number(rawValue);
    if (!Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
      errors.push({ field: 'value', message: MESSAGES.valueRange });
    }
  }

  if (isValidDateString(date) && date > today) {
    errors.push({ field: 'date', message: MESSAGES.futureDate });
  }

  return {
    errors,
    value: errors.length === 0 ? { date, slot, value: Number(rawValue) } : null,
  };
}

// Rules that depend on the readings already stored for that day.
// `existing` is the list of { slot } rows for the same user and date,
// optionally excluding the row being edited.
function validateAgainstExisting(existing, { slot }) {
  // The daily cap is checked first: once a day is full, "you can add only 4
  // readings per day" is the more useful message than a slot clash, because
  // every slot is taken by then.
  if (existing.length >= MAX_READINGS_PER_DAY) {
    return MESSAGES.dailyLimit;
  }
  if (existing.some((reading) => reading.slot === slot)) {
    return MESSAGES.duplicateSlot(slotLabel(slot));
  }
  return null;
}

module.exports = {
  SLOTS,
  SLOT_KEYS,
  MIN_VALUE,
  MAX_VALUE,
  MAX_READINGS_PER_DAY,
  MESSAGES,
  article,
  slotLabel,
  todayAsDateString,
  isValidDateString,
  validateReadingInput,
  validateAgainstExisting,
};
