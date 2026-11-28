const assert = require("node:assert/strict");

const Engine = require("../engine/gameState");
const MCTS = require("../agents/mcts");

function row(...values) {
  return [
    ...values,
    ...Array(10 - values.length).fill(null)
  ];
}

// Reproducible pseudorandom generator.
function seededRandom(seed) {

  let state = seed >>> 0;

  return () => {

    state = (
      Math.imul(1664525, state) +
      1013904223
    ) >>> 0;

    return state / 4294967296;
  };
}

// Test 1: Legal move selection.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5, 3)]
  });

  const result = MCTS.chooseMove(state, {
    iterations: 50,
    random: seededRandom(42)
  });

  const legal = Engine.getLegalActions(state);

  assert.ok(
    legal.some(action =>
      JSON.stringify(action) ===
      JSON.stringify(result.action)
    )
  );

  console.log("PASS: Legal move selection");
}

// Test 2: Original state remains unchanged.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5)]
  });

  const original = JSON.stringify(state);

  MCTS.chooseMove(state, {
    iterations: 50,
    random: seededRandom(42)
  });

  assert.equal(JSON.stringify(state), original);

  console.log("PASS: Original state preserved");
}

// Test 3: Terminal-state handling.
{
  const state = Engine.createState({
    board: [row(1, 2, 3)],
    additionsLeft: 0
  });

  const result = MCTS.chooseMove(state);

  assert.equal(result.action, null);
  assert.equal(result.simulations, 0);

  console.log("PASS: Terminal-state handling");
}

// Test 4: Forced addition.
{
  const state = Engine.createState({
    board: [row(1, 2, 3)]
  });

  const result = MCTS.chooseMove(state, {
    iterations: 20,
    random: seededRandom(42)
  });

  assert.equal(result.action.type, "add");

  console.log("PASS: Forced addition");
}

// Test 5: Simulation budget.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5)]
  });

  const result = MCTS.chooseMove(state, {
    iterations: 100,
    random: seededRandom(42)
  });

  assert.equal(result.simulations, 100);
  assert.equal(result.root.visits, 100);

  console.log("PASS: Simulation budget");
}

// Test 6: Reproducible results.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5, 3)]
  });

  const first = MCTS.chooseMove(state, {
    iterations: 100,
    random: seededRandom(42)
  });

  const second = MCTS.chooseMove(state, {
    iterations: 100,
    random: seededRandom(42)
  });

  assert.deepEqual(first.action, second.action);

  assert.equal(
    first.nodesCreated,
    second.nodesCreated
  );

  assert.equal(
    first.estimatedReward,
    second.estimatedReward
  );

  console.log("PASS: Reproducible results");
}

// Test 7: Backpropagation.
{
  const state = Engine.createState({
    board: [row(1, 9)]
  });

  const root = new MCTS.Node(state);

  const child = new MCTS.Node(
    state,
    root
  );

  MCTS.backpropagate(child, 1);

  assert.equal(child.visits, 1);
  assert.equal(child.totalReward, 1);

  assert.equal(root.visits, 1);
  assert.equal(root.totalReward, 1);

  console.log("PASS: Backpropagation");
}

// Test 8: Immediate winning move.
{
  const state = Engine.createState({
    board: [row(1, 9)],
    currentPlayer: "ai"
  });

  const result = MCTS.chooseMove(state, {
    iterations: 20,
    random: seededRandom(42)
  });

  const next = Engine.applyAction(
    state,
    result.action
  );

  assert.equal(next.aiScore, 162);
  assert.equal(next.levelCleared, true);
  assert.equal(result.estimatedReward, 1);

  console.log("PASS: Immediate winning move");
}

// Test 9: Invalid iteration budget.
{
  const state = Engine.createState({
    board: [row(1, 9)]
  });

  assert.throws(() => {
    MCTS.chooseMove(state, {
      iterations: 0
    });
  });

  console.log("PASS: Invalid budget rejection");
}

// Test 10: Reward perspective.
{
  const state = Engine.createState({
    board: [row(1, 2, 3)],
    additionsLeft: 0,
    score: 30,
    aiScore: 50
  });

  assert.equal(
    MCTS.calculateReward(state, "ai"),
    1
  );

  assert.equal(
    MCTS.calculateReward(state, "human"),
    -1
  );

  console.log("PASS: Reward perspective");
}

console.log("\nAll 10 MCTS tests passed!");