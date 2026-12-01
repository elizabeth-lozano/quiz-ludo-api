// UNIT tests for pointsFor (src/utils/scoring.js). It is a pure function:
// no database and no fakes needed. We test the edges: 0 ms, the limit, one past it.
const { pointsFor, BASE_POINTS } = require('../../src/utils/scoring');

const question = { time_limit_sec: 20 }; // 20 000 ms

test('an instant correct answer gets the full 1000 points', () => {
  expect(pointsFor(question, true, 0)).toBe(BASE_POINTS);
});

test('a correct answer half-way through the limit gets 750', () => {
  expect(pointsFor(question, true, 10000)).toBe(750);
});

test('a correct answer exactly at the limit still scores (500)', () => {
  expect(pointsFor(question, true, 20000)).toBe(500);
});

test('a correct answer 1 ms late scores 0', () => {
  expect(pointsFor(question, true, 20001)).toBe(0);
});

test('a wrong answer scores 0, even when it is instant', () => {
  expect(pointsFor(question, false, 0)).toBe(0);
});

test('a negative time (clock slip) is treated as 0 ms, not as a bonus', () => {
  expect(pointsFor(question, true, -500)).toBe(BASE_POINTS);
});
