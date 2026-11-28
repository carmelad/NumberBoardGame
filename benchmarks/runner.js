const Engine = require("../engine/gameState");
const Greedy = require("../agents/greedy");
const Minimax = require("../agents/minimax");
const MCTS = require("../agents/mcts");
const Reuse = require("../agents/mctsReuse");

const seededRandom = require("../engine/random");

const {
  createBenchmarkState
} = require("./boards");

function createAgent(name, seed, config) {

  const random = seededRandom(seed);

  const options = {
    iterations: config.iterations,
    maxRolloutSteps: config.maxRolloutSteps,
    random
  };

  switch (name) {

    case "greedy":
      return {
        chooseMove(state) {
          return {
            action: Greedy.chooseMove(state, random)
          };
        }
      };

    case "minimax":
      return {
        chooseMove(state) {
          return Minimax.chooseMove(state, {
            depth: config.depth
          });
        }
      };

    case "mcts":
      return {
        chooseMove(state) {
          return MCTS.chooseMove(state, options);
        }
      };

    case "mctsReuse":
      return Reuse.createAgent(options);

    default:
      throw new Error(`Unknown agent: ${name}`);
  }
}

function runMatch(config = {}) {

  config = {
    humanAgent: "greedy",
    aiAgent: "minimax",
    seed: 42,
    rows: 2,
    firstPlayer: "human",
    iterations: 20,
    depth: 2,
    maxRolloutSteps: 30,
    maxActions: 2000,
    ...config
  };

  let state = createBenchmarkState(
    config.seed,
    config.rows,
    config.firstPlayer
  );

  const agents = {

    human: createAgent(
      config.humanAgent,
      config.seed + 1,
      config
    ),

    ai: createAgent(
      config.aiAgent,
      config.seed + 2,
      config
    )
  };

  const decisions = [];
  let turn = 0;

  const matchStart = performance.now();

  while (
    !Engine.isTerminal(state) &&
    turn < config.maxActions
  ) {

    const player = state.currentPlayer;
    const agent = agents[player];

    const start = performance.now();

    const result = agent.chooseMove(state);

    const elapsedMs = performance.now() - start;

    if (!result.action) {
      throw new Error(
        "Agent returned no action in a nonterminal state."
      );
    }

    const next = Engine.applyAction(
      state,
      result.action
    );

    decisions.push({

      turn,
      player,
      agent: player === "human"
        ? config.humanAgent
        : config.aiAgent,

      action: result.action.type,
      elapsedMs,

      nodesExpanded: result.nodesExpanded ?? 0,
      nodesCreated: result.nodesCreated ?? 0,
      simulations: result.simulations ?? 0,

      rolloutSteps: result.rolloutSteps ?? 0,
      truncatedRollouts: result.truncatedRollouts ?? 0,

      retainedNodes: result.retainedNodes ?? 0,
      retainedVisits: result.retainedVisits ?? 0,

      totalRootVisits: result.totalRootVisits ??
        result.root?.visits ?? 0,

      totalTreeNodes: result.totalTreeNodes ?? 0,

      reusedTree: result.reusedTree ?? false,

      humanScore: next.score,
      aiScore: next.aiScore

    });

    state = next;

    // Notify persistent agents after every action.
    for (const agent of Object.values(agents)) {

      if (typeof agent.observeState === "function") {
        agent.observeState(state);
      }
    }

    turn++;
  }

  const completed = Engine.isTerminal(state);

  return {

    config,

    completed,

    winner: completed
      ? Engine.getWinner(state)
      : null,

    humanScore: state.score,
    aiScore: state.aiScore,

    scoreDifference:
      state.score - state.aiScore,

    totalActions: turn,

    levelCleared: state.levelCleared,

    elapsedMs: performance.now() - matchStart,

    decisions
  };
}

module.exports = {
  runMatch
};
