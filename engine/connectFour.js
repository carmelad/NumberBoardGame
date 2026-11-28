const ConnectFourEngine = (() => {

  const ROWS = 6;
  const COLS = 7;

  function createState({
    board = Array.from(
      { length: ROWS },
      () => Array(COLS).fill(null)
    ),
    currentPlayer = "human",
    score = 0,
    aiScore = 0,
    gameOver = false,
    winner = null
  } = {}) {

    return {
      board: board.map(row => [...row]),
      currentPlayer,
      score,
      aiScore,
      gameOver,
      winner
    };
  }

  function cloneState(state) {
    return createState(state);
  }

  function getLegalActions(state) {

    if (state.gameOver) return [];

    const actions = [];

    for (let col = 0; col < COLS; col++) {

      if (state.board[0][col] === null) {
        actions.push({
          type: "drop",
          col
        });
      }
    }

    return actions;
  }

  function checkWin(board, row, col, player) {

    const directions = [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, -1]
    ];

    for (const [dr, dc] of directions) {

      let count = 1;

      for (const sign of [-1, 1]) {

        let r = row + dr * sign;
        let c = col + dc * sign;

        while (
          r >= 0 && r < ROWS &&
          c >= 0 && c < COLS &&
          board[r][c] === player
        ) {

          count++;

          r += dr * sign;
          c += dc * sign;
        }
      }

      if (count >= 4) return true;
    }

    return false;
  }

  function applyAction(state, action) {

    if (state.gameOver) {
      throw new Error("Game has already ended.");
    }

    if (
      !action ||
      action.type !== "drop" ||
      !Number.isInteger(action.col) ||
      action.col < 0 ||
      action.col >= COLS
    ) {
      throw new Error("Invalid action.");
    }

    const next = cloneState(state);
    const col = action.col;

    if (next.board[0][col] !== null) {
      throw new Error("Column is full.");
    }

    let row = ROWS - 1;

    while (next.board[row][col] !== null) {
      row--;
    }

    const player = next.currentPlayer;

    next.board[row][col] = player;

    if (checkWin(next.board, row, col, player)) {

      next.gameOver = true;
      next.winner = player;

      if (player === "human") {
        next.score = 1;
      } else {
        next.aiScore = 1;
      }

    } else if (
      next.board[0].every(cell => cell !== null)
    ) {

      next.gameOver = true;
      next.winner = "draw";
    }

    next.currentPlayer =
      player === "human" ? "ai" : "human";

    return next;
  }

  function isTerminal(state) {
    return state.gameOver;
  }

  function getWinner(state) {

    if (!state.gameOver) return null;

    return state.winner;
  }

  function printBoard(state) {

    const symbols = {
      human: "X",
      ai: "O"
    };

    console.log("\n0 1 2 3 4 5 6");

    for (const row of state.board) {

      console.log(
        row.map(cell =>
          cell === null ? "." : symbols[cell]
        ).join(" ")
      );
    }

    console.log();
  }

  return {
    ROWS,
    COLS,
    createState,
    cloneState,
    getLegalActions,
    checkWin,
    applyAction,
    isTerminal,
    getWinner,
    printBoard
  };

})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = ConnectFourEngine;
}