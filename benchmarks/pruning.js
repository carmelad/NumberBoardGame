const fs = require("node:fs");
const assert = require("node:assert/strict");

const Minimax = require("../agents/minimax");

const {
  createBenchmarkState
} = require("./boards");

const results = [];

const seeds = Array.from(
  { length: 30 },
  (_, i) => 4000 + i
);

for (const depth of [1, 2, 3]) {

  for (const seed of seeds) {

    const state = createBenchmarkState(seed, 4);

    let standard;
    let pruned;

    // Alternate execution order to reduce timing bias.
    if (seed % 2 === 0) {

      standard = Minimax.chooseMove(state, {
        depth,
        pruning: false
      });

      pruned = Minimax.chooseMove(state, {
        depth,
        pruning: true
      });

    } else {

      pruned = Minimax.chooseMove(state, {
        depth,
        pruning: true
      });

      standard = Minimax.chooseMove(state, {
        depth,
        pruning: false
      });
    }

    assert.equal(
      standard.value,
      pruned.value,
      `Evaluation mismatch at seed ${seed}`
    );

    const reduction = 1 -
      pruned.nodesExpanded /
      standard.nodesExpanded;

    results.push({

      seed,
      depth,

      rows: 4,

      standardNodes: standard.nodesExpanded,

      prunedNodes: pruned.nodesExpanded,

      standardLatencyMs: standard.elapsedMs,

      prunedLatencyMs: pruned.elapsedMs,

      cutoffs: pruned.cutoffs,

      nodeReduction: reduction,

      equalEvaluation: true

    });

    console.log(

      `Depth ${depth} | Seed ${seed} | ` +

      `Standard: ${standard.nodesExpanded} | ` +

      `Pruned: ${pruned.nodesExpanded} | ` +

      `Reduction: ${(reduction * 100).toFixed(2)}%`

    );
  }
}

fs.mkdirSync("results/raw", {
  recursive: true
});

fs.writeFileSync(
  "results/raw/minimax-pruning.json",
  JSON.stringify(results, null, 2)
);

console.log("\nPRUNING SUMMARY");

for (const depth of [1, 2, 3]) {

  const group = results.filter(
    row => row.depth === depth
  );

  const average = key =>
    group.reduce(
      (sum, row) => sum + row[key],
      0
    ) / group.length;

  console.log({

    depth,

    trials: group.length,

    averageStandardNodes:
      average("standardNodes"),

    averagePrunedNodes:
      average("prunedNodes"),

    averageReductionPercent:
      average("nodeReduction") * 100,

    averageStandardLatencyMs:
      average("standardLatencyMs"),

    averagePrunedLatencyMs:
      average("prunedLatencyMs"),

    averageCutoffs:
      average("cutoffs"),

    allEvaluationsEqual:
      group.every(row => row.equalEvaluation)

  });
}

console.log(
  "\nResults saved to results/raw/minimax-pruning.json"
);