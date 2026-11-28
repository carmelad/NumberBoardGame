const MinimaxAgent = (() => {

  const Engine =
    typeof module !== "undefined" && module.exports
      ? require("../engine/gameState")
      : GameEngine;

  // Evaluate a state from the root player's perspective.
  function evaluate(state, rootPlayer) {

    const scoreDifference =
      rootPlayer === "human"
        ? state.score - state.aiScore
        : state.aiScore - state.score;

    if (Engine.isTerminal(state)) {
      return scoreDifference;
    }

    const moves = Engine.getLegalMoves(state);

    const bestImmediateReward = moves.reduce(
      (best, move) => Math.max(best, move.points),
      0
    );

    // Small positional heuristic based on available rewards.
    const positionalValue =
      state.currentPlayer === rootPlayer
        ? bestImmediateReward
        : -bestImmediateReward;

    return scoreDifference + 0.25 * positionalValue;
  }

  function search(
    state,
    depth,
    alpha,
    beta,
    rootPlayer,
    stats,
    pruning
  ) {

    stats.nodesExpanded++;

    if (depth <= 0 || Engine.isTerminal(state)) {
      return evaluate(state, rootPlayer);
    }

    const actions = Engine.getLegalActions(state);

    // Search promising moves first to improve pruning.
    actions.sort(
      (a, b) => (b.points ?? 0) - (a.points ?? 0)
    );

    const maximizing =
      state.currentPlayer === rootPlayer;

    let bestValue =
      maximizing ? -Infinity : Infinity;

    for (const action of actions) {

      const next = Engine.applyAction(state, action);

      const value = search(
        next,
        depth - 1,
        alpha,
        beta,
        rootPlayer,
        stats,
        pruning
      );

      if (maximizing) {

        bestValue = Math.max(bestValue, value);
        alpha = Math.max(alpha, bestValue);

      } else {

        bestValue = Math.min(bestValue, value);
        beta = Math.min(beta, bestValue);
      }

      if (pruning && alpha >= beta) {
        stats.cutoffs++;
        break;
      }
    }

    return bestValue;
  }

  function chooseMove(state, options = {}) {

    const {
      depth = 2,
      pruning = true
    } = options;

    if (!Number.isInteger(depth) || depth < 1) {
      throw new Error("Depth must be a positive integer.");
    }

    const stats = {
      nodesExpanded: 0,
      cutoffs: 0
    };

    const start = performance.now();

    const actions = Engine.getLegalActions(state);

    if (actions.length === 0) {
      return {
        action: null,
        value: null,
        nodesExpanded: 0,
        cutoffs: 0,
        elapsedMs: performance.now() - start
      };
    }

    const rootPlayer = state.currentPlayer;

    let bestAction = null;
    let bestValue = -Infinity;
    let alpha = -Infinity;

    actions.sort(
      (a, b) => (b.points ?? 0) - (a.points ?? 0)
    );

    for (const action of actions) {

      const next = Engine.applyAction(state, action);

      const value = search(
        next,
        depth - 1,
        alpha,
        Infinity,
        rootPlayer,
        stats,
        pruning
      );

      if (value > bestValue) {
        bestValue = value;
        bestAction = action;
      }

      alpha = Math.max(alpha, bestValue);
    }

    return {
      action: bestAction,
      value: bestValue,
      nodesExpanded: stats.nodesExpanded,
      cutoffs: stats.cutoffs,
      elapsedMs: performance.now() - start
    };
  }

  return {
    evaluate,
    chooseMove
  };

})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = MinimaxAgent;
}