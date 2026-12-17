const {
  validateReadingInput,
  validateAgainstExisting,
  todayAsDateString,
  MAX_READINGS_PER_DAY,
} = require('../src/domain/readings');

const today = todayAsDateString();

function messagesFor(input) {
  return validateReadingInput(input, { today }).errors.map((error) => error.message);
}

describe('reading validation', () => {
  it('asks for a value when none is given', () => {
    expect(messagesFor({ date: today, slot: 'after_lunch' })).toContain(
      'Please enter a glucose value.'
    );
    expect(messagesFor({ date: today, slot: 'after_lunch', value: '   ' })).toContain(
      'Please enter a glucose value.'
    );
  });

  it('rejects values outside 40 to 600 mg/dl', () => {
    const rangeMessage = 'Value must be between 40 and 600 mg/dl.';
    expect(messagesFor({ date: today, slot: 'morning', value: 39 })).toContain(rangeMessage);
    expect(messagesFor({ date: today, slot: 'morning', value: 601 })).toContain(rangeMessage);
  });

  it('rejects values that are not whole numbers', () => {
    expect(messagesFor({ date: today, slot: 'morning', value: 120.5 })).toContain(
      'Value must be between 40 and 600 mg/dl.'
    );
    expect(messagesFor({ date: today, slot: 'morning', value: 'abc' })).toContain(
      'Value must be between 40 and 600 mg/dl.'
    );
  });

  it('accepts the boundary values and numeric strings', () => {
    expect(validateReadingInput({ date: today, slot: 'morning', value: 40 }, { today }).errors).toEqual([]);
    expect(validateReadingInput({ date: today, slot: 'morning', value: 600 }, { today }).errors).toEqual([]);
    const parsed = validateReadingInput({ date: today, slot: 'morning', value: '150' }, { today });
    expect(parsed.errors).toEqual([]);
    expect(parsed.value.value).toBe(150);
  });

  it('rejects a date in the future', () => {
    const future = new Date();
    future.setDate(future.getDate() + 1);
    const futureDate = `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, '0')}-${String(
      future.getDate()
    ).padStart(2, '0')}`;
    expect(validateReadingInput({ date: futureDate, slot: 'morning', value: 100 }, { today }).errors).toContainEqual({
      field: 'date',
      message: 'Date cannot be in the future.',
    });
  });

  it('rejects an unknown slot and a malformed date', () => {
    expect(messagesFor({ date: today, slot: 'midnight', value: 100 })).toContain(
      'Please choose a time slot.'
    );
    expect(messagesFor({ date: '2026-02-31', slot: 'morning', value: 100 })).toContain(
      'Please choose a valid date.'
    );
  });
});

describe('rules that need the readings already stored for the day', () => {
  it('allows only one reading per slot per day, with a readable slot name', () => {
    const message = validateAgainstExisting([{ slot: 'after_lunch' }], { slot: 'after_lunch' });
    expect(message).toBe('You already have an After lunch reading for this date.');
  });

  it('uses "a" for slots that do not start with a vowel', () => {
    const message = validateAgainstExisting([{ slot: 'morning' }], { slot: 'morning' });
    expect(message).toBe('You already have a Morning (fasting) reading for this date.');
  });

  it('stops at four readings a day', () => {
    const fullDay = [
      { slot: 'morning' },
      { slot: 'after_breakfast' },
      { slot: 'after_lunch' },
      { slot: 'after_dinner' },
    ];
    expect(fullDay).toHaveLength(MAX_READINGS_PER_DAY);
    expect(validateAgainstExisting(fullDay, { slot: 'morning' })).toBe(
      'You can add only 4 readings per day.'
    );
  });

  it('allows a free slot when the day is not full', () => {
    expect(validateAgainstExisting([{ slot: 'morning' }], { slot: 'after_dinner' })).toBeNull();
  });
});
