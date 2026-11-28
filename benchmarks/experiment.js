const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execSync } = require("node:child_process");

const { runMatch } = require("./runner");
const { generateBoard } = require("./boards");

const args = process.argv.slice(2);

function getArg(name, fallback) {
  const index = args.indexOf(`--${name}`);

  return index === -1
    ? fallback
    : args[index + 1];
}

const config = {
  experiment: getArg("name", "paired-pilot"),
  trials: Number(getArg("trials", 5)),
  rows: Number(getArg("rows", 2)),
  iterations: Number(getArg("iterations", 100)),
  depth: Number(getArg("depth", 2)),
  maxRolloutSteps: Number(getArg("rollout", 100)),
  startSeed: Number(getArg("seed", 1000)),
  maxActions: 2000
};

const agentA = getArg("a", "mcts");
const agentB = getArg("b", "mctsReuse");

const validAgents = [
  "greedy",
  "minimax",
  "mcts",
  "mctsReuse"
];

if (
  !validAgents.includes(agentA) ||
  !validAgents.includes(agentB)
) {
  throw new Error("Invalid agent name.");
}

for (const key of [
  "trials",
  "rows",
  "iterations",
  "depth",
  "maxRolloutSteps"
]) {
  if (
    !Number.isInteger(config[key]) ||
    config[key] < 1
  ) {
    throw new Error(`Invalid setting: ${key}`);
  }
}

if (
  !Number.isInteger(config.startSeed) ||
  config.startSeed < 0
) {
  throw new Error("Invalid seed.");
}

if (!/^[a-zA-Z0-9_-]+$/.test(config.experiment)) {
  throw new Error("Invalid experiment name.");
}

const directory = path.join("results", "raw");

fs.mkdirSync(directory, {
  recursive: true
});

const outputFile = path.join(
  directory,
  `${config.experiment}.jsonl`
);

const metadataFile = path.join(
  directory,
  `${config.experiment}-metadata.json`
);

if (
  fs.existsSync(outputFile) ||
  fs.existsSync(metadataFile)
) {
  throw new Error(
    "Experiment already exists. Use a new name."
  );
}

let gitCommit = "unknown";

try {
  gitCommit = execSync(
    "git rev-parse HEAD",
    { encoding: "utf8" }
  ).trim();
} catch {}

const metadata = {
  ...config,
  agentA,
  agentB,
  plannedGames: config.trials * 2,
  nodeVersion: process.version,
  platform: os.platform(),
  architecture: os.arch(),
  cpu: os.cpus()[0]?.model,
  gitCommit,
  startedAt: new Date().toISOString(),
  stoppingCondition: "single-level"
};

fs.writeFileSync(
  metadataFile,
  JSON.stringify(metadata, null, 2)
);

const summary = {
  agentA: {
    wins: 0,
    losses: 0,
    draws: 0
  },
  agentB: {
    wins: 0,
    losses: 0,
    draws: 0
  },
  completed: 0,
  incomplete: 0
};

const started = performance.now();

function runGame(seed, reversed) {

  const result = runMatch({
    humanAgent: reversed ? agentB : agentA,
    aiAgent: reversed ? agentA : agentB,
    seed,
    rows: config.rows,
    firstPlayer: "human",
    iterations: config.iterations,
    depth: config.depth,
    maxRolloutSteps: config.maxRolloutSteps,
    maxActions: config.maxActions
  });

  const record = {
    experiment: config.experiment,
    pairSeed: seed,
    reversed,
    initialBoard: generateBoard(
      seed,
      config.rows
    ),
    ...result
  };

  fs.appendFileSync(
    outputFile,
    JSON.stringify(record) + "\n"
  );

  if (!result.completed) {
    summary.incomplete++;
    return;
  }

  summary.completed++;

  if (result.winner === "draw") {
    summary.agentA.draws++;
    summary.agentB.draws++;
    return;
  }

  const aWon = reversed
    ? result.winner === "ai"
    : result.winner === "human";

  if (aWon) {
    summary.agentA.wins++;
    summary.agentB.losses++;
  } else {
    summary.agentB.wins++;
    summary.agentA.losses++;
  }
}

console.log("\nEXPERIMENT CONFIGURATION");
console.log(metadata);

for (let trial = 0; trial < config.trials; trial++) {

  const seed = config.startSeed + trial;

  // Agent A plays first.
  runGame(seed, false);

  // Agent B plays first on the same board.
  runGame(seed, true);

  const elapsedSeconds =
    (performance.now() - started) / 1000;

  console.log(
    `Pair ${trial + 1}/${config.trials} | ` +
    `Completed: ${summary.completed} | ` +
    `Elapsed: ${elapsedSeconds.toFixed(2)}s`
  );
}

const finalSummary = {
  ...metadata,
  ...summary,
  elapsedSeconds:
    (performance.now() - started) / 1000
};

fs.writeFileSync(
  path.join(
    directory,
    `${config.experiment}-summary.json`
  ),
  JSON.stringify(finalSummary, null, 2)
);

console.log("\nFINAL SUMMARY");
console.log(finalSummary);
console.log("\nResults saved:", outputFile);
