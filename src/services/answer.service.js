const { sequelize } = require('../models');
const sessionService = require('./session.service');
const questionRepository = require('../repositories/question.repository');
const playerRepository = require('../repositories/player.repository');
const answerRepository = require('../repositories/answer.repository');
const { pointsFor } = require('../utils/scoring');
const { badRequest, forbidden, conflict } = require('../errors/app-error');

async function submit(code, questionId, choiceId, user) {
  const session = await sessionService.findOrFail(code); // 404

  // 1. the game must be running
  if (session.status !== 'RUNNING') {
    throw conflict('SESSION_NOT_RUNNING', 'This game is not running.');
  }
  // 2. the caller must be seated
  const seat = await playerRepository.findSeat(session.session_id, user.user_id);
  if (!seat) throw forbidden('You are not seated in this game.');

  // 3. the answer must be for the CURRENT question
  const current = await questionRepository.findByPosition(session.set_id, session.current_position);
  if (!current || current.question_id !== questionId) {
    throw conflict('NOT_CURRENT_QUESTION', 'That is not the question being asked now.');
  }
  // 4. the choice must belong to that question
  const choice = current.choices.find((c) => c.choice_id === choiceId);
  if (!choice) {
    throw badRequest('CHOICE_NOT_IN_QUESTION', 'That choice does not belong to this question.');
  }

  // The SERVER measures the time. The client never sends it.
  const elapsedMs = Date.now() - new Date(session.question_started_at).getTime();
  const points = pointsFor(current, choice.is_correct, elapsedMs);

  // The answer and the score go in together, or not at all.
  // A second answer to the same question is refused by the UNIQUE rule (409).
  const player = await sequelize.transaction(async (t) => {
    await answerRepository.create({
      player_id: seat.player_id,
      question_id: current.question_id,
      choice_id: choice.choice_id,
      round_no: session.current_position,
      is_correct: choice.is_correct,
      response_time_ms: elapsedMs,
    }, t);
    if (points > 0) await playerRepository.addScore(seat.player_id, points, t);
    return playerRepository.findById(seat.player_id, t);
  });

  return { choice, points, elapsedMs, score: player.score };
}

module.exports = { submit };