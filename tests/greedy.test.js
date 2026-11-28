const assert = require("node:assert/strict");

const Engine = require("../engine/gameState");
const Greedy = require("../agents/greedy");

function row(...values) {
  return [
    ...values,
    ...Array(10 - values.length).fill(null)
  ];
}

// Test 1: Select the highest-scoring action.
{
  const state = Engine.createState({
    board: [
      row(1, 9),
      row(5, 5, 3)
    ]
  });

  const move = Greedy.chooseMove(state);

  const maximumPoints = Math.max(
    ...Engine.getLegalMoves(state).map(
      action => action.points
    )
  );

  assert.equal(move.points, maximumPoints);

  console.log("PASS: Highest-scoring action");
}

// Test 2: Do not modify the original state.
{
  const state = Engine.createState({
    board: [row(1, 9, 3)]
  });

  const original = JSON.stringify(state);

  Greedy.chooseMove(state);

  assert.equal(JSON.stringify(state), original);

  console.log("PASS: State remains unchanged");
}

// Test 3: Forced addition.
{
  const state = Engine.createState({
    board: [row(1, 2, 3)],
    additionsLeft: 3
  });

  const action = Greedy.chooseMove(state);

  assert.equal(action.type, "add");

  console.log("PASS: Forced addition");
}

// Test 4: Terminal state.
{
  const state = Engine.createState({
    board: [row(1, 2, 3)],
    additionsLeft: 0
  });

  assert.equal(Greedy.chooseMove(state), null);

  console.log("PASS: Terminal-state handling");
}

// Test 5: Controlled tie-breaking.
{
  const state = Engine.createState({
    board: [row(1, 9, 3, 5, 5)]
  });

  const first = Greedy.chooseMove(state, () => 0);

  const second = Greedy.chooseMove(
    state,
    () => 0.9999
  );

  assert.notDeepEqual(first, second);
  assert.equal(first.points, second.points);

  console.log("PASS: Controlled tie-breaking");
}

console.log("\nAll 5 Greedy AI tests passed!");