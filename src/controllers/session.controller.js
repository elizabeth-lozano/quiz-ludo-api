const { matchedData } = require('express-validator');
const sessionService = require('../services/session.service');

// What a client is allowed to see of a game.
function toJson(session) {
  return {
    code: session.join_pin,
    status: session.status,
    set_id: session.set_id,
    host_id: session.host_id,
    current_position: session.current_position,
    question_started_at: session.question_started_at,
    started_at: session.started_at,
    ended_at: session.ended_at,
    created_at: session.created_at,
  };
}

async function create(req, res) {
  const { set_id } = matchedData(req, { locations: ['body'] });
  const session = await sessionService.create(set_id, req.user);
  res.status(201).json(toJson(session));
}

async function get(req, res) {
  const { code } = matchedData(req);
  const session = await sessionService.get(code);
  res.status(200).json(toJson(session));
}

// One PATCH, two meanings: a new status, or the next question.
async function changeStatus(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  const { status, current_position: position } = matchedData(req, { locations: ['body'] });
  const session = position === undefined
    ? await sessionService.changeStatus(code, status, req.user)
    : await sessionService.moveToQuestion(code, position, req.user);
  res.status(200).json(toJson(session));
}

// The question and its choices. is_correct is NEVER in this list.
async function question(req, res) {
  const { code } = matchedData(req);
  const { session, question: q, total } = await sessionService.currentQuestion(code, req.user);
  res.status(200).json({
    id: q.question_id,
    position: q.position,
    total,
    text: q.question_text,
    time_limit_sec: q.time_limit_sec,
    started_at: session.question_started_at,
    choices: q.choices.map((choice) => ({ id: choice.choice_id, index: choice.choice_index, text: choice.choice_text })),
  });
}

module.exports = { create, get, changeStatus, question };