// UNIT tests for rankPlayers (src/utils/ranking.js): equal scores share a rank, then it skips.
const { rankPlayers } = require('../../src/utils/ranking');

test('ties share a rank and the next rank skips: 1, 2, 2, 4', () => {
  const ranked = rankPlayers([
    { nickname: 'A', score: 900 },
    { nickname: 'B', score: 500 },
    { nickname: 'C', score: 500 },
    { nickname: 'D', score: 100 },
  ]);
  expect(ranked.map((p) => p.rank)).toEqual([1, 2, 2, 4]);
});

test('everybody with the same score is first', () => {
  const ranked = rankPlayers([{ score: 0 }, { score: 0 }, { score: 0 }]);
  expect(ranked.map((p) => p.rank)).toEqual([1, 1, 1]);
});

test('an empty list gives an empty list', () => {
  expect(rankPlayers([])).toEqual([]);
});

test('it does not change the players it was given', () => {
  const input = [{ nickname: 'A', score: 10 }];
  rankPlayers(input);
  expect(input[0].rank).toBeUndefined();
});
