const { matchedData } = require('express-validator');
const answerService = require('../services/answer.service');

async function submit(req, res) {
  const { code, question_id: questionId, choice_id: choiceId } = matchedData(req);
  const result = await answerService.submit(code, questionId, choiceId, req.user);
  res.status(201).json({
    question_id: questionId,
    choice_id: choiceId,
    is_correct: result.choice.is_correct,
    points: result.points,
    elapsed_ms: result.elapsedMs,
    score: result.score,
  });
}

module.exports = { submit };