const GreedyAgent = (() => {

  const Engine =
    typeof module !== "undefined" && module.exports
      ? require("../engine/gameState")
      : GameEngine;

  function chooseMove(state, random = Math.random) {

    const actions = Engine.getLegalActions(state);

    // No actions remain.
    if (actions.length === 0) {
      return null;
    }

    // Add Numbers is the only available action.
    if (actions[0].type === "add") {
      return actions[0];
    }

    let bestPoints = -Infinity;
    let bestMoves = [];

    for (const action of actions) {

      if (action.points > bestPoints) {
        bestPoints = action.points;
        bestMoves = [action];

      } else if (action.points === bestPoints) {
        bestMoves.push(action);
      }
    }

    // Randomly break ties between equally valuable moves.
    const index = Math.floor(
      random() * bestMoves.length
    );

    return bestMoves[index];
  }

  return {
    chooseMove
  };

})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = GreedyAgent;
}