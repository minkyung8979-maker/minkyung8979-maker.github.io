(() => {
  const canvas = document.querySelector('#game-canvas');
  const startButton = document.querySelector('#game-start');
  const pauseButton = document.querySelector('#game-pause');
  const restartButton = document.querySelector('#game-restart');
  const message = document.querySelector('#game-message');
  if (!canvas || !startButton || !pauseButton || !restartButton || !message) return;

  const context = canvas.getContext('2d');
  const gridSize = 20;
  const cellSize = canvas.width / gridSize;
  const directions = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };
  const state = {
    snake: [],
    direction: directions.right,
    nextDirection: directions.right,
    food: { x: 5, y: 5 },
    enemies: [],
    score: 0,
    highScore: readHighScore(),
    level: 1,
    lives: 3,
    running: false,
    paused: false,
    gameOver: false,
    timerId: null
  };

  function readHighScore() {
    try { return Number(localStorage.getItem('worm-game-high-score')) || 0; } catch { return 0; }
  }

  function saveHighScore() {
    try { localStorage.setItem('worm-game-high-score', String(state.highScore)); } catch { /* storage is optional */ }
  }

  function isOccupied(point) {
    return state.snake.some((part) => part.x === point.x && part.y === point.y) ||
      state.enemies.some((enemy) => enemy.x === point.x && enemy.y === point.y);
  }

  function randomPoint() {
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const point = { x: Math.floor(Math.random() * gridSize), y: Math.floor(Math.random() * gridSize) };
      if (!isOccupied(point)) return point;
    }
    return { x: 0, y: 0 };
  }

  function setLevel() {
    state.level = Math.min(10, Math.floor(state.score / 50) + 1);
  }

  function syncEnemies() {
    const target = Math.min(5, Math.max(1, Math.ceil(state.level / 2)));
    while (state.enemies.length < target) {
      state.enemies.push({ ...randomPoint(), direction: directions.down });
    }
    state.enemies = state.enemies.slice(0, 5);
  }

  function resetRound() {
    state.snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    state.direction = directions.right;
    state.nextDirection = directions.right;
    state.enemies = [];
    syncEnemies();
    state.food = randomPoint();
    draw();
    updateHud();
  }

  function updateHud() {
    document.querySelector('#game-score').textContent = state.score;
    document.querySelector('#game-high-score').textContent = state.highScore;
    document.querySelector('#game-level').textContent = state.level;
    document.querySelector('#game-lives').textContent = state.lives;
  }

  function stopTimer() {
    if (state.timerId !== null) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function speed() { return Math.max(70, 180 - ((state.level - 1) * 12)); }

  function startTimer() {
    stopTimer();
    state.timerId = setInterval(tick, speed());
  }

  function startGame() {
    if (state.gameOver) restartGame();
    state.running = true;
    state.paused = false;
    message.textContent = 'Playing. Collect food and avoid enemies.';
    startTimer();
    updateHud();
  }

  function pauseGame() {
    if (!state.running || state.gameOver) return;
    state.paused = !state.paused;
    if (state.paused) {
      stopTimer();
      message.textContent = 'Paused.';
      pauseButton.textContent = 'Resume';
    } else {
      message.textContent = 'Playing. Collect food and avoid enemies.';
      pauseButton.textContent = 'Pause';
      startTimer();
    }
  }

  function restartGame() {
    stopTimer();
    state.score = 0;
    state.level = 1;
    state.lives = 3;
    state.running = false;
    state.paused = false;
    state.gameOver = false;
    pauseButton.textContent = 'Pause';
    resetRound();
    message.textContent = 'Press Start to play.';
  }

  function loseLife() {
    state.lives -= 1;
    if (state.lives <= 0) {
      state.running = false;
      state.gameOver = true;
      stopTimer();
      message.textContent = `Game over. Final score: ${state.score}.`;
    } else {
      message.textContent = `Life lost. ${state.lives} remaining.`;
      resetRound();
      if (state.running && !state.paused) startTimer();
    }
    updateHud();
  }

  function isWall(point) { return point.x < 0 || point.x >= gridSize || point.y < 0 || point.y >= gridSize; }
  function isSnakeCollision(point) { return state.snake.some((part) => part.x === point.x && part.y === point.y); }
  function isEnemyCollision(point) { return state.enemies.some((enemy) => enemy.x === point.x && enemy.y === point.y); }

  function moveEnemies() {
    const options = Object.values(directions);
    state.enemies.forEach((enemy) => {
      const candidates = options
        .map((direction) => ({ x: enemy.x + direction.x, y: enemy.y + direction.y, direction }))
        .filter((candidate) => !isWall(candidate) && !isSnakeCollision(candidate));
      if (candidates.length > 0) {
        const candidate = candidates[Math.floor(Math.random() * candidates.length)];
        enemy.x = candidate.x;
        enemy.y = candidate.y;
        enemy.direction = candidate.direction;
      }
    });
  }

  function tick() {
    if (!state.running || state.paused) return;
    state.direction = state.nextDirection;
    const head = state.snake[0];
    const nextHead = { x: head.x + state.direction.x, y: head.y + state.direction.y };
    if (isWall(nextHead) || isSnakeCollision(nextHead) || isEnemyCollision(nextHead)) {
      loseLife();
      return;
    }
    state.snake.unshift(nextHead);
    if (nextHead.x === state.food.x && nextHead.y === state.food.y) {
      state.score += 10;
      state.highScore = Math.max(state.highScore, state.score);
      saveHighScore();
      setLevel();
      syncEnemies();
      state.food = randomPoint();
      startTimer();
    } else {
      state.snake.pop();
    }
    moveEnemies();
    if (isEnemyCollision(state.snake[0])) loseLife();
    draw();
    updateHud();
  }

  function setDirection(next) {
    const current = state.direction;
    if (state.snake.length > 1 && current.x + next.x === 0 && current.y + next.y === 0) return;
    state.nextDirection = next;
  }

  function drawCell(point, color) {
    context.fillStyle = color;
    context.fillRect(point.x * cellSize + 1, point.y * cellSize + 1, cellSize - 2, cellSize - 2);
  }

  function draw() {
    context.fillStyle = '#101820';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = 'rgba(255, 255, 255, .07)';
    for (let line = 0; line <= gridSize; line += 1) {
      context.beginPath(); context.moveTo(line * cellSize, 0); context.lineTo(line * cellSize, canvas.height); context.stroke();
      context.beginPath(); context.moveTo(0, line * cellSize); context.lineTo(canvas.width, line * cellSize); context.stroke();
    }
    drawCell(state.food, '#ffd447');
    state.enemies.forEach((enemy) => drawCell(enemy, '#ef476f'));
    state.snake.forEach((part, index) => drawCell(part, index === 0 ? '#f5f7fa' : '#7bdff2'));
  }

  const keyDirections = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', a: 'left', s: 'down', d: 'right' };
  window.addEventListener('keydown', (event) => {
    const directionName = keyDirections[event.key] || keyDirections[event.key.toLowerCase()];
    if (directionName) { event.preventDefault(); setDirection(directions[directionName]); }
    if (event.key === ' ') { event.preventDefault(); pauseGame(); }
  });
  document.querySelectorAll('[data-direction]').forEach((button) => button.addEventListener('click', () => setDirection(directions[button.dataset.direction])));
  startButton.addEventListener('click', startGame);
  pauseButton.addEventListener('click', pauseGame);
  restartButton.addEventListener('click', restartGame);
  resetRound();
})();
