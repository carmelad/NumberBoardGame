const MCTSAgent = (() => {

  const Engine =
    typeof module !== "undefined" && module.exports
      ? require("../engine/gameState")
      : GameEngine;

  // Represents one node in the search tree.
  class Node {

    constructor(state, parent = null, action = null) {

      this.state = state;
      this.parent = parent;
      this.action = action;

      this.children = [];
      this.visits = 0;
      this.totalReward = 0;

      this.untriedActions =
        Engine.getLegalActions(state);
    }
  }

  // Upper Confidence Bound applied to Trees.
  function selectChild(node, exploration, rootPlayer) {

    let bestChild = null;
    let bestValue = -Infinity;

    const maximizing =
      node.state.currentPlayer === rootPlayer;

    for (const child of node.children) {

      if (child.visits === 0) {
        return child;
      }

      const averageReward =
        child.totalReward / child.visits;

      const exploitation =
        maximizing
          ? averageReward
          : -averageReward;

      const explorationBonus =
        exploration * Math.sqrt(
          Math.log(Math.max(1, node.visits)) /
          child.visits
        );

      const value =
        exploitation + explorationBonus;

      if (value > bestValue) {
        bestValue = value;
        bestChild = child;
      }
    }

    return bestChild;
  }

  // Add a previously unexplored action.
  function expand(node, random) {

    const index = Math.floor(
      random() * node.untriedActions.length
    );

    const action =
      node.untriedActions.splice(index, 1)[0];

    const nextState =
      Engine.applyAction(node.state, action);

    const child =
      new Node(nextState, node, action);

    node.children.push(child);

    return child;
  }

  // Evaluate a terminal outcome.
  function calculateReward(state, rootPlayer) {

    const difference =
      rootPlayer === "human"
        ? state.score - state.aiScore
        : state.aiScore - state.score;

    if (difference > 0) return 1;
    if (difference < 0) return -1;

    return 0;
  }

  // Simulate a hypothetical game.
  function rollout(
    state,
    rootPlayer,
    random,
    maxSteps
  ) {

    let simulation =
      Engine.cloneState(state);

    let steps = 0;

    while (
      !Engine.isTerminal(simulation) &&
      steps < maxSteps
    ) {

      const actions =
        Engine.getLegalActions(simulation);

      if (actions.length === 0) break;

      const action = actions[
        Math.floor(random() * actions.length)
      ];

      simulation =
        Engine.applyAction(simulation, action);

      steps++;
    }

    const truncated =
      !Engine.isTerminal(simulation);

    return {
      reward: calculateReward(
        simulation,
        rootPlayer
      ),
      steps,
      truncated
    };
  }

  // Propagate the outcome toward the root.
  function backpropagate(node, reward) {

    while (node !== null) {

      node.visits++;
      node.totalReward += reward;

      node = node.parent;
    }
  }

  function chooseMove(state, options = {}) {

    const {
      iterations = 100,
      exploration = Math.SQRT2,
      random = Math.random,
      maxRolloutSteps = 100,
      existingRoot = null,
      rewardPlayer = state.currentPlayer
    } = options;

    if (
      !Number.isInteger(iterations) ||
      iterations < 1
    ) {
      throw new Error(
        "Iterations must be a positive integer."
      );
    }

    if (
      !Number.isFinite(exploration) ||
      exploration < 0
    ) {
      throw new Error(
        "Exploration must be nonnegative."
      );
    }

    if (
      !Number.isInteger(maxRolloutSteps) ||
      maxRolloutSteps < 1
    ) {
      throw new Error(
        "Rollout limit must be a positive integer."
      );
    }

    const start = performance.now();

const rootPlayer = rewardPlayer;

if (
  existingRoot !== null &&
  (
    existingRoot.rewardPlayer !== rootPlayer ||
    JSON.stringify(existingRoot.state) !==
      JSON.stringify(state)
  )
) {
  throw new Error("Incompatible search tree.");
}

const root = existingRoot ??
  new Node(Engine.cloneState(state));

root.parent = null;
root.rewardPlayer = rootPlayer;

const initialVisits = root.visits;

let nodesCreated =
  existingRoot === null ? 1 : 0;

    let rolloutSteps = 0;
    let truncatedRollouts = 0;

    if (Engine.isTerminal(state)) {

      return {
        action: null,
        simulations: 0,
        nodesCreated,
        rolloutSteps,
        truncatedRollouts,
        elapsedMs: performance.now() - start,
        root
      };
    }

    for (let i = 0; i < iterations; i++) {

      let node = root;

      // Stage 1: Selection.
      while (
        node.untriedActions.length === 0 &&
        node.children.length > 0 &&
        !Engine.isTerminal(node.state)
      ) {

        node = selectChild(
          node,
          exploration,
          rootPlayer
        );
      }

      // Stage 2: Expansion.
      if (
        node.untriedActions.length > 0 &&
        !Engine.isTerminal(node.state)
      ) {

        node = expand(node, random);
        nodesCreated++;
      }

      // Stage 3: Simulation.
      const result = rollout(
        node.state,
        rootPlayer,
        random,
        maxRolloutSteps
      );

      rolloutSteps += result.steps;

      if (result.truncated) {
        truncatedRollouts++;
      }

      // Stage 4: Backpropagation.
      backpropagate(node, result.reward);
    }

    // Choose the most frequently visited root action.
    const bestChild = root.children.reduce(
      (best, child) =>
        best === null || child.visits > best.visits
          ? child
          : best,
      null
    );

    return {
      action: bestChild?.action ?? null,
      simulations: iterations,
      retainedVisits: initialVisits,
      totalRootVisits: root.visits,
      nodesCreated,
      rolloutSteps,
      truncatedRollouts,

      estimatedReward: bestChild
        ? bestChild.totalReward / bestChild.visits
        : null,

      elapsedMs: performance.now() - start,
      root
    };
  }

  return {
    Node,
    selectChild,
    expand,
    rollout,
    backpropagate,
    calculateReward,
    chooseMove
  };

})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = MCTSAgent;
}