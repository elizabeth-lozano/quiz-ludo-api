const { body, param, query } = require('express-validator');

// Hub Contract rule 5: a join code is six digits and does not start with 0.
const codeParam = param('code')
  .matches(/^[1-9][0-9]{5}$/).withMessage('the join code must be six digits');

// The client says which question set to play. The server makes the code.
const createRules = [
  body('set_id')
    .exists().withMessage('set_id is required')
    .bail()
    .isInt({ min: 1 }).withMessage('set_id must be a positive whole number')
    .toInt(),
];

// A client may only ask for these two. LOBBY is where every game starts.
const statusRules = [
  codeParam,
  body('status')
    .exists().withMessage('status is required')
    .bail()
    .isIn(['RUNNING', 'CLOSED']).withMessage('status must be RUNNING or CLOSED'),
];

// nickname VARCHAR(24) NOT NULL
const joinRules = [
  codeParam,
  body('nickname')
    .exists().withMessage('nickname is required')
    .bail()
    .isString().withMessage('nickname must be text')
    .bail()
    .trim()
    .isLength({ min: 2, max: 24 }).withMessage('nickname must be 2 to 24 characters long'),
];

// PATCH changes either the status or the question, never both and never neither.
const patchRules = [
  codeParam,
  body('status')
    .optional()
    .isIn(['RUNNING', 'CLOSED']).withMessage('status must be RUNNING or CLOSED'),
  body('current_position')
    .optional()
    .isInt({ min: 1 }).withMessage('current_position must be a positive whole number')
    .toInt(),
  body().custom((value) => {
    const sent = ['status', 'current_position'].filter((key) => value && value[key] !== undefined);
    if (sent.length !== 1) throw new Error('send either status or current_position');
    return true;
  }),
];

// The answer carries ONLY these two ids. Time and score are the server's business.
const answerRules = [
  codeParam,
  body('question_id')
    .exists().withMessage('question_id is required')
    .bail()
    .isInt({ min: 1 }).withMessage('question_id must be a positive whole number')
    .toInt(),
  body('choice_id')
    .exists().withMessage('choice_id is required')
    .bail()
    .isInt({ min: 1 }).withMessage('choice_id must be a positive whole number')
    .toInt(),
];

const leaderboardRules = [
  codeParam,
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 }).withMessage('limit must be a whole number from 1 to 50')
    .toInt(),
];

module.exports = { codeParam, createRules, statusRules, joinRules, patchRules, answerRules, leaderboardRules };