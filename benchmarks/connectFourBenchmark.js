const fs = require("node:fs");
const os = require("node:os");

const { execSync } =
  require("node:child_process");

const Engine =
  require("../engine/connectFour");

const createMCTSCore =
  require("../agents/mctsCore");

const seededRandom =
  require("../engine/random");

const Core = createMCTSCore(Engine);

const args = process.argv.slice(2);

function getArg(name, fallback) {

  const index = args.indexOf(`--${name}`);

  return index === -1
    ? fallback
    : args[index + 1];
}

const config = {

  name: getArg("name", "connect-four-pilot"),

  trials: Number(getArg("trials", 5)),

  iterations: Number(
    getArg("iterations", 100)
  ),

  seed: Number(getArg("seed", 3000)),

  exploration: Math.SQRT2,

  maxRolloutSteps: 100

};

for (const key of ["trials", "iterations"]) {

  if (
    !Number.isInteger(config[key]) ||
    config[key] < 1
  ) {
    throw new Error(`Invalid setting: ${key}`);
  }
}

if (
  !Number.isInteger(config.seed) ||
  config.seed < 0
) {
  throw new Error("Invalid seed.");
}

if (!/^[a-zA-Z0-9_-]+$/.test(config.name)) {
  throw new Error("Invalid experiment name.");
}

fs.mkdirSync("results/raw", {
  recursive: true
});

const output =
  `results/raw/${config.name}.jsonl`;

const summaryFile =
  `results/raw/${config.name}-summary.json`;

const metadataFile =
  `results/raw/${config.name}-metadata.json`;

if (
  fs.existsSync(output) ||
  fs.existsSync(summaryFile) ||
  fs.existsSync(metadataFile)
) {
  throw new Error("Experiment already exists.");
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

  game: "Connect Four",

  plannedGames: config.trials * 2,

  nodeVersion: process.version,

  cpu: os.cpus()[0]?.model,

  platform: os.platform(),

  architecture: os.arch(),

  gitCommit,

  startedAt: new Date().toISOString()

};

fs.writeFileSync(
  metadataFile,
  JSON.stringify(metadata, null, 2)
);

function runMatch(seed, reversed) {

  let state = Engine.createState();

  const humanReuse = reversed;
  const aiReuse = !reversed;

  const agents = {

    human: Core.createAgent({

      iterations: config.iterations,

      exploration: config.exploration,

      maxRolloutSteps: config.maxRolloutSteps,

      random: seededRandom(seed + 1),

      reuse: humanReuse

    }),

    ai: Core.createAgent({

      iterations: config.iterations,

      exploration: config.exploration,

      maxRolloutSteps: config.maxRolloutSteps,

      random: seededRandom(seed + 2),

      reuse: aiReuse

    })
  };

  const decisions = [];

  const start = performance.now();

  while (!Engine.isTerminal(state)) {

    const player = state.currentPlayer;

    const agentName = player === "human"

      ? humanReuse ? "mctsReuse" : "mcts"

      : aiReuse ? "mctsReuse" : "mcts";

    const result = agents[player].chooseMove(state);

    if (!result.action) {
      throw new Error(
        "No action returned in nonterminal state."
      );
    }

    state = Engine.applyAction(
      state,
      result.action
    );

    const observationStart = performance.now();

    agents.human.observeState(state);
    agents.ai.observeState(state);

    const observationMs =
      performance.now() - observationStart;

    decisions.push({

      turn: decisions.length,

      player,

      agent: agentName,

      column: result.action.col,

      elapsedMs: result.elapsedMs,

      observationMs,

      simulations: result.simulations,

      nodesCreated: result.nodesCreated,

      rolloutSteps: result.rolloutSteps,

      truncatedRollouts: result.truncatedRollouts,

      retainedNodes: result.retainedNodes,

      retainedVisits: result.retainedVisits,

      totalRootVisits: result.totalRootVisits,

      totalTreeNodes: result.totalTreeNodes,

      reusedTree: result.reusedTree

    });

    if (decisions.length > 42) {

      throw new Error(
        "Connect Four exceeded maximum game length."
      );
    }
  }

  const winner = Engine.getWinner(state);

  const winningAgent = winner === "draw"

    ? "draw"

    : winner === "human"

      ? humanReuse ? "mctsReuse" : "mcts"

      : aiReuse ? "mctsReuse" : "mcts";

  return {

    experiment: config.name,

    game: "Connect Four",

    seed,

    reversed,

    iterations: config.iterations,

    humanAgent: humanReuse
      ? "mctsReuse"
      : "mcts",

    aiAgent: aiReuse
      ? "mctsReuse"
      : "mcts",

    completed: true,

    winner,

    winningAgent,

    totalActions: decisions.length,

    elapsedMs: performance.now() - start,

    finalBoard: state.board,

    decisions

  };
}

const summary = {

  mcts: {
    wins: 0,
    losses: 0,
    draws: 0
  },

  mctsReuse: {
    wins: 0,
    losses: 0,
    draws: 0
  },

  completed: 0

};

const experimentStart = performance.now();

console.log("\nCONNECT FOUR EXPERIMENT");
console.log(metadata);

for (let trial = 0; trial < config.trials; trial++) {

  const seed = config.seed + trial;

  for (const reversed of [false, true]) {

    const result = runMatch(seed, reversed);

    fs.appendFileSync(
      output,
      JSON.stringify(result) + "\n"
    );

    summary.completed++;

    if (result.winningAgent === "draw") {

      summary.mcts.draws++;
      summary.mctsReuse.draws++;

    } else if (
      result.winningAgent === "mcts"
    ) {

      summary.mcts.wins++;
      summary.mctsReuse.losses++;

    } else {

      summary.mctsReuse.wins++;
      summary.mcts.losses++;

    }
  }

  console.log(

    `Pair ${trial + 1}/${config.trials} | ` +

    `Completed: ${summary.completed} | ` +

    `Elapsed: ${(
      (performance.now() - experimentStart) /
      1000
    ).toFixed(2)}s`

  );
}

const finalSummary = {

  ...metadata,

  ...summary,

  elapsedSeconds:
    (performance.now() - experimentStart) /
    1000

};

fs.writeFileSync(
  summaryFile,
  JSON.stringify(finalSummary, null, 2)
);

console.log("\nFINAL SUMMARY");
console.log(finalSummary);

console.log("\nResults saved:", output);