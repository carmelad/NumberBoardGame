const Engine = require("../engine/gameState");
const seededRandom = require("../engine/random");

function generateBoard(seed, rows = 8) {

  const random = seededRandom(seed);

  const board = Array.from(
    { length: rows },
    () => Array.from(
      { length: 10 },
      () => Math.floor(random() * 9) + 1
    )
  );

  // Guarantee at least one initial legal match.
  board[0][1] = 10 - board[0][0];

  return board;
}

function createBenchmarkState(
  seed,
  rows = 8,
  firstPlayer = "human"
) {

  return Engine.createState({
    board: generateBoard(seed, rows),
    score: 0,
    aiScore: 0,
    additionsLeft: 3,
    currentPlayer: firstPlayer,
    level: 1
  });
}

module.exports = {
  generateBoard,
  createBenchmarkState
};