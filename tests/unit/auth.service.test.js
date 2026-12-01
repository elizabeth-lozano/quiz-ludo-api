// UNIT tests for the login and register rules. The user repository is replaced with jest.mock.
jest.mock('../../src/repositories/user.repository', () => ({
  findForLogin: jest.fn(),
  create: jest.fn(),
}));

const userRepository = require('../../src/repositories/user.repository');
const password = require('../../src/security/password');
const authService = require('../../src/services/auth.service');

let account;

beforeAll(async () => {
  account = {
    user_id: 7,
    school_id: '2099-0001',
    role: 'HOST',
    password_hash: await password.hash('Right-Pass-1'),
  };
});

beforeEach(() => jest.clearAllMocks());

async function failureOf(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('the login should have failed');
}

test('a wrong password and an unknown school ID throw the SAME error', async () => {
  userRepository.findForLogin.mockResolvedValueOnce(account);
  const wrongPassword = await failureOf(authService.login('2099-0001', 'Wrong-Pass-1'));
  userRepository.findForLogin.mockResolvedValueOnce(null);
  const unknownId = await failureOf(authService.login('2099-9999', 'Right-Pass-1'));

  expect(wrongPassword.status).toBe(401);
  expect(wrongPassword.code).toBe('INVALID_CREDENTIALS');
  expect(unknownId.status).toBe(wrongPassword.status);
  expect(unknownId.code).toBe(wrongPassword.code);
  expect(unknownId.message).toBe(wrongPassword.message);
});

test('an account with no password hash can never log in', async () => {
  userRepository.findForLogin.mockResolvedValueOnce({ ...account, password_hash: null });
  const error = await failureOf(authService.login('2099-0001', 'Right-Pass-1'));
  expect(error.code).toBe('INVALID_CREDENTIALS');
});

test('the right password gives a token with three parts', async () => {
  userRepository.findForLogin.mockResolvedValueOnce(account);
  const result = await authService.login('2099-0001', 'Right-Pass-1');
  expect(result.token.split('.')).toHaveLength(3);
  expect(result.expiresIn).toBeGreaterThan(0);
});

test('register always makes a PLAYER and stores a hash, never the password', async () => {
  userRepository.create.mockImplementation(async (data) => data);
  await authService.register({
    school_id: '2099-5555', full_name: 'Test User', email: 'a@school.test',
    password: 'Plain-Pass-1', role: 'ADMIN',
  });
  const saved = userRepository.create.mock.calls[0][0];
  expect(saved.role).toBe('PLAYER');
  expect(saved.password_hash).not.toBe('Plain-Pass-1');
  expect(saved.password_hash).toMatch(/^\$2[aby]\$10\$/);
});
