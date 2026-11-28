const GameEngine = (() => {
  const COLS = 10;
  const ADDS_PER_LEVEL = 3;

  // Create an independent representation of the game.
  function createState({
    board,
    score = 0,
    aiScore = 0,
    additionsLeft = ADDS_PER_LEVEL,
    currentPlayer = "human",
    level = 1,
    gameOver = false,
    levelCleared = false
  }) {
    return {
      board: board.map(row => [...row]),
      score,
      aiScore,
      additionsLeft,
      currentPlayer,
      level,
      gameOver,
      levelCleared
    };
  }

  // Clone a state without modifying the original.
  function cloneState(state) {
    return createState(state);
  }

  function valuesMatch(first, second) {
    return first !== null &&
      second !== null &&
      (first === second || first + second === 10);
  }

  // Find a valid straight or reading-order connection.
  function getConnectionPath(board, first, second) {
    const dr = second.row - first.row;
    const dc = second.col - first.col;

    if (dr === 0 && dc === 0) return null;

    if (
      dr === 0 ||
      dc === 0 ||
      Math.abs(dr) === Math.abs(dc)
    ) {
      const path = [{ ...first }];
      const rowStep = Math.sign(dr);
      const colStep = Math.sign(dc);

      let row = first.row + rowStep;
      let col = first.col + colStep;
      let clear = true;

      while (
        row !== second.row ||
        col !== second.col
      ) {
        if (board[row][col] !== null) {
          clear = false;
          break;
        }

        path.push({ row, col });

        row += rowStep;
        col += colStep;
      }

      if (clear) {
        path.push({ ...second });
        return {
          kind: "straight",
          cells: path
        };
      }
    }

    const start = first.row * COLS + first.col;
    const end = second.row * COLS + second.col;
    const step = Math.sign(end - start);
    const path = [{ ...first }];

    for (
      let index = start + step;
      index !== end;
      index += step
    ) {
      const row = Math.floor(index / COLS);
      const col = index % COLS;

      if (board[row][col] !== null) {
        return null;
      }

      path.push({ row, col });
    }

    path.push({ ...second });

    return {
      kind: "reading",
      cells: path
    };
  }

  // Calculate immediate reward.
  function estimateMovePoints(board, first, second, path) {
    let clearedRows = 0;
    let remainingNumbers = 0;

    board.forEach((row, r) => {
      let remainingInRow = 0;

      row.forEach((value, c) => {
        const removedByMove =
          (r === first.row && c === first.col) ||
          (r === second.row && c === second.col);

        if (value !== null && !removedByMove) {
          remainingInRow++;
        }
      });

      if (remainingInRow === 0) {
        clearedRows++;
      }

      remainingNumbers += remainingInRow;
    });

    return (
      path.cells.length +
      clearedRows * 10 +
      (remainingNumbers === 0 ? 150 : 0)
    );
  }

  // Enumerate every legal matching action.
  function getLegalMoves(state) {
    if (state.gameOver || state.levelCleared) {
      return [];
    }

    const board = state.board;
    const occupied = [];
    const moves = [];

    board.forEach((row, r) => {
      row.forEach((value, c) => {
        if (value !== null) {
          occupied.push({ row: r, col: c });
        }
      });
    });

    for (let i = 0; i < occupied.length; i++) {
      for (let j = i + 1; j < occupied.length; j++) {
        const first = occupied[i];
        const second = occupied[j];

        if (!valuesMatch(
          board[first.row][first.col],
          board[second.row][second.col]
        )) {
          continue;
        }

        const path = getConnectionPath(
          board,
          first,
          second
        );

        if (path === null) continue;

        moves.push({
          type: "match",
          first,
          second,
          points: estimateMovePoints(
            board,
            first,
            second,
            path
          )
        });
      }
    }

    return moves;
  }

  // Return matching actions or the forced addition action.
  function getLegalActions(state) {
    if (state.gameOver || state.levelCleared) {
      return [];
    }

    const moves = getLegalMoves(state);

    if (moves.length > 0) {
      return moves;
    }

    if (
      state.additionsLeft > 0 &&
      state.board.some(row =>
        row.some(value => value !== null)
      )
    ) {
      return [{ type: "add" }];
    }

    return [];
  }

  function isTerminal(state) {
    return state.gameOver ||
      state.levelCleared ||
      getLegalActions(state).length === 0;
  }

  // Simulate an action on a cloned board.
  function applyAction(state, action) {
    if (isTerminal(state)) {
      throw new Error("Cannot act on a terminal state.");
    }

    const next = cloneState(state);

    if (action.type === "add") {
      if (
        next.additionsLeft === 0 ||
        getLegalMoves(next).length > 0
      ) {
        throw new Error("Illegal addition.");
      }

      const remaining = next.board
        .flat()
        .filter(value => value !== null);

      for (let i = 0; i < remaining.length; i += COLS) {
        const row = remaining.slice(i, i + COLS);

        while (row.length < COLS) {
          row.push(null);
        }

        next.board.push(row);
      }

      next.additionsLeft--;

      // Adding numbers does not change the player.
    } else if (action.type === "match") {
      const { first, second } = action;

      const firstValue =
        next.board[first?.row]?.[first?.col];

      const secondValue =
        next.board[second?.row]?.[second?.col];

      if (
        firstValue == null ||
        secondValue == null ||
        !valuesMatch(firstValue, secondValue)
      ) {
        throw new Error("Invalid matching values.");
      }

      const path = getConnectionPath(
        next.board,
        first,
        second
      );

      if (path === null) {
        throw new Error("Invalid connection.");
      }

      const previousRows = next.board.length;

      next.board[first.row][first.col] = null;
      next.board[second.row][second.col] = null;

      next.board = next.board.filter(
        row => row.some(value => value !== null)
      );

      const clearedRows =
        previousRows - next.board.length;

      let earned =
        path.cells.length + clearedRows * 10;

      if (next.board.length === 0) {
        earned += 150;
        next.levelCleared = true;
      }

      if (next.currentPlayer === "human") {
        next.score += earned;
        next.currentPlayer = "ai";
      } else {
        next.aiScore += earned;
        next.currentPlayer = "human";
      }
    } else {
      throw new Error("Unknown action type.");
    }

    if (
      !next.levelCleared &&
      getLegalActions(next).length === 0
    ) {
      next.gameOver = true;
    }

    return next;
  }

  function getWinner(state) {
    if (!isTerminal(state)) return null;

    if (state.score > state.aiScore) return "human";
    if (state.aiScore > state.score) return "ai";

    return "draw";
  }

  return {
    createState,
    cloneState,
    valuesMatch,
    getConnectionPath,
    estimateMovePoints,
    getLegalMoves,
    getLegalActions,
    applyAction,
    isTerminal,
    getWinner
  };
})();

// Allow the same engine to run in Node.js and the browser.
if (typeof module !== "undefined" && module.exports) {
  module.exports = GameEngine;
}