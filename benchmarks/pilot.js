const { runMatch } = require("./runner");

const fs = require("node:fs");

const matchups = [

  ["greedy", "minimax"],

  ["greedy", "mcts"],

  ["greedy", "mctsReuse"],

  ["mcts", "mctsReuse"]

];

const results = [];

for (const [first, second] of matchups) {

  console.log(
    `\nRunning ${first} vs ${second}...`
  );

  const result = runMatch({

    humanAgent: first,
    aiAgent: second,

    seed: 42,
    rows: 2,

    iterations: 20,
    depth: 2,
    maxRolloutSteps: 30

  });

  results.push(result);

  console.log("Completed:", result.completed);
  console.log("Winner:", result.winner);
  console.log("First agent score:", result.humanScore);
  console.log("Second agent score:", result.aiScore);
  console.log("Total actions:", result.totalActions);

  console.log(
    "Runtime:",
    result.elapsedMs.toFixed(2),
    "ms"
  );

}

fs.mkdirSync("results/raw", {
  recursive: true
});

fs.writeFileSync(
  "results/raw/pilot.json",
  JSON.stringify(results, null, 2)
);

console.log(
  "\nPilot results saved to results/raw/pilot.json"
);