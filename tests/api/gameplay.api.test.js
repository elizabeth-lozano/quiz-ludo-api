// HTTP tests with supertest: one whole game, from the lobby to the leaderboard.
const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

describe('a whole game', () => {
  let host;
  let player;
  let code;
  let questionId;
  let rightChoice;

  beforeAll(async () => {
    host = await bearer('2099-0001');
    player = await bearer('2099-1005'); // seeded Nina: she has no seat in any game

    const set = await request(app).post('/api/v1/question-sets').set('Authorization', host)
      .send({ title: `Game test ${Date.now()}`, category: 'Testing' });
    const question = await request(app).post(`/api/v1/question-sets/${set.body.id}/questions`).set('Authorization', host)
      .send({
        text: 'Which system sorts nonfiction books?',
        time_limit_sec: 30,
        choices: [
          { text: 'Dewey Decimal', is_correct: true },
          { text: 'Cover color', is_correct: false },
        ],
      });
    questionId = question.body.id;
    rightChoice = question.body.choices.find((c) => c.is_correct).id;

    const game = await request(app).post('/api/v1/sessions').set('Authorization', host).send({ set_id: set.body.id });
    code = game.body.code;
    await request(app).post(`/api/v1/sessions/${code}/players`).set('Authorization', player).send({ nickname: 'Nina' });
  });

  test('the game starts in the lobby, and the question is hidden until it runs (409)', async () => {
    const res = await request(app).get(`/api/v1/sessions/${code}/question`).set('Authorization', player);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SESSION_NOT_RUNNING');
  });

  test('RUNNING starts question 1 and the server clock', async () => {
    const res = await request(app).patch(`/api/v1/sessions/${code}`).set('Authorization', host).send({ status: 'RUNNING' });
    expect(res.status).toBe(200);
    expect(res.body.current_position).toBe(1);
    expect(res.body.question_started_at).toEqual(expect.any(String));
  });

  test('the question never shows which choice is correct', async () => {
    const res = await request(app).get(`/api/v1/sessions/${code}/question`).set('Authorization', player);
    expect(res.status).toBe(200);
    expect(res.body.choices).toHaveLength(2);
    expect(JSON.stringify(res.body)).not.toContain('is_correct');
  });

  test('a correct answer scores by speed and the server measured the time', async () => {
    const res = await request(app).post(`/api/v1/sessions/${code}/answers`).set('Authorization', player)
      .send({ question_id: questionId, choice_id: rightChoice });
    expect(res.status).toBe(201);
    expect(res.body.is_correct).toBe(true);
    expect(res.body.points).toBeGreaterThan(900);
    expect(res.body.points).toBeLessThanOrEqual(1000);
    expect(res.body.score).toBe(res.body.points);
  });

  test('answering the same question twice answers 409 ALREADY_ANSWERED', async () => {
    const res = await request(app).post(`/api/v1/sessions/${code}/answers`).set('Authorization', player)
      .send({ question_id: questionId, choice_id: rightChoice });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_ANSWERED');
  });

  test('an answer to a question that is not the current one answers 409', async () => {
    const res = await request(app).post(`/api/v1/sessions/${code}/answers`).set('Authorization', player)
      .send({ question_id: 999999, choice_id: rightChoice });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_CURRENT_QUESTION');
  });

  test('moving past the last question answers 409 NO_MORE_QUESTIONS', async () => {
    const res = await request(app).patch(`/api/v1/sessions/${code}`).set('Authorization', host).send({ current_position: 2 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NO_MORE_QUESTIONS');
  });

  test('the leaderboard is hidden from a player while the game runs (403)', async () => {
    const res = await request(app).get(`/api/v1/sessions/${code}/leaderboard`).set('Authorization', player);
    expect(res.status).toBe(403);
  });

  test('after the game is closed, a player sees the leaderboard with Nina first', async () => {
    const closed = await request(app).patch(`/api/v1/sessions/${code}`).set('Authorization', host).send({ status: 'CLOSED' });
    expect(closed.status).toBe(200);
    expect(closed.body.ended_at).toEqual(expect.any(String));
    const res = await request(app).get(`/api/v1/sessions/${code}/leaderboard`).set('Authorization', player);
    expect(res.status).toBe(200);
    expect(res.body.leaderboard[0]).toMatchObject({ nickname: 'Nina', rank: 1 });
  });

  test('an answer after the game closed answers 409 SESSION_NOT_RUNNING', async () => {
    const res = await request(app).post(`/api/v1/sessions/${code}/answers`).set('Authorization', player)
      .send({ question_id: questionId, choice_id: rightChoice });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SESSION_NOT_RUNNING');
  });
});
