const questionSetRepository = require('../repositories/question-set.repository');
const questionRepository = require('../repositories/question.repository');
const sessionRepository = require('../repositories/session.repository');
const playerRepository = require('../repositories/player.repository');
const { constraintOf } = require('../errors/db-errors');
const { notFound, forbidden, conflict } = require('../errors/app-error');

// Hub Contract rule 5: six digits. 100000 to 999999 never starts with 0.
function randomCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function findOrFail(code) {
  const session = await sessionRepository.findByCode(code);
  if (!session) {
    throw notFound('SESSION_NOT_FOUND', `No game has the code ${code}.`);
  }
  return session;
}

function isHost(session, user) {
  return session.host_id === user.user_id || user.role === 'ADMIN';
}

// Rule: a host starts a game from one of their own question sets.
// Rule: the server makes the code. A client can never choose it.
async function create(setId, user) {
  const questionSet = await questionSetRepository.findById(setId);
  if (!questionSet) {
    throw notFound('QUESTION_SET_NOT_FOUND', `No question set has the id ${setId}.`);
  }
  if (questionSet.host_id !== user.user_id && user.role !== 'ADMIN') {
    throw forbidden('This question set belongs to another host.');
  }
  // A random code can already be in use. The UNIQUE rule on join_pin tells us, and we try again.
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      return await sessionRepository.create({
        set_id: questionSet.set_id,
        host_id: user.user_id,
        join_pin: randomCode(),
      });
    } catch (error) {
      if (constraintOf(error) !== 'game_sessions_join_pin_key') throw error;
    }
  }
  throw new Error('Could not find a free join code after 5 attempts.');
}

function get(code) {
  return findOrFail(code);
}

// Rule: which status may follow which.
const NEXT_STATUS = {
  LOBBY: ['RUNNING', 'CLOSED'],
  RUNNING: ['CLOSED'],
  CLOSED: [],
};

// Rule: only the host of this game (or an admin) changes its status.
// RUNNING starts question 1 and the clock. CLOSED stamps ended_at, which makes the game appear in /results.
async function changeStatus(code, status, user) {
  const session = await findOrFail(code);
  if (!isHost(session, user)) throw forbidden('This game belongs to another host.');
  if (!NEXT_STATUS[session.status].includes(status)) {
    throw conflict('INVALID_STATUS_CHANGE', `A ${session.status} game cannot become ${status}.`);
  }
  const changes = { status };
  if (status === 'RUNNING') {
    if ((await questionRepository.countBySet(session.set_id)) === 0) {
      throw conflict('SET_HAS_NO_QUESTIONS', 'This question set has no questions, so the game cannot start.');
    }
    changes.started_at = new Date();
    changes.current_position = 1;
    changes.question_started_at = new Date();
  }
  if (status === 'CLOSED') changes.ended_at = new Date();
  return sessionRepository.update(session, changes);
}

// Rule: the host moves the game to the NEXT question only, and each new question restarts the clock.
async function moveToQuestion(code, position, user) {
  const session = await findOrFail(code);
  if (!isHost(session, user)) throw forbidden('This game belongs to another host.');
  if (session.status !== 'RUNNING') {
    throw conflict('SESSION_NOT_RUNNING', 'Only a running game can move to another question.');
  }
  const next = session.current_position + 1;
  if (position !== next) {
    throw conflict('NOT_NEXT_QUESTION', `The next question is number ${next}.`);
  }
  if (next > (await questionRepository.countBySet(session.set_id))) {
    throw conflict('NO_MORE_QUESTIONS', 'That was the last question. Close the game.');
  }
  return sessionRepository.update(session, { current_position: next, question_started_at: new Date() });
}

// Rule: only the host, an admin or a seated player may read the question, and only while the game runs.
async function currentQuestion(code, user) {
  const session = await findOrFail(code);
  if (!isHost(session, user)) {
    const seat = await playerRepository.findSeat(session.session_id, user.user_id);
    if (!seat) throw forbidden('Only the host and the players of this game can read the question.');
  }
  if (session.status !== 'RUNNING') {
    throw conflict('SESSION_NOT_RUNNING', 'This game is not running.');
  }
  const question = await questionRepository.findByPosition(session.set_id, session.current_position);
  const total = await questionRepository.countBySet(session.set_id);
  return { session, question, total };
}

module.exports = { findOrFail, create, get, changeStatus, moveToQuestion, currentQuestion };