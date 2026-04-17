(function () {
  const COLS = 10;
  const ROWS = 20;
  const CELL_SIZE = 30;
  const DROP_INTERVAL = 700;
  const SOFT_DROP_INTERVAL = 70;
  const EMPTY_CELL = 0;
  const PIECES = [
    {
      color: "#3a86ff",
      matrix: [
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
    },
    {
      color: "#ff006e",
      matrix: [
        [1, 0, 0],
        [1, 1, 1],
        [0, 0, 0],
      ],
    },
    {
      color: "#fb5607",
      matrix: [
        [0, 0, 1],
        [1, 1, 1],
        [0, 0, 0],
      ],
    },
    {
      color: "#ffbe0b",
      matrix: [
        [1, 1],
        [1, 1],
      ],
    },
    {
      color: "#8338ec",
      matrix: [
        [0, 1, 0],
        [1, 1, 1],
        [0, 0, 0],
      ],
    },
    {
      color: "#2ec4b6",
      matrix: [
        [0, 1, 1],
        [1, 1, 0],
        [0, 0, 0],
      ],
    },
    {
      color: "#e63946",
      matrix: [
        [1, 1, 0],
        [0, 1, 1],
        [0, 0, 0],
      ],
    },
  ];

  const canvas = document.getElementById("game");
  const status = document.getElementById("status");
  const scoreElement = document.getElementById("score");
  const controlButtons = {
    left: document.querySelector('[data-action="left"]'),
    rotate: document.querySelector('[data-action="rotate"]'),
    right: document.querySelector('[data-action="right"]'),
    softDrop: document.querySelector('[data-action="soft-drop"]'),
  };
  const SCORE_TABLE = {
    1: 100,
    2: 300,
    3: 500,
    4: 800,
  };

  if (!canvas || !(canvas instanceof HTMLCanvasElement)) {
    return;
  }

  const context = canvas.getContext("2d");

  if (!context) {
    if (status) {
      status.textContent = "Canvas init failed.";
    }
    return;
  }

  let board = createBoard();
  let activePiece = spawnPiece();
  let lastTick = 0;
  let dropElapsed = 0;
  let isGameOver = false;
  let isSoftDropping = false;
  let score = 0;

  canvas.width = COLS * CELL_SIZE;
  canvas.height = ROWS * CELL_SIZE;

  if (collides(board, activePiece, 0, 0, activePiece.matrix)) {
    endGame();
    return;
  }

  updateScore();
  updateStatus("Arrow keys or touch buttons");
  render();
  requestAnimationFrame(update);

  window.addEventListener("keydown", handleKeydown);
  window.addEventListener("keyup", handleKeyup);
  window.addEventListener("blur", stopSoftDrop);
  setupTouchControls();

  function createBoard() {
    return Array.from({ length: ROWS }, function () {
      return Array(COLS).fill(EMPTY_CELL);
    });
  }

  function spawnPiece() {
    const template = PIECES[Math.floor(Math.random() * PIECES.length)];
    const matrix = template.matrix.map(function (row) {
      return row.slice();
    });

    return {
      color: template.color,
      matrix: matrix,
      x: Math.floor((COLS - matrix[0].length) / 2),
      y: 0,
    };
  }

  function rotateMatrix(matrix) {
    const size = matrix.length;
    const rotated = Array.from({ length: size }, function () {
      return Array(size).fill(0);
    });

    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        rotated[col][size - 1 - row] = matrix[row][col];
      }
    }

    return rotated;
  }

  function collides(boardState, piece, offsetX, offsetY, matrix) {
    for (let row = 0; row < matrix.length; row += 1) {
      for (let col = 0; col < matrix[row].length; col += 1) {
        if (!matrix[row][col]) {
          continue;
        }

        const nextX = piece.x + col + offsetX;
        const nextY = piece.y + row + offsetY;

        if (nextX < 0 || nextX >= COLS || nextY >= ROWS) {
          return true;
        }

        if (nextY >= 0 && boardState[nextY][nextX] !== EMPTY_CELL) {
          return true;
        }
      }
    }

    return false;
  }

  function mergePiece() {
    for (let row = 0; row < activePiece.matrix.length; row += 1) {
      for (let col = 0; col < activePiece.matrix[row].length; col += 1) {
        if (!activePiece.matrix[row][col]) {
          continue;
        }

        const boardX = activePiece.x + col;
        const boardY = activePiece.y + row;

        if (boardY >= 0) {
          board[boardY][boardX] = activePiece.color;
        }
      }
    }
  }

  function tryMove(deltaX) {
    if (isGameOver) {
      return;
    }

    if (!collides(board, activePiece, deltaX, 0, activePiece.matrix)) {
      activePiece.x += deltaX;
      render();
    }
  }

  function tryRotate() {
    if (isGameOver) {
      return;
    }

    const rotated = rotateMatrix(activePiece.matrix);
    const kicks = [0, -1, 1, -2, 2];

    for (let index = 0; index < kicks.length; index += 1) {
      const offset = kicks[index];
      if (!collides(board, activePiece, offset, 0, rotated)) {
        activePiece.x += offset;
        activePiece.matrix = rotated;
        render();
        return;
      }
    }
  }

  function clearFullRows() {
    let clearedLines = 0;

    for (let row = ROWS - 1; row >= 0; row -= 1) {
      const isFullRow = board[row].every(function (cell) {
        return cell !== EMPTY_CELL;
      });

      if (!isFullRow) {
        continue;
      }

      board.splice(row, 1);
      board.unshift(Array(COLS).fill(EMPTY_CELL));
      clearedLines += 1;
      row += 1;
    }

    return clearedLines;
  }

  function awardScore(clearedLines) {
    if (!clearedLines) {
      return;
    }

    score += SCORE_TABLE[clearedLines] || clearedLines * 100;
    updateScore();
  }

  function stepDown() {
    if (!collides(board, activePiece, 0, 1, activePiece.matrix)) {
      activePiece.y += 1;
      return;
    }

    mergePiece();
    awardScore(clearFullRows());
    activePiece = spawnPiece();

    if (collides(board, activePiece, 0, 0, activePiece.matrix)) {
      endGame();
    }
  }

  function endGame() {
    isGameOver = true;
    stopSoftDrop();
    updateStatus("Game over. Reload the page to restart.");
    render();
  }

  function startSoftDrop() {
    if (isGameOver) {
      return;
    }

    if (isSoftDropping) {
      return;
    }

    isSoftDropping = true;
    dropElapsed = 0;
  }

  function stopSoftDrop() {
    if (!isSoftDropping) {
      return;
    }

    isSoftDropping = false;
    dropElapsed = 0;
  }

  function updateStatus(message) {
    if (status) {
      status.textContent = message;
    }
  }

  function updateScore() {
    if (scoreElement) {
      scoreElement.textContent = String(score);
    }
  }

  function setupTouchControls() {
    bindTapControl(controlButtons.left, function () {
      tryMove(-1);
    });

    bindTapControl(controlButtons.rotate, function () {
      tryRotate();
    });

    bindTapControl(controlButtons.right, function () {
      tryMove(1);
    });

    bindSoftDropControl(controlButtons.softDrop);
  }

  function bindTapControl(button, action) {
    if (!button) {
      return;
    }

    button.addEventListener("click", function (event) {
      event.preventDefault();
      action();
    });
  }

  function bindSoftDropControl(button) {
    if (!button) {
      return;
    }

    button.addEventListener("pointerdown", function (event) {
      event.preventDefault();
      startSoftDrop();
    });

    button.addEventListener("pointerup", function (event) {
      event.preventDefault();
      stopSoftDrop();
    });

    button.addEventListener("pointercancel", function (event) {
      event.preventDefault();
      stopSoftDrop();
    });

    button.addEventListener("pointerleave", function (event) {
      if (event.pointerType !== "mouse") {
        stopSoftDrop();
      }
    });
  }

  function drawCell(x, y, color) {
    context.fillStyle = color;
    context.fillRect(
      x * CELL_SIZE + 1,
      y * CELL_SIZE + 1,
      CELL_SIZE - 2,
      CELL_SIZE - 2
    );
  }

  function drawGrid() {
    context.strokeStyle = "#d8d0c4";
    context.lineWidth = 1;

    for (let x = 0; x <= COLS; x += 1) {
      context.beginPath();
      context.moveTo(x * CELL_SIZE, 0);
      context.lineTo(x * CELL_SIZE, canvas.height);
      context.stroke();
    }

    for (let y = 0; y <= ROWS; y += 1) {
      context.beginPath();
      context.moveTo(0, y * CELL_SIZE);
      context.lineTo(canvas.width, y * CELL_SIZE);
      context.stroke();
    }
  }

  function drawBoard() {
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (board[row][col] !== EMPTY_CELL) {
          drawCell(col, row, board[row][col]);
        }
      }
    }
  }

  function drawActivePiece() {
    for (let row = 0; row < activePiece.matrix.length; row += 1) {
      for (let col = 0; col < activePiece.matrix[row].length; col += 1) {
        if (!activePiece.matrix[row][col]) {
          continue;
        }

        drawCell(activePiece.x + col, activePiece.y + row, activePiece.color);
      }
    }
  }

  function drawOverlay() {
    if (!isGameOver) {
      return;
    }

    context.fillStyle = "rgba(31, 31, 31, 0.65)";
    context.fillRect(0, 0, canvas.width, canvas.height);

    context.fillStyle = "#ffffff";
    context.font = "bold 28px sans-serif";
    context.textAlign = "center";
    context.fillText("GAME OVER", canvas.width / 2, canvas.height / 2);
  }

  function render() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);

    drawGrid();
    drawBoard();

    if (!isGameOver) {
      drawActivePiece();
    }

    drawOverlay();
  }

  function update(timestamp) {
    if (isGameOver) {
      return;
    }

    if (!lastTick) {
      lastTick = timestamp;
    }

    dropElapsed += timestamp - lastTick;
    lastTick = timestamp;

    const activeDropInterval = isSoftDropping
      ? SOFT_DROP_INTERVAL
      : DROP_INTERVAL;

    while (dropElapsed >= activeDropInterval && !isGameOver) {
      stepDown();
      dropElapsed -= activeDropInterval;
    }

    render();
    requestAnimationFrame(update);
  }

  function handleKeydown(event) {
    if (event.code === "ArrowLeft") {
      event.preventDefault();
      tryMove(-1);
      return;
    }

    if (event.code === "ArrowRight") {
      event.preventDefault();
      tryMove(1);
      return;
    }

    if (event.code === "ArrowUp") {
      event.preventDefault();
      tryRotate();
      return;
    }

    if (event.code === "ArrowDown") {
      event.preventDefault();
      startSoftDrop();
    }
  }

  function handleKeyup(event) {
    if (event.code === "ArrowDown") {
      event.preventDefault();
      stopSoftDrop();
    }
  }
})();
