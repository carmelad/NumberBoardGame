const assert = require("node:assert/strict");

const createMCTSCore =
  require("../agents/mctsCore");

const NumberEngine =
  require("../engine/gameState");

const ConnectFour =
  require("../engine/connectFour");

const OriginalMCTS =
  require("../agents/mcts");

const OriginalReuse =
  require("../agents/mctsReuse");

const seededRandom =
  require("../engine/random");

const { createBenchmarkState } =
  require("../benchmarks/boards");

const Core = createMCTSCore(ConnectFour);

function playMoves(columns) {

  let state = ConnectFour.createState();

  for (const col of columns) {

    state = ConnectFour.applyAction(
      state,
      { type: "drop", col }
    );
  }

  return state;
}

// Test 1: Standard MCTS selects a legal column.
{
  const state = ConnectFour.createState();

  const agent = Core.createAgent({
    iterations: 100,
    random: seededRandom(42)
  });

  const result = agent.chooseMove(state);

  assert.ok(
    ConnectFour.getLegalActions(state)
      .some(action =>
        action.col === result.action.col
      )
  );

  console.log("PASS: Legal Connect Four action");
}

// Test 2: Simulation budget.
{
  const agent = Core.createAgent({
    iterations: 100,
    random: seededRandom(42)
  });

  const result = agent.chooseMove(
    ConnectFour.createState()
  );

  assert.equal(result.simulations, 100);
  assert.equal(result.totalRootVisits, 100);

  console.log("PASS: Exact simulation budget");
}

// Test 3: State immutability.
{
  const state = ConnectFour.createState();

  const original = JSON.stringify(state);

  Core.createAgent({
    iterations: 100
  }).chooseMove(state);

  assert.equal(JSON.stringify(state), original);

  console.log("PASS: Original state preserved");
}

// Test 4: Terminal state.
{
  const state = playMoves([
    0, 6, 1, 6, 2, 5, 3
  ]);

  const result = Core.createAgent()
    .chooseMove(state);

  assert.equal(result.action, null);
  assert.equal(result.simulations, 0);

  console.log("PASS: Terminal-state handling");
}

// Test 5: Immediate winning move.
{
  const state = playMoves([
    0, 6, 1, 6, 2, 5
  ]);

  const result = Core.createAgent({

    iterations: 1000,
    random: seededRandom(42)

  }).chooseMove(state);

  assert.equal(result.action.col, 3);

  console.log("PASS: Immediate winning move");
}

// Test 6: Standard MCTS starts fresh.
{
  const agent = Core.createAgent({
    iterations: 100,
    reuse: false
  });

  const state = ConnectFour.createState();

  agent.chooseMove(state);

  const result = agent.chooseMove(state);

  assert.equal(result.retainedVisits, 0);
  assert.equal(result.totalRootVisits, 100);

  console.log("PASS: Standard fresh-tree behavior");
}

// Test 7: Persistent search retains visits.
{
  const agent = Core.createAgent({
    iterations: 100,
    reuse: true
  });

  const state = ConnectFour.createState();

  agent.chooseMove(state);

  const result = agent.chooseMove(state);

  assert.equal(result.retainedVisits, 100);
  assert.equal(result.totalRootVisits, 200);
  assert.equal(result.simulations, 100);

  console.log("PASS: Persistent search statistics");
}

// Test 8: Reuse after alternating moves.
{
  const agent = Core.createAgent({

    iterations: 500,
    reuse: true,
    random: seededRandom(42)

  });

  const state = ConnectFour.createState();

  const first = agent.chooseMove(state);

  const ownChild = first.root.children.find(
    child => child.action.col === first.action.col
  );

  assert.ok(ownChild);

  const opponentChild = ownChild.children.find(
    child => !ConnectFour.isTerminal(child.state)
  );

  assert.ok(opponentChild);

  assert.equal(
    agent.observeState(ownChild.state),
    true
  );

  assert.equal(
    agent.observeState(opponentChild.state),
    true
  );

  const retained = agent.getRoot().visits;

  const result = agent.chooseMove(
    opponentChild.state
  );

  assert.equal(result.reusedTree, true);

  assert.equal(
    result.retainedVisits,
    retained
  );

  assert.equal(
    result.totalRootVisits,
    retained + 500
  );

  console.log("PASS: Reuse across actual turns");
}

// Test 9: Agent reset.
{
  const agent = Core.createAgent({
    reuse: true
  });

  agent.chooseMove(
    ConnectFour.createState()
  );

  agent.reset();

  assert.equal(agent.getRoot(), null);

  console.log("PASS: Independent game reset");
}

// Test 10: Fresh search equivalence.
{
  const state = ConnectFour.createState();

  const standard = Core.createAgent({

    iterations: 100,
    random: seededRandom(42),
    reuse: false

  }).chooseMove(state);

  const reuse = Core.createAgent({

    iterations: 100,
    random: seededRandom(42),
    reuse: true

  }).chooseMove(state);

  assert.deepEqual(
    standard.action,
    reuse.action
  );

  assert.equal(
    standard.estimatedReward,
    reuse.estimatedReward
  );

  console.log("PASS: Fair baseline equivalence");
}

// Test 11: Compatibility with original number game.
{
  const state = createBenchmarkState(42, 2);

  const NumberCore =
    createMCTSCore(NumberEngine);

  const result = NumberCore.createAgent({

    iterations: 100,
    random: seededRandom(42)

  }).chooseMove(state);

  assert.ok(
    NumberEngine.getLegalActions(state)
      .some(action =>
        JSON.stringify(action) ===
        JSON.stringify(result.action)
      )
  );

  console.log("PASS: Number game compatibility");
}

// Test 12: Equivalence with original MCTS.
{
  const NumberCore =
    createMCTSCore(NumberEngine);

  for (const seed of [42, 43, 44]) {

    const state =
      createBenchmarkState(seed, 2);

    const original = OriginalMCTS.chooseMove(
      state,
      {
        iterations: 100,
        random: seededRandom(seed),
        maxRolloutSteps: 100
      }
    );

    const generalized = NumberCore.createAgent({

      iterations: 100,
      random: seededRandom(seed),
      maxRolloutSteps: 100

    }).chooseMove(state);

    assert.deepEqual(
      original.action,
      generalized.action
    );

    assert.equal(
      original.estimatedReward,
      generalized.estimatedReward
    );

    assert.equal(
      original.rolloutSteps,
      generalized.rolloutSteps
    );
  }

  console.log("PASS: Original MCTS equivalence");
}

// Test 13: Original tree reuse equivalence.
{
  const NumberCore =
    createMCTSCore(NumberEngine);

  const original = OriginalReuse.createAgent({
    iterations: 100,
    random: seededRandom(42)
  });

  const generalized = NumberCore.createAgent({
    iterations: 100,
    random: seededRandom(42),
    reuse: true
  });

  let state = createBenchmarkState(42, 2);

  for (
    let turn = 0;
    turn < 10 && !NumberEngine.isTerminal(state);
    turn++
  ) {

    let action;

    if (state.currentPlayer === "human") {

      const a = original.chooseMove(state);
      const b = generalized.chooseMove(state);

      assert.deepEqual(a.action, b.action);

      assert.equal(
        a.retainedVisits,
        b.retainedVisits
      );

      assert.equal(
        a.estimatedReward,
        b.estimatedReward
      );

      action = a.action;

    } else {

      action =
        NumberEngine.getLegalActions(state)[0];
    }

    state = NumberEngine.applyAction(
      state,
      action
    );

    original.observeState(state);
    generalized.observeState(state);
  }

  console.log("PASS: Original tree reuse equivalence");
}

console.log("\nAll 13 generalized MCTS tests passed!");