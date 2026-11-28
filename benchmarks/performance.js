const fs = require("node:fs");
const Engine = require("../engine/gameState");
const Greedy = require("../agents/greedy");
const Minimax = require("../agents/minimax");
const MCTS = require("../agents/mcts");
const seededRandom = require("../engine/random");

const { createBenchmarkState } = require("./boards");

const results = [];

function measure(label, rows, seed, operation) {

  const state = createBenchmarkState(seed, rows);

  const start = performance.now();

  const result = operation(state);

  const elapsedMs = performance.now() - start;

  const record = {
    operation: label,
    rows,
    initialNumbers: rows * 10,
    seed,
    elapsedMs,
    nodesExpanded: result?.nodesExpanded ?? null,
    simulations: result?.simulations ?? null,
    truncatedRollouts: result?.truncatedRollouts ?? null
  };

  results.push(record);

  console.log(
    `${label} | ${rows} rows | ` +
    `Seed ${seed} | ${elapsedMs.toFixed(2)} ms`
  );

  return record;
}

for (const rows of [2, 4, 8, 10]) {

  console.log(`\n--- Testing ${rows}-row board ---`);

  for (const seed of [42, 43, 44]) {

    measure("Legal move generation", rows, seed,
      state => Engine.getLegalMoves(state)
    );

    measure("Greedy", rows, seed,
      state => Greedy.chooseMove(
        state,
        seededRandom(seed)
      )
    );

    measure("Minimax depth 2", rows, seed,
      state => Minimax.chooseMove(state, {
        depth: 2
      })
    );

    measure("MCTS 20 simulations", rows, seed,
      state => MCTS.chooseMove(state, {
        iterations: 20,
        maxRolloutSteps: 30,
        random: seededRandom(seed)
      })
    );
  }
}

fs.mkdirSync("results/raw", {
  recursive: true
});

fs.writeFileSync(
  "results/raw/performance.json",
  JSON.stringify(results, null, 2)
);

console.log(
  "\nPerformance results saved successfully."
);