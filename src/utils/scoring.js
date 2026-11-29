// The score formula, also written in the README.
const BASE_POINTS = 1000;

// Pure: the same inputs always give the same score, and nothing else is touched.
// A wrong answer, or a late one, scores 0. Faster answers score more.
function pointsFor(question, isCorrect, elapsedMs) {
  const limitMs = question.time_limit_sec * 1000;
  const elapsed = Math.max(0, elapsedMs);
  if (!isCorrect || elapsed > limitMs) return 0;
  return Math.round(BASE_POINTS * (1 - elapsed / (2 * limitMs)));
}

module.exports = { BASE_POINTS, pointsFor };