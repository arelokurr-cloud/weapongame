import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SAVE,
  deriveInitialDisplayName,
  formatAuthError,
  isValidUid,
  mergeSaves,
  sanitizeSave,
  savesEqual,
  validateDisplayName,
} from './saveData';

test('sanitizeSave normalizes missing, negative, float, and oversized values', () => {
  const result = sanitizeSave({
    w: [3.9, -5, 'not-a-num', 9999999],
    bolt: true,
    sec: 0,
    champ: 2.7,
    best: -10,
    hs: 999999999999,
    ak: 25,
    ap: '10',
  });
  assert.deepEqual(result, {
    w: [3, 0, 0, 100000],
    bolt: 1,
    sec: 0,
    champ: 2,
    best: 0,
    hs: 100000000,
    ak: 25,
    ap: 10,
  });
});

test('sanitizeSave handles non-object inputs gracefully', () => {
  assert.deepEqual(sanitizeSave(null), DEFAULT_SAVE);
  assert.deepEqual(sanitizeSave(undefined), DEFAULT_SAVE);
  assert.deepEqual(sanitizeSave('corrupt'), DEFAULT_SAVE);
});

test('mergeSaves keeps highest progress from both local and cloud saves', () => {
  const local = sanitizeSave({
    w: [2, 5, 0, 1],
    bolt: 1,
    sec: 0,
    champ: 1,
    best: 7,
    hs: 1500,
    ak: 12,
    ap: 4,
  });
  const cloud = sanitizeSave({
    w: [5, 1, 3, 0],
    bolt: 0,
    sec: 1,
    champ: 3,
    best: 4,
    hs: 2400,
    ak: 20,
    ap: 10,
  });
  assert.deepEqual(mergeSaves(local, cloud), {
    w: [5, 5, 3, 1],
    bolt: 1,
    sec: 1,
    champ: 3,
    best: 7,
    hs: 2400,
    ak: 20,
    ap: 10,
  });
});

test('savesEqual accurately compares saves', () => {
  const a = sanitizeSave({ w: [1, 2, 3, 4], bolt: 1, hs: 500 });
  const b = sanitizeSave({ w: [1, 2, 3, 4], bolt: 1, hs: 500 });
  const c = sanitizeSave({ w: [1, 2, 3, 5], bolt: 1, hs: 500 });
  assert.equal(savesEqual(a, b), true);
  assert.equal(savesEqual(a, c), false);
});

test('validateDisplayName enforces min/max bounds and trims whitespace', () => {
  assert.equal(validateDisplayName('  Ege   Kaya  ').valid, true);
  assert.equal(validateDisplayName('  Ege   Kaya  ').value, 'Ege Kaya');
  assert.equal(validateDisplayName('A').valid, false);
  assert.equal(validateDisplayName('x'.repeat(33)).valid, false);
  assert.equal(validateDisplayName('x'.repeat(32)).valid, true);
});

test('isValidUid enforces blueprint regex and max length', () => {
  assert.equal(isValidUid('abc_123-XYZ'), true);
  assert.equal(isValidUid(''), false);
  assert.equal(isValidUid('bad/uid'), false);
  assert.equal(isValidUid('a'.repeat(129)), false);
});

test('deriveInitialDisplayName falls back cleanly', () => {
  assert.equal(deriveInitialDisplayName('Kaan', 'k@test.com'), 'Kaan');
  assert.equal(deriveInitialDisplayName(null, 'hero@example.com'), 'hero');
  assert.equal(deriveInitialDisplayName('x', null), 'Oyuncu');
});

test('formatAuthError maps known Firebase auth errors to Turkish messages', () => {
  assert.match(formatAuthError({ code: 'auth/popup-closed-by-user' }), /kapatıldı/);
  assert.match(formatAuthError({ code: 'auth/popup-blocked' }), /engelledi/);
  assert.match(formatAuthError({ code: 'unknown' }), /hata oluştu/);
});
