const { matchedData } = require('express-validator');
const leaderboardService = require('../services/leaderboard.service');

async function get(req, res) {
  const { code, limit = 10 } = matchedData(req);
  const { session, leaderboard } = await leaderboardService.get(code, req.user, limit);
  res.status(200).json({ code: session.join_pin, status: session.status, leaderboard });
}

module.exports = { get };
