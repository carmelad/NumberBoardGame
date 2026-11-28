const MCTSReuseAgent = (() => {

  const MCTS =
    typeof module !== "undefined" && module.exports
      ? require("./mcts")
      : MCTSAgent;

  // Create a comparable representation of a state.
  function stateKey(state) {

    return JSON.stringify({
      board: state.board,
      score: state.score,
      aiScore: state.aiScore,
      additionsLeft: state.additionsLeft,
      currentPlayer: state.currentPlayer,
      level: state.level,
      gameOver: state.gameOver,
      levelCleared: state.levelCleared
    });
  }

  // Count the nodes retained in a subtree.
  function countNodes(node) {

    if (node === null) return 0;

    let count = 1;

    for (const child of node.children) {
      count += countNodes(child);
    }

    return count;
  }

  // Find a previously explored state.
  function findMatchingNode(root, state) {

    if (root === null) return null;

    const target = stateKey(state);
    const queue = [root];

    for (let i = 0; i < queue.length; i++) {

      const node = queue[i];

      if (stateKey(node.state) === target) {
        return node;
      }

      for (const child of node.children) {
        queue.push(child);
      }
    }

    return null;
  }

  // Each player receives its own reusable agent.
  function createAgent(options = {}) {

    let root = null;
    let rewardPlayer = null;

    function reset() {

      root = null;
      rewardPlayer = null;
    }

    // Advance the tree following an observed action.
    function observeState(state) {

      root = findMatchingNode(root, state);

      if (root !== null) {
        root.parent = null;
        root.rewardPlayer = rewardPlayer;
      }

      return root !== null;
    }

    function chooseMove(state, overrides = {}) {

      const start = performance.now();

      // Never reuse statistics from a different
      // player's reward perspective.
      if (rewardPlayer !== state.currentPlayer) {

        reset();
        rewardPlayer = state.currentPlayer;
      }

      const matched =
        findMatchingNode(root, state);

      const retainedNodes =
        countNodes(matched);

      const retainedVisits =
        matched?.visits ?? 0;

      if (matched !== null) {
        matched.parent = null;
        matched.rewardPlayer = rewardPlayer;
      }

      const result = MCTS.chooseMove(state, {
        ...options,
        ...overrides,
        existingRoot: matched,
        rewardPlayer
      });

      root = result.root;

      return {
        ...result,

        reusedTree: matched !== null,

        retainedNodes,

        retainedVisits,

        totalRootVisits:
          result.root.visits,

        totalTreeNodes:
          countNodes(result.root),

        elapsedMs:
          performance.now() - start
      };
    }

    function getRoot() {
      return root;
    }

    return {
      chooseMove,
      observeState,
      reset,
      getRoot
    };
  }

  return {
    createAgent,
    stateKey,
    countNodes,
    findMatchingNode
  };

})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = MCTSReuseAgent;
}