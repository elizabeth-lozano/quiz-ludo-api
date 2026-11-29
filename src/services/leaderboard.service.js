const sessionService = require('./session.service');
const playerRepository = require('../repositories/player.repository');
const { rankPlayers } = require('../utils/ranking');
const { forbidden } = require('../errors/app-error');

// Rule: the host (or an admin) reads the board at any time. A seated player reads it only after
// the game has ended. Anyone else is refused.
async function get(code, user, limit) {
  const session = await sessionService.findOrFail(code);
  const isHost = session.host_id === user.user_id || user.role === 'ADMIN';
  if (!isHost) {
    const seat = await playerRepository.findSeat(session.session_id, user.user_id);
    if (!seat) throw forbidden('Only the host and the players of this game can read the leaderboard.');
    if (session.status !== 'CLOSED') throw forbidden('The leaderboard is shown after the game ends.');
  }
  const players = await playerRepository.findAllBySession(session.session_id); // best score first
  const ranked = rankPlayers(players.map((p) => ({ nickname: p.nickname, color: p.color, score: p.score })));
  return { session, leaderboard: ranked.slice(0, limit) };
}

module.exports = { get };