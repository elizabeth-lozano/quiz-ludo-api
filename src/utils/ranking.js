// Standard competition ranking: equal scores share a rank, and the next rank skips: 1, 2, 2, 4.
// Pure: the same players always give the same ranks.
function rankPlayers(players) {
  return players.map((player) => ({
    ...player,
    rank: 1 + players.filter((other) => other.score > player.score).length,
  }));
}

module.exports = { rankPlayers };