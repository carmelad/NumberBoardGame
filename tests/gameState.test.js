const assert = require("node:assert/strict");
const Engine = require("../engine/gameState");

// Construct a standard 10-column row.
function row(...values) {
  return [
    ...values,
    ...Array(10 - values.length).fill(null)
  ];
}

// Test 1: Independent state cloning.
{
  const original = Engine.createState({
    board: [row(1, 9, 5)]
  });

  const copy = Engine.cloneState(original);

  copy.board[0][0] = null;

  assert.equal(original.board[0][0], 1);

  console.log("PASS: Independent state cloning");
}

// Test 2: Matching values.
{
  assert.equal(Engine.valuesMatch(5, 5), true);
  assert.equal(Engine.valuesMatch(1, 9), true);
  assert.equal(Engine.valuesMatch(4, 6), true);
  assert.equal(Engine.valuesMatch(2, 3), false);
  assert.equal(Engine.valuesMatch(null, 5), false);

  console.log("PASS: Matching values");
}

// Test 3: Legal move generation.
{
  const state = Engine.createState({
    board: [row(1, 9, 3)]
  });

  const moves = Engine.getLegalMoves(state);

  assert.equal(moves.length, 1);
  assert.equal(moves[0].points, 2);

  console.log("PASS: Legal move generation");
}

// Test 4: Simulate a move without mutation.
{
  const state = Engine.createState({
    board: [row(1, 9, 3)]
  });

  const move = Engine.getLegalMoves(state)[0];
  const next = Engine.applyAction(state, move);

  assert.equal(next.board[0][0], null);
  assert.equal(next.board[0][1], null);
  assert.equal(next.board[0][2], 3);

  assert.equal(next.score, 2);
  assert.equal(next.currentPlayer, "ai");

  assert.equal(state.board[0][0], 1);
  assert.equal(state.score, 0);

  console.log("PASS: Move simulation");
}

// Test 5: Row clearing and bonus.
{
  const state = Engine.createState({
    board: [
      row(1, 9),
      row(3, 4)
    ]
  });

  const move = Engine.getLegalMoves(state).find(
    move =>
      move.first.row === 0 &&
      move.second.row === 0
  );

  const next = Engine.applyAction(state, move);

  assert.equal(next.board.length, 1);
  assert.equal(next.score, 12);

  console.log("PASS: Row clearing bonus");
}

// Test 6: Complete board clearing.
{
  const state = Engine.createState({
    board: [row(1, 9)]
  });

  const next = Engine.applyAction(
    state,
    Engine.getLegalMoves(state)[0]
  );

  assert.equal(next.score, 162);
  assert.equal(next.levelCleared, true);
  assert.equal(Engine.isTerminal(next), true);

  console.log("PASS: Complete board clearing");
}

// Test 7: Add Numbers action.
{
  const state = Engine.createState({
    board: [row(1, 2, 3)],
    additionsLeft: 3
  });

  const actions = Engine.getLegalActions(state);

  assert.equal(actions.length, 1);
  assert.equal(actions[0].type, "add");

  const next = Engine.applyAction(state, actions[0]);

  assert.equal(next.board.length, 2);
  assert.equal(next.additionsLeft, 2);
  assert.equal(next.currentPlayer, "human");

  console.log("PASS: Add Numbers action");
}

// Test 8: Game-over detection.
{
  const state = Engine.createState({
    board: [row(1, 2, 3)],
    additionsLeft: 0
  });

  assert.equal(Engine.isTerminal(state), true);

  console.log("PASS: Game-over detection");
}

// Test 9: AI scoring.
{
  const state = Engine.createState({
    board: [row(5, 5, 2)],
    currentPlayer: "ai"
  });

  const next = Engine.applyAction(
    state,
    Engine.getLegalMoves(state)[0]
  );

  assert.equal(next.aiScore, 2);
  assert.equal(next.score, 0);
  assert.equal(next.currentPlayer, "human");

  console.log("PASS: AI scoring and turn switching");
}
// Test 10: Diagonal connections.
{
  const state = Engine.createState({
    board: [
      row(1),
      row(null, 9, 3)
    ]
  });

  const path = Engine.getConnectionPath(
    state.board,
    { row: 0, col: 0 },
    { row: 1, col: 1 }
  );

  assert.equal(path.kind, "straight");
  assert.equal(path.cells.length, 2);

  console.log("PASS: Diagonal connections");
}

// Test 11: Blocked connections.
{
  const state = Engine.createState({
    board: [row(1, 3, 9)]
  });

  const path = Engine.getConnectionPath(
    state.board,
    { row: 0, col: 0 },
    { row: 0, col: 2 }
  );

  assert.equal(path, null);

  console.log("PASS: Blocked connections");
}

// Test 12: Long-distance connections.
{
  const state = Engine.createState({
    board: [row(1, null, null, 9)]
  });

  const path = Engine.getConnectionPath(
    state.board,
    { row: 0, col: 0 },
    { row: 0, col: 3 }
  );

  assert.equal(path.cells.length, 4);

  console.log("PASS: Long-distance connections");
}

// Test 13: Wraparound connections.
{
  const firstRow = Array(10).fill(null);
  firstRow[9] = 4;

  const state = Engine.createState({
    board: [
      firstRow,
      row(6, 3)
    ]
  });

  const path = Engine.getConnectionPath(
    state.board,
    { row: 0, col: 9 },
    { row: 1, col: 0 }
  );

  assert.equal(path.kind, "reading");
  assert.equal(path.cells.length, 2);

  console.log("PASS: Wraparound connections");
}

// Test 14: Reject illegal matches.
{
  const state = Engine.createState({
    board: [row(1, 9, 3)]
  });

  assert.throws(() => {
    Engine.applyAction(state, {
      type: "match",
      first: { row: 0, col: 0 },
      second: { row: 0, col: 2 }
    });
  });

  console.log("PASS: Illegal match rejection");
}

// Test 15: Reject unnecessary additions.
{
  const state = Engine.createState({
    board: [row(1, 9, 3)]
  });

  assert.throws(() => {
    Engine.applyAction(state, {
      type: "add"
    });
  });

  console.log("PASS: Illegal addition rejection");
}

// Test 16: Winner detection.
{
  const state = Engine.createState({
    board: [row(1, 2, 3)],
    score: 40,
    aiScore: 65,
    additionsLeft: 0
  });

  assert.equal(Engine.getWinner(state), "ai");

  console.log("PASS: Winner detection");
}

// Test 17: Draw detection.
{
  const state = Engine.createState({
    board: [row(1, 2, 3)],
    score: 40,
    aiScore: 40,
    additionsLeft: 0
  });

  assert.equal(Engine.getWinner(state), "draw");

  console.log("PASS: Draw detection");
}

// Test 18: Independent simulated branches.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5)]
  });

  const moves = Engine.getLegalMoves(state);

  const branchA = Engine.applyAction(state, moves[0]);
  const branchB = Engine.applyAction(state, moves[1]);

  assert.notDeepEqual(branchA.board, branchB.board);
  assert.deepEqual(state.board, [row(1, 9, 5, 5)]);

  console.log("PASS: Independent simulation branches");
}

console.log("\nAll 18 game-state tests passed!");
