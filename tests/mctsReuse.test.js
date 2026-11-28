const assert = require("node:assert/strict");

const Engine = require("../engine/gameState");
const MCTS = require("../agents/mcts");
const Reuse = require("../agents/mctsReuse");

function row(...values) {
  return [
    ...values,
    ...Array(10 - values.length).fill(null)
  ];
}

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

// Test 1: First decision starts with a fresh tree.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5, 3)]
  });

  const agent = Reuse.createAgent({
    iterations: 50,
    random: seededRandom(42)
  });

  const result = agent.chooseMove(state);

  assert.equal(result.reusedTree, false);
  assert.equal(result.retainedNodes, 0);
  assert.equal(result.retainedVisits, 0);

  console.log("PASS: Fresh initial search");
}

// Test 2: Reuse an identical state.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5)]
  });

  const agent = Reuse.createAgent({
    iterations: 50,
    random: seededRandom(42)
  });

  agent.chooseMove(state);

  const second = agent.chooseMove(state);

  assert.equal(second.reusedTree, true);
  assert.equal(second.retainedVisits, 50);
  assert.equal(second.totalRootVisits, 100);

  console.log("PASS: Existing statistics retained");
}

// Test 3: New computation budget remains fixed.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5)]
  });

  const agent = Reuse.createAgent({
    iterations: 100,
    random: seededRandom(42)
  });

  agent.chooseMove(state);

  const second = agent.chooseMove(state);

  assert.equal(second.simulations, 100);
  assert.equal(second.totalRootVisits, 200);

  console.log("PASS: Fixed new-computation budget");
}

// Test 4: Find a matching child state.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5)]
  });

  const agent = Reuse.createAgent({
    iterations: 100,
    random: seededRandom(42)
  });

  const result = agent.chooseMove(state);

  const next = Engine.applyAction(
    state,
    result.action
  );

  const matched = Reuse.findMatchingNode(
    agent.getRoot(),
    next
  );

  assert.ok(matched !== null);
  assert.ok(matched.visits > 0);

  console.log("PASS: Matching subtree found");
}

// Test 5: Unknown state starts a fresh tree.
{
  const first = Engine.createState({
    board: [row(1, 9, 5, 5)]
  });

  const unrelated = Engine.createState({
    board: [row(2, 8, 4, 6)]
  });

  const agent = Reuse.createAgent({
    iterations: 50,
    random: seededRandom(42)
  });

  agent.chooseMove(first);

  const result = agent.chooseMove(unrelated);

  assert.equal(result.reusedTree, false);

  console.log("PASS: Unknown-state handling");
}

// Test 6: Reset clears previous search data.
{
  const state = Engine.createState({
    board: [row(1, 9)]
  });

  const agent = Reuse.createAgent({
    iterations: 50
  });

  agent.chooseMove(state);
  agent.reset();

  assert.equal(agent.getRoot(), null);

  console.log("PASS: Agent reset");
}

// Test 7: Original game state remains unchanged.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5)]
  });

  const original = JSON.stringify(state);

  const agent = Reuse.createAgent({
    iterations: 50
  });

  agent.chooseMove(state);
  agent.chooseMove(state);

  assert.equal(JSON.stringify(state), original);

  console.log("PASS: Original state preserved");
}

// Test 8: Fresh reuse agent matches standard MCTS.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5, 3)]
  });

  const standard = MCTS.chooseMove(state, {
    iterations: 100,
    random: seededRandom(42)
  });

  const agent = Reuse.createAgent({
    iterations: 100,
    random: seededRandom(42)
  });

  const reused = agent.chooseMove(state);

  assert.deepEqual(
    standard.action,
    reused.action
  );

  assert.equal(
    standard.estimatedReward,
    reused.estimatedReward
  );

  console.log("PASS: Fair baseline equivalence");
}

// Test 9: Reward perspectives remain independent.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5)]
  });

  const agent = Reuse.createAgent({
    iterations: 50
  });

  agent.chooseMove(state);

  const opponentState = Engine.createState({
    ...state,
    currentPlayer: "ai"
  });

  const result = agent.chooseMove(opponentState);

  assert.equal(result.reusedTree, false);
  assert.equal(result.retainedVisits, 0);

  console.log("PASS: Reward perspective safety");
}

// Test 10: Reuse after actual alternating moves.
{
  const state = Engine.createState({
    board: [row(1, 9, 5, 5, 2, 8, 3)],
    currentPlayer: "human"
  });

  const agent = Reuse.createAgent({
    iterations: 300,
    random: seededRandom(42)
  });

  const first = agent.chooseMove(state);

  const ownChild = first.root.children.find(
    child => JSON.stringify(child.action) ===
      JSON.stringify(first.action)
  );

  assert.ok(ownChild);

  const opponentChild = ownChild.children.find(
    child => !Engine.isTerminal(child.state) &&
      child.state.currentPlayer === "human"
  );

  assert.ok(
    opponentChild,
    "Expected an explored opponent response."
  );

  assert.equal(
    agent.observeState(ownChild.state),
    true
  );

  assert.equal(
    agent.observeState(opponentChild.state),
    true
  );

  const previousVisits =
    agent.getRoot().visits;

  const result = agent.chooseMove(
    opponentChild.state
  );

  assert.equal(result.reusedTree, true);

  assert.equal(
    result.retainedVisits,
    previousVisits
  );

  assert.equal(
    result.totalRootVisits,
    previousVisits + 300
  );

  console.log("PASS: Reuse across actual turns");
}

console.log("\nAll 10 MCTS Tree Reuse tests passed!");