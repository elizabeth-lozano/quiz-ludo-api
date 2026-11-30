const { Answer } = require('../models');

function create(data, transaction) {
  return Answer.create(data, { transaction });
}

module.exports = { create };