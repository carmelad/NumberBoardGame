const assert = require("node:assert/strict");

const Engine = require("../engine/gameState");
const Minimax = require("../agents/minimax");

function row(...values) {
  return [
    ...values,
    ...Array(10 - values.length).fill(null)
  ];
}

// Test 1: Select a legal move.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5, 3)]
  });

  const result = Minimax.chooseMove(state);

  const legal = Engine.getLegalActions(state);

  assert.ok(
    legal.some(action =>
      JSON.stringify(action) ===
      JSON.stringify(result.action)
    )
  );

  console.log("PASS: Legal move selection");
}

// Test 2: Preserve the original state.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5)]
  });

  const original = JSON.stringify(state);

  Minimax.chooseMove(state);

  assert.equal(JSON.stringify(state), original);

  console.log("PASS: Original state preserved");
}

// Test 3: Handle terminal states.
{
  const state = Engine.createState({
    board: [row(1, 2, 3)],
    additionsLeft: 0
  });

  const result = Minimax.chooseMove(state);

  assert.equal(result.action, null);

  console.log("PASS: Terminal-state handling");
}

// Test 4: Forced addition.
{
  const state = Engine.createState({
    board: [row(1, 2, 3)]
  });

  const result = Minimax.chooseMove(state);

  assert.equal(result.action.type, "add");

  console.log("PASS: Forced addition");
}

// Test 5: Immediate winning move.
{
  const state = Engine.createState({
    board: [row(1, 9)],
    currentPlayer: "ai"
  });

  const result = Minimax.chooseMove(state);
  const next = Engine.applyAction(state, result.action);

  assert.equal(next.aiScore, 162);
  assert.equal(next.levelCleared, true);

  console.log("PASS: Immediate winning move");
}

// Test 6: Score perspective.
{
  const state = Engine.createState({
    board: [row(1, 2, 3)],
    additionsLeft: 0,
    score: 30,
    aiScore: 50
  });

  assert.equal(Minimax.evaluate(state, "ai"), 20);
  assert.equal(Minimax.evaluate(state, "human"), -20);

  console.log("PASS: Correct player perspective");
}

// Test 7: Alpha-beta preserves Minimax result.
{
  const state = Engine.createState({
    board: [
      row(1, 9, 5, 5),
      row(2, 8, 4, 6)
    ]
  });

  const standard = Minimax.chooseMove(state, {
    depth: 3,
    pruning: false
  });

  const optimized = Minimax.chooseMove(state, {
    depth: 3,
    pruning: true
  });

  assert.equal(standard.value, optimized.value);

  assert.ok(
    optimized.nodesExpanded <= standard.nodesExpanded
  );

  console.log("PASS: Alpha-beta correctness");

  console.log(
    "Standard nodes:", standard.nodesExpanded
  );

  console.log(
    "Pruned nodes:", optimized.nodesExpanded
  );

  console.log(
    "Cutoffs:", optimized.cutoffs
  );
}

// Test 8: Reject invalid depth.
{
  const state = Engine.createState({
    board: [row(1, 9)]
  });

  assert.throws(() => {
    Minimax.chooseMove(state, { depth: 0 });
  });

  console.log("PASS: Invalid depth rejection");
}

console.log("\nAll 8 Minimax tests passed!");