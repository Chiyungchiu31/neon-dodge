const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const livesEl = document.getElementById("lives");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startButton = document.getElementById("startButton");
const soundButton = document.getElementById("soundButton");

const W = canvas.width;
const H = canvas.height;
const keys = { left: false, right: false };
let running = false;
let soundOn = true;
let score = 0;
let best = Number(localStorage.getItem("neon-dodge-best") || 0);
let lives = 3;
let lastTime = 0;
let spawnTimer = 0;
let starTimer = 0;
let invulnerable = 0;
let hazards = [];
let stars = [];
let particles = [];

const player = { x: W / 2, y: H - 74, w: 42, h: 54, speed: 330 };

bestEl.textContent = pad(best);

function pad(value) {
  return String(Math.max(0, Math.floor(value))).padStart(5, "0");
}

function startGame() {
  running = true;
  score = 0;
  lives = 3;
  hazards = [];
  stars = [];
  particles = [];
  spawnTimer = 0;
  starTimer = 1;
  invulnerable = 0;
  player.x = W / 2;
  overlay.classList.add("hidden");
  updateHud();
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function endGame() {
  running = false;
  if (score > best) {
    best = Math.floor(score);
    localStorage.setItem("neon-dodge-best", best);
  }
  bestEl.textContent = pad(best);
  overlayTitle.innerHTML = "GAME<br>OVER";
  overlayText.innerHTML = `Score ${pad(score)}<br>Best ${pad(best)}`;
  startButton.textContent = "PLAY AGAIN";
  overlay.classList.remove("hidden");
}

function updateHud() {
  scoreEl.textContent = pad(score);
  livesEl.textContent = Array.from({ length: 3 }, (_, i) => i < lives ? "●" : "○").join(" ");
}

function beep(frequency, duration) {
  if (!soundOn) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  const audio = beep.audio || (beep.audio = new AudioCtx());
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = frequency;
  osc.type = "square";
  gain.gain.setValueAtTime(0.035, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duration);
}

function spawnHazard() {
  const size = 24 + Math.random() * 28;
  hazards.push({
    x: 30 + Math.random() * (W - 60),
    y: -size,
    r: size / 2,
    speed: 170 + Math.random() * 130 + score * 0.32,
    spin: (Math.random() - 0.5) * 3,
    angle: Math.random() * Math.PI
  });
}

function spawnStar() {
  stars.push({
    x: 25 + Math.random() * (W - 50),
    y: -30,
    r: 15,
    speed: 150 + Math.random() * 40
  });
}

function burst(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 150;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.5 + Math.random() * 0.35,
      color
    });
  }
}

function hitPlayer(hazard) {
  const dx = player.x - hazard.x;
  const dy = player.y - hazard.y;
  return Math.abs(dx) < player.w * 0.55 + hazard.r * 0.7 &&
         Math.abs(dy) < player.h * 0.48 + hazard.r * 0.7;
}

function update(dt) {
  if (keys.left) player.x -= player.speed * dt;
  if (keys.right) player.x += player.speed * dt;
  player.x = Math.max(player.w / 2 + 10, Math.min(W - player.w / 2 - 10, player.x));

  if (invulnerable > 0) invulnerable -= dt;
  spawnTimer -= dt;
  starTimer -= dt;

  if (spawnTimer <= 0) {
    spawnHazard();
    spawnTimer = Math.max(0.34, 0.82 - score * 0.0009);
  }
  if (starTimer <= 0) {
    spawnStar();
    starTimer = 2.2 + Math.random() * 2;
  }

  score += dt * 10;
  updateHud();

  hazards.forEach(h => {
    h.y += h.speed * dt;
    h.angle += h.spin * dt;
  });
  stars.forEach(s => s.y += s.speed * dt);

  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    if (h.y - h.r > H) hazards.splice(i, 1);
    else if (invulnerable <= 0 && hitPlayer(h)) {
      hazards.splice(i, 1);
      lives--;
      invulnerable = 1.5;
      burst(player.x, player.y, "#ff4f87", 18);
      beep(90, 0.18);
      updateHud();
      if (lives <= 0) endGame();
    }
  }

  for (let i = stars.length - 1; i >= 0; i--) {
    const s = stars[i];
    const dx = player.x - s.x;
    const dy = player.y - s.y;
    if (Math.hypot(dx, dy) < player.w * 0.55 + s.r) {
      stars.splice(i, 1);
      score += 75;
      burst(s.x, s.y, "#ffd84d", 14);
      beep(620, 0.09);
    } else if (s.y - s.r > H) {
      stars.splice(i, 1);
    }
  }

  particles.forEach(p => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt;
  });
  particles = particles.filter(p => p.life > 0);
}

function drawBackground() {
  ctx.fillStyle = "#bfeaff";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(255,255,255,.7)";
  for (let i = 0; i < 18; i++) {
    const x = (i * 137 + 43) % W;
    const y = (i * 83 + 31) % H;
    ctx.beginPath();
    ctx.arc(x, y, i % 3 === 0 ? 3 : 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#72d6ff";
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H - 70);
  ctx.quadraticCurveTo(120, H - 155, 245, H - 66);
  ctx.quadraticCurveTo(380, H - 2, 510, H - 86);
  ctx.quadraticCurveTo(635, H - 158, W, H - 60);
  ctx.lineTo(W, H);
  ctx.fill();

  ctx.fillStyle = "#151529";
  ctx.globalAlpha = 0.12;
  ctx.fillRect(0, H - 18, W, 18);
  ctx.globalAlpha = 1;
}

function drawStar(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function draw() {
  drawBackground();

  stars.forEach(s => {
    ctx.fillStyle = "#ffd84d";
    ctx.strokeStyle = "#151529";
    ctx.lineWidth = 4;
    drawStar(s.x, s.y, s.r);
  });

  hazards.forEach(h => {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);
    ctx.fillStyle = "#ff6b9d";
    ctx.strokeStyle = "#151529";
    ctx.lineWidth = 5;
    ctx.beginPath();
    const points = 8;
    for (let i = 0; i < points; i++) {
      const a = i * Math.PI * 2 / points;
      const r = h.r * (i % 2 ? 0.72 : 1);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  if (!invulnerable || Math.floor(invulnerable * 10) % 2 === 0) {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.fillStyle = "#fffaf0";
    ctx.strokeStyle = "#151529";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -27);
    ctx.lineTo(21, 24);
    ctx.lineTo(7, 17);
    ctx.lineTo(0, 27);
    ctx.lineTo(-7, 17);
    ctx.lineTo(-21, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ff4f87";
    ctx.beginPath();
    ctx.arc(0, -5, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  particles.forEach(p => {
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
  });
  ctx.globalAlpha = 1;
}

function loop(time) {
  if (!running) {
    draw();
    return;
  }
  const dt = Math.min(0.033, (time - lastTime) / 1000);
  lastTime = time;
  update(dt);
  draw();
  if (running) requestAnimationFrame(loop);
}

window.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") keys.left = true;
  if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") keys.right = true;
  if (e.key === " " && !running) startGame();
});
window.addEventListener("keyup", e => {
  if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") keys.left = false;
  if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") keys.right = false;
});

function bindHold(button, key) {
  const on = e => { e.preventDefault(); keys[key] = true; };
  const off = e => { e.preventDefault(); keys[key] = false; };
  button.addEventListener("pointerdown", on);
  button.addEventListener("pointerup", off);
  button.addEventListener("pointerleave", off);
  button.addEventListener("pointercancel", off);
}

bindHold(document.getElementById("leftButton"), "left");
bindHold(document.getElementById("rightButton"), "right");
startButton.addEventListener("click", startGame);
soundButton.addEventListener("click", () => {
  soundOn = !soundOn;
  soundButton.textContent = soundOn ? "SOUND ON" : "SOUND OFF";
});

draw();
