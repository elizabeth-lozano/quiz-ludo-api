// HTTP tests with supertest: the question bank (lists, ownership, nested questions).
const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

const goodQuestion = {
  text: 'Which place lends books to the public?',
  time_limit_sec: 20,
  choices: [
    { text: 'A library', is_correct: true },
    { text: 'A bakery', is_correct: false },
    { text: 'A garage', is_correct: false },
  ],
};

async function newSet(token) {
  const res = await request(app).post('/api/v1/question-sets').set('Authorization', token)
    .send({ title: `Test set ${Date.now()}`, category: 'Testing' });
  return res.body.id;
}

test('a list without a token answers 401', async () => {
  const res = await request(app).get('/api/v1/question-sets');
  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('AUTH_REQUIRED');
});

test('a list answers 200 in the { data, meta } envelope', async () => {
  const res = await request(app).get('/api/v1/question-sets?page=1&limit=5').set('Authorization', await bearer('2099-0001'));
  expect(res.status).toBe(200);
  expect(Array.isArray(res.body.data)).toBe(true);
  expect(res.body.meta).toEqual({ page: 1, limit: 5, total: expect.any(Number), pages: expect.any(Number) });
});

test('a search with no match is still 200 with an empty list', async () => {
  const res = await request(app).get('/api/v1/question-sets?q=zzzqqqnomatch').set('Authorization', await bearer('2099-0001'));
  expect(res.status).toBe(200);
  expect(res.body.data).toEqual([]);
  expect(res.body.meta.total).toBe(0);
});

test('sorting by a column that is not on the list answers 400', async () => {
  const res = await request(app).get('/api/v1/question-sets?sort=password_hash').set('Authorization', await bearer('2099-0001'));
  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_FAILED');
});

test('a host creates a set (201) and a question with its choices (201)', async () => {
  const host = await bearer('2099-0001');
  const setId = await newSet(host);
  expect(setId).toEqual(expect.any(Number));
  const res = await request(app).post(`/api/v1/question-sets/${setId}/questions`).set('Authorization', host).send(goodQuestion);
  expect(res.status).toBe(201);
  expect(res.body.position).toBe(1);
  expect(res.body.choices).toHaveLength(3);
});

test('two correct choices answer 400 VALIDATION_FAILED', async () => {
  const host = await bearer('2099-0001');
  const setId = await newSet(host);
  const twoCorrect = { ...goodQuestion, choices: [
    { text: 'A library', is_correct: true },
    { text: 'A school', is_correct: true },
  ] };
  const res = await request(app).post(`/api/v1/question-sets/${setId}/questions`).set('Authorization', host).send(twoCorrect);
  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_FAILED');
});

test("a player adding a question to a host's set answers 403 FORBIDDEN", async () => {
  const setId = await newSet(await bearer('2099-0001'));
  const res = await request(app).post(`/api/v1/question-sets/${setId}/questions`)
    .set('Authorization', await bearer('2099-1001')).send(goodQuestion);
  expect(res.status).toBe(403);
  expect(res.body.error.code).toBe('FORBIDDEN');
});

test("another host cannot read the first host's set (403)", async () => {
  const setId = await newSet(await bearer('2099-0001'));
  const res = await request(app).get(`/api/v1/question-sets/${setId}`).set('Authorization', await bearer('2099-0002'));
  expect(res.status).toBe(403);
});

test('?include=questions loads the set with its questions and choices', async () => {
  const host = await bearer('2099-0001');
  const setId = await newSet(host);
  await request(app).post(`/api/v1/question-sets/${setId}/questions`).set('Authorization', host).send(goodQuestion);
  const res = await request(app).get(`/api/v1/question-sets/${setId}?include=questions`).set('Authorization', host);
  expect(res.status).toBe(200);
  expect(res.body.questions).toHaveLength(1);
  expect(res.body.questions[0].choices).toHaveLength(3);
});
