const AIController = (() => {

  const strategies = {
    greedy: {
      name: "Greedy",
      description: "Maximizes immediate reward."
    },

    minimax: {
      name: "Minimax",
      description: "Strategic adversarial search."
    },

    mcts: {
      name: "Monte Carlo Tree Search",
      description: "Simulation-based search."
    },

    mctsReuse: {
      name: "MCTS with Tree Reuse",
      description: "Simulation with retained search information."
    }
  };

  let selectedStrategy = "greedy";
  let reuseAgent = null;
  let lastResult = null;

  const settings = {
    minimaxDepth: 2,
    mctsIterations: 50,
    maxRolloutSteps: 30
  };

  function reset() {
    if (reuseAgent !== null) {
      reuseAgent.reset();
    }

    reuseAgent = null;
    lastResult = null;
  }

  function setStrategy(strategy) {
    if (!Object.hasOwn(strategies, strategy)) {
      throw new Error("Unknown AI strategy.");
    }

    reset();
    selectedStrategy = strategy;
  }

  function getStrategy() {
    return selectedStrategy;
  }

  function getStrategyName() {
    return strategies[selectedStrategy].name;
  }

  function getLastResult() {
    return lastResult;
  }

  function chooseMove(state) {

    const start = performance.now();
    let result;

    switch (selectedStrategy) {

      case "greedy":

        result = {
          action: GreedyAgent.chooseMove(state)
        };

        break;

      case "minimax":

        result = MinimaxAgent.chooseMove(state, {
          depth: settings.minimaxDepth
        });

        break;

      case "mcts":

        result = MCTSAgent.chooseMove(state, {
          iterations: settings.mctsIterations,
          maxRolloutSteps: settings.maxRolloutSteps
        });

        break;

      case "mctsReuse":

        if (reuseAgent === null) {
          reuseAgent = MCTSReuseAgent.createAgent({
            iterations: settings.mctsIterations,
            maxRolloutSteps: settings.maxRolloutSteps
          });
        }

        result = reuseAgent.chooseMove(state);

        break;
    }

    lastResult = {
      strategy: selectedStrategy,
      action: result.action,
      elapsedMs: performance.now() - start,
      nodesExpanded: result.nodesExpanded ?? 0,
      simulations: result.simulations ?? 0,
      retainedNodes: result.retainedNodes ?? 0,
      retainedVisits: result.retainedVisits ?? 0
    };

    console.log("AI decision:", lastResult);

    return result.action;
  }

  function observeState(state) {
    if (
      selectedStrategy === "mctsReuse" &&
      reuseAgent !== null
    ) {
      reuseAgent.observeState(state);
    }
  }

  return {
    strategies,
    settings,
    setStrategy,
    getStrategy,
    getStrategyName,
    getLastResult,
    chooseMove,
    observeState,
    reset
  };

})();