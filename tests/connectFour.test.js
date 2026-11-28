const assert = require("node:assert/strict");

const Engine = require("../engine/connectFour");

function playMoves(columns) {

  let state = Engine.createState();

  for (const col of columns) {

    state = Engine.applyAction(state, {
      type: "drop",
      col
    });
  }

  return state;
}

// Test 1: Board dimensions.
{
  const state = Engine.createState();

  assert.equal(state.board.length, 6);

  assert.ok(
    state.board.every(row => row.length === 7)
  );

  console.log("PASS: Correct board dimensions");
}

// Test 2: Initial legal actions.
{
  const state = Engine.createState();

  assert.equal(
    Engine.getLegalActions(state).length,
    7
  );

  console.log("PASS: Initial legal actions");
}

// Test 3: Gravity.
{
  const state = playMoves([3, 3]);

  assert.equal(state.board[5][3], "human");
  assert.equal(state.board[4][3], "ai");

  console.log("PASS: Piece placement and gravity");
}

// Test 4: Turn switching.
{
  const state = playMoves([3]);

  assert.equal(state.currentPlayer, "ai");

  console.log("PASS: Correct turn switching");
}

// Test 5: State independence.
{
  const original = Engine.createState();

  const next = Engine.applyAction(original, {
    type: "drop",
    col: 3
  });

  assert.equal(original.board[5][3], null);
  assert.equal(next.board[5][3], "human");

  console.log("PASS: Original state preserved");
}

// Test 6: Horizontal win.
{
  const state = playMoves([
    0, 6, 1, 6, 2, 5, 3
  ]);

  assert.equal(Engine.getWinner(state), "human");
  assert.equal(state.gameOver, true);
  assert.equal(state.score, 1);

  console.log("PASS: Horizontal win detection");
}

// Test 7: Vertical win.
{
  const state = playMoves([
    0, 1, 0, 1, 0, 1, 0
  ]);

  assert.equal(Engine.getWinner(state), "human");

  console.log("PASS: Vertical win detection");
}

// Test 8: Ascending diagonal.
{
  const state = playMoves([
    0, 1, 1, 2, 6, 2, 2,
    3, 6, 3, 5, 3, 3
  ]);

  assert.equal(Engine.getWinner(state), "human");

  console.log("PASS: Ascending diagonal win");
}

// Test 9: Descending diagonal.
{
  const state = playMoves([
    6, 5, 5, 4, 0, 4, 4,
    3, 0, 3, 1, 3, 3
  ]);

  assert.equal(Engine.getWinner(state), "human");

  console.log("PASS: Descending diagonal win");
}

// Test 10: Full column rejection.
{
  const state = playMoves([
    0, 0, 0, 0, 0, 0
  ]);

  assert.equal(
    Engine.getLegalActions(state).length,
    6
  );

  assert.throws(() => {
    Engine.applyAction(state, {
      type: "drop",
      col: 0
    });
  });

  console.log("PASS: Full column rejection");
}

// Test 11: Invalid column rejection.
{
  const state = Engine.createState();

  assert.throws(() => {
    Engine.applyAction(state, {
      type: "drop",
      col: 7
    });
  });

  console.log("PASS: Invalid action rejection");
}

// Test 12: Terminal-state handling.
{
  const state = playMoves([
    0, 6, 1, 6, 2, 5, 3
  ]);

  assert.equal(
    Engine.isTerminal(state),
    true
  );

  assert.deepEqual(
    Engine.getLegalActions(state),
    []
  );

  assert.throws(() => {
    Engine.applyAction(state, {
      type: "drop",
      col: 4
    });
  });

  console.log("PASS: Terminal-state handling");
}

// Test 13: AI victory.
{
  const state = playMoves([
    0, 1, 0, 1, 2, 1, 2, 1
  ]);

  assert.equal(Engine.getWinner(state), "ai");
  assert.equal(state.aiScore, 1);
  assert.equal(state.score, 0);

  console.log("PASS: AI victory and reward");
}

// Test 14: Draw detection.
{
  const pattern = [
    "HHAAHHA",
    "AAHHAAH",
    "HHAAHHA",
    "AAHHAAH",
    "HHAAHHA",
    "AAHHAAH"
  ];

  const board = pattern.map(row =>
    [...row].map(cell =>
      cell === "H" ? "human" : "ai"
    )
  );

  board[0][0] = null;

  const state = Engine.createState({
    board,
    currentPlayer: "human"
  });

  const next = Engine.applyAction(state, {
    type: "drop",
    col: 0
  });

  assert.equal(next.gameOver, true);
  assert.equal(next.winner, "draw");
  assert.equal(next.score, 0);
  assert.equal(next.aiScore, 0);

  console.log("PASS: Draw detection");
}

console.log("\nAll 14 Connect Four tests passed!");