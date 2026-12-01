// UNIT tests for the answer rules. Every repository is replaced with jest.mock,
// so no database is used and each test runs in milliseconds.
jest.mock('../../src/models', () => ({
  sequelize: { transaction: jest.fn((work) => work('fake-transaction')) },
}));
jest.mock('../../src/services/session.service', () => ({ findOrFail: jest.fn() }));
jest.mock('../../src/repositories/question.repository', () => ({ findByPosition: jest.fn() }));
jest.mock('../../src/repositories/player.repository', () => ({
  findSeat: jest.fn(),
  addScore: jest.fn(),
  findById: jest.fn(),
}));
jest.mock('../../src/repositories/answer.repository', () => ({ create: jest.fn() }));

const sessionService = require('../../src/services/session.service');
const questionRepository = require('../../src/repositories/question.repository');
const playerRepository = require('../../src/repositories/player.repository');
const answerRepository = require('../../src/repositories/answer.repository');
const answerService = require('../../src/services/answer.service');

const STARTED = new Date('2026-12-01T10:00:00Z');
const user = { user_id: 5 };
const runningSession = {
  session_id: 1, set_id: 1, status: 'RUNNING', current_position: 2, question_started_at: STARTED,
};
const currentQuestion = {
  question_id: 20,
  time_limit_sec: 20,
  choices: [
    { choice_id: 200, is_correct: true },
    { choice_id: 201, is_correct: false },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  sessionService.findOrFail.mockResolvedValue(runningSession);
  playerRepository.findSeat.mockResolvedValue({ player_id: 9 });
  questionRepository.findByPosition.mockResolvedValue(currentQuestion);
  playerRepository.findById.mockResolvedValue({ score: 875 });
  jest.spyOn(Date, 'now').mockReturnValue(STARTED.getTime() + 5000); // the answer arrives at 5 s
});

afterEach(() => jest.restoreAllMocks());

test('a game that is not running refuses the answer (409), before anything else', async () => {
  sessionService.findOrFail.mockResolvedValue({ ...runningSession, status: 'LOBBY' });
  await expect(answerService.submit('123456', 20, 200, user))
    .rejects.toMatchObject({ status: 409, code: 'SESSION_NOT_RUNNING' });
  expect(playerRepository.findSeat).not.toHaveBeenCalled();
});

test('a caller who is not seated gets 403 and nothing is saved', async () => {
  playerRepository.findSeat.mockResolvedValue(null);
  await expect(answerService.submit('123456', 20, 200, user)).rejects.toMatchObject({ status: 403 });
  expect(answerRepository.create).not.toHaveBeenCalled();
});

test('an answer to another question is refused (409 NOT_CURRENT_QUESTION)', async () => {
  await expect(answerService.submit('123456', 21, 200, user))
    .rejects.toMatchObject({ status: 409, code: 'NOT_CURRENT_QUESTION' });
  expect(answerRepository.create).not.toHaveBeenCalled();
});

test('a choice from another question is refused (400 CHOICE_NOT_IN_QUESTION)', async () => {
  await expect(answerService.submit('123456', 20, 999, user))
    .rejects.toMatchObject({ status: 400, code: 'CHOICE_NOT_IN_QUESTION' });
  expect(answerRepository.create).not.toHaveBeenCalled();
});

test('a correct answer at 5 s of 20 s saves the answer and adds 875 points', async () => {
  const result = await answerService.submit('123456', 20, 200, user);
  expect(result).toMatchObject({ points: 875, elapsedMs: 5000, score: 875 });
  expect(answerRepository.create).toHaveBeenCalledWith(
    expect.objectContaining({ player_id: 9, question_id: 20, choice_id: 200, is_correct: true, response_time_ms: 5000 }),
    'fake-transaction'
  );
  expect(playerRepository.addScore).toHaveBeenCalledWith(9, 875, 'fake-transaction');
});

test('a wrong answer is saved but adds no points', async () => {
  const result = await answerService.submit('123456', 20, 201, user);
  expect(result.points).toBe(0);
  expect(answerRepository.create).toHaveBeenCalledTimes(1);
  expect(playerRepository.addScore).not.toHaveBeenCalled();
});
