function createMCTSCore(Engine) {

  class Node {

    constructor(state, parent = null, action = null) {

      this.state = state;
      this.parent = parent;
      this.action = action;

      this.children = [];
      this.visits = 0;
      this.totalReward = 0;

      this.untriedActions = [
        ...Engine.getLegalActions(state)
      ];
    }
  }

  function stateKey(state) {
    return JSON.stringify(state);
  }

  function calculateReward(state, rootPlayer) {

    const difference = rootPlayer === "human"
      ? state.score - state.aiScore
      : state.aiScore - state.score;

    if (difference > 0) return 1;
    if (difference < 0) return -1;

    return 0;
  }

  function selectChild(node, exploration, rootPlayer) {

    let bestChild = null;
    let bestValue = -Infinity;

    const maximizing =
      node.state.currentPlayer === rootPlayer;

    for (const child of node.children) {

      if (child.visits === 0) return child;

      const averageReward =
        child.totalReward / child.visits;

      const exploitation = maximizing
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

  function expand(node, random) {

    const index = Math.floor(
      random() * node.untriedActions.length
    );

    const action =
      node.untriedActions.splice(index, 1)[0];

    const nextState =
      Engine.applyAction(node.state, action);

    const child = new Node(
      nextState,
      node,
      action
    );

    node.children.push(child);

    return child;
  }

  function rollout(
    state,
    rootPlayer,
    random,
    maxSteps
  ) {

    let simulation = Engine.cloneState(state);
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

      simulation = Engine.applyAction(
        simulation,
        action
      );

      steps++;
    }

    return {

      reward: calculateReward(
        simulation,
        rootPlayer
      ),

      steps,

      truncated:
        !Engine.isTerminal(simulation)
    };
  }

  function backpropagate(node, reward) {

    while (node !== null) {

      node.visits++;
      node.totalReward += reward;

      node = node.parent;
    }
  }

  function countNodes(root) {

    if (root === null) return 0;

    let count = 0;
    const stack = [root];

    while (stack.length > 0) {

      const node = stack.pop();

      count++;

      stack.push(...node.children);
    }

    return count;
  }

  function findMatchingNode(root, state) {

    if (root === null) return null;

    const target = stateKey(state);
    const queue = [root];

    for (let i = 0; i < queue.length; i++) {

      const node = queue[i];

      if (stateKey(node.state) === target) {
        return node;
      }

      queue.push(...node.children);
    }

    return null;
  }

  function createAgent(options = {}) {

    const {
      iterations = 100,
      exploration = Math.SQRT2,
      maxRolloutSteps = 100,
      random = Math.random,
      reuse = false
    } = options;

    if (
      !Number.isInteger(iterations) ||
      iterations < 1
    ) {
      throw new Error("Invalid simulation budget.");
    }

    if (
      !Number.isFinite(exploration) ||
      exploration < 0
    ) {
      throw new Error("Invalid exploration constant.");
    }

    if (
      !Number.isInteger(maxRolloutSteps) ||
      maxRolloutSteps < 1
    ) {
      throw new Error("Invalid rollout limit.");
    }

    let root = null;
    let rewardPlayer = null;

    function reset() {

      root = null;
      rewardPlayer = null;
    }

    function observeState(state) {

      if (!reuse || root === null) {
        return false;
      }

      root = findMatchingNode(root, state);

      if (root !== null) {
        root.parent = null;
      }

      return root !== null;
    }

    function chooseMove(state) {

      const start = performance.now();

      if (Engine.isTerminal(state)) {

        reset();

        return {
          action: null,
          simulations: 0,
          retainedNodes: 0,
          retainedVisits: 0,
          reusedTree: false,
          elapsedMs: performance.now() - start
        };
      }

      if (rewardPlayer !== state.currentPlayer) {
        reset();
      }

      rewardPlayer = state.currentPlayer;

      const matched = reuse
        ? findMatchingNode(root, state)
        : null;

      const retainedNodes = countNodes(matched);

      const retainedVisits =
        matched?.visits ?? 0;

      root = matched ??
        new Node(Engine.cloneState(state));

      root.parent = null;

      let nodesCreated =
        matched === null ? 1 : 0;

      let rolloutSteps = 0;
      let truncatedRollouts = 0;

      for (let i = 0; i < iterations; i++) {

        let node = root;

        // Selection
        while (
          node.untriedActions.length === 0 &&
          node.children.length > 0 &&
          !Engine.isTerminal(node.state)
        ) {

          node = selectChild(
            node,
            exploration,
            rewardPlayer
          );
        }

        // Expansion
        if (
          node.untriedActions.length > 0 &&
          !Engine.isTerminal(node.state)
        ) {

          node = expand(node, random);
          nodesCreated++;
        }

        // Simulation
        const result = rollout(
          node.state,
          rewardPlayer,
          random,
          maxRolloutSteps
        );

        rolloutSteps += result.steps;

        if (result.truncated) {
          truncatedRollouts++;
        }

        // Backpropagation
        backpropagate(node, result.reward);
      }

      const bestChild = root.children.reduce(

        (best, child) =>

          best === null ||
          child.visits > best.visits

            ? child
            : best,

        null
      );

      const totalTreeNodes = countNodes(root);

      return {

        action: bestChild?.action ?? null,

        simulations: iterations,

        nodesCreated,

        rolloutSteps,

        truncatedRollouts,

        retainedNodes,

        retainedVisits,

        totalRootVisits: root.visits,

        totalTreeNodes,

        reusedTree: matched !== null,

        estimatedReward: bestChild
          ? bestChild.totalReward /
            bestChild.visits
          : null,

        elapsedMs:
          performance.now() - start,

        root
      };
    }

    function getRoot() {
      return root;
    }

    return {
      chooseMove,
      observeState,
      getRoot,
      reset
    };
  }

  return {
    createAgent,
    calculateReward,
    countNodes,
    findMatchingNode
  };
}

module.exports = createMCTSCore;