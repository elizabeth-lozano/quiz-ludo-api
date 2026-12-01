// HTTP tests with supertest: accounts and roles, through every layer, on the TEST database.
const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

// A new school ID and email for every test, so reruns never collide.
let counter = 0;
function newAccount(extra = {}) {
  counter += 1;
  const a = String(1000 + Math.floor(Math.random() * 8999));
  const b = String(1000 + Math.floor(Math.random() * 8999));
  return {
    school_id: `${a}-${b}`,
    full_name: 'Test Student',
    email: `student${Date.now()}${counter}@school.test`,
    password: 'Strong-Pass-1',
    ...extra,
  };
}

test('POST /auth/register answers 201 and never shows the password or hash', async () => {
  const res = await request(app).post('/api/v1/auth/register').send(newAccount());
  expect(res.status).toBe(201);
  expect(res.body.user.role).toBe('PLAYER');
  expect(JSON.stringify(res.body)).not.toMatch(/password/i);
});

test('registering and asking for ADMIN still gives a PLAYER', async () => {
  const res = await request(app).post('/api/v1/auth/register').send(newAccount({ role: 'ADMIN' }));
  expect(res.status).toBe(201);
  expect(res.body.user.role).toBe('PLAYER');
});

test('registering the same school ID twice answers 409 SCHOOL_ID_TAKEN', async () => {
  const account = newAccount();
  await request(app).post('/api/v1/auth/register').send(account);
  const res = await request(app).post('/api/v1/auth/register').send({ ...account, email: `other${Date.now()}@school.test` });
  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('SCHOOL_ID_TAKEN');
});

test('a weak password answers 400 VALIDATION_FAILED', async () => {
  const res = await request(app).post('/api/v1/auth/register').send(newAccount({ password: 'short' }));
  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_FAILED');
});

test('a wrong password and an unknown school ID answer the same 401', async () => {
  const wrong = await request(app).post('/api/v1/auth/login').send({ school_id: '2099-0001', password: 'Wrong-Pass-1' });
  const unknown = await request(app).post('/api/v1/auth/login').send({ school_id: '0000-0000', password: 'Wrong-Pass-1' });
  expect(wrong.status).toBe(401);
  expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
  expect(unknown.status).toBe(401);
  expect(unknown.body).toEqual(wrong.body);
});

test('login answers 200 with a token, and /auth/me knows who it is', async () => {
  const login = await request(app).post('/api/v1/auth/login').send({ school_id: '2099-0001', password: 'Demo12345' });
  expect(login.status).toBe(200);
  expect(login.body.token_type).toBe('Bearer');
  const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${login.body.token}`);
  expect(me.status).toBe(200);
  expect(me.body.user.school_id).toBe('2099-0001');
});

test('no token answers 401 AUTH_REQUIRED, a changed token 401 INVALID_TOKEN', async () => {
  const none = await request(app).get('/api/v1/auth/me');
  expect(none.status).toBe(401);
  expect(none.body.error.code).toBe('AUTH_REQUIRED');
  const token = (await bearer('2099-0001')).replace('Bearer ', '');
  const changed = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}x`);
  expect(changed.status).toBe(401);
  expect(changed.body.error.code).toBe('INVALID_TOKEN');
});

test('the old X-Demo-User header no longer logs anybody in', async () => {
  const res = await request(app).get('/api/v1/auth/me').set('X-Demo-User', '2099-0001');
  expect(res.status).toBe(401);
});

test('a player may not list accounts (403), an admin may (200)', async () => {
  const player = await request(app).get('/api/v1/users').set('Authorization', await bearer('2099-1001'));
  expect(player.status).toBe(403);
  expect(player.body.error.code).toBe('FORBIDDEN');
  const admin = await request(app).get('/api/v1/users').set('Authorization', await bearer('2099-0099'));
  expect(admin.status).toBe(200);
  expect(Array.isArray(admin.body)).toBe(true);
  expect(JSON.stringify(admin.body)).not.toMatch(/password/i);
});
