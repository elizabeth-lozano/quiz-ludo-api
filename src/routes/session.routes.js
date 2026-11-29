const { Router } = require('express');
const sessionController = require('../controllers/session.controller');
const playerController = require('../controllers/player.controller');
const rules = require('../validators/session.validator');
const validate = require('../middlewares/validate');
const requireUser = require('../middlewares/require-user');
const answerController = require('../controllers/answer.controller');
const leaderboardController = require('../controllers/leaderboard.controller');

const router = Router();

router.post('/', requireUser('HOST', 'ADMIN'), rules.createRules, validate, sessionController.create);
router.get('/:code', rules.codeParam, validate, sessionController.get);
router.patch('/:code', requireUser('HOST', 'ADMIN'), rules.patchRules, validate, sessionController.changeStatus);

// Players are a part of a session, so their URLs sit under it.
router.post('/:code/players', requireUser(), rules.joinRules, validate, playerController.join);
router.get('/:code/players', rules.codeParam, validate, playerController.list);
router.get('/:code/question', requireUser(), rules.codeParam, validate, sessionController.question);
router.post('/:code/answers', requireUser(), rules.answerRules, validate, answerController.submit);
router.get('/:code/leaderboard', requireUser(), rules.leaderboardRules, validate, leaderboardController.get);

module.exports = router;