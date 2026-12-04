const app = document.querySelector("#app");

if (!app) {
  throw new Error("App container missing");
}

app.innerHTML = `
  <div class="frame">
    <header>
      <div class="logo">Signal Field</div>
      <nav class="nav">
        <a href="../../">Start</a>
        <a href="../pulse-room/">Audio</a>
        <a href="../kinetik/">Kinetik</a>
      </nav>
    </header>
    <section class="hero">
      <div>
        <h1>Ein Feld voller Teilchen.</h1>
        <p>
          Dieses Feld folgt deiner Maus. Auf dem Handy tippst du einfach hinein. Jedes Teilchen wird zu dir hingezogen,
          bremst ab und prallt am Rand zurück.
        </p>
        <div class="controls">
          <button type="button" data-action="boost">Boost</button>
          <button type="button" data-action="reset">Reset</button>
        </div>
      </div>
      <div class="panel">
        <canvas id="field" width="640" height="380"></canvas>
        <div class="badge">Reines JavaScript</div>
      </div>
    </section>
    <section class="cards">
      <article>
        <h3>Anziehung</h3>
        <p>Je näher ein Teilchen an deinem Zeiger ist, desto stärker zieht es zu dir hin.</p>
      </article>
      <article>
        <h3>Reibung</h3>
        <p>In jedem Bild verliert jedes Teilchen 2 % Tempo. Darum kreisen sie, statt davonzufliegen.</p>
      </article>
      <article>
        <h3>Kein Build</h3>
        <p>Ein HTML, ein Skript, ein Stylesheet. Läuft direkt im Browser.</p>
      </article>
    </section>
  </div>
`;

const canvas = document.querySelector("#field");
if (!canvas) {
  throw new Error("Canvas missing");
}

const ctx = canvas.getContext("2d");
if (!ctx) {
  throw new Error("2D context missing");
}

const canvasEl = canvas;
const ctxEl = ctx;

const particles = [];
const total = 80;
let energy = 1;
let mouseX = 0;
let mouseY = 0;
let tick = 0;
// Bewegung reduzieren: Teilchen ruhen, bis du selbst zeigst oder tippst.
const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)");
let zeigerAktiv = false;

function resizeCanvas() {
  const { width, height } = canvasEl.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvasEl.width = width * ratio;
  canvasEl.height = height * ratio;
  ctxEl.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function spawnParticles() {
  particles.length = 0;
  for (let i = 0; i < total; i += 1) {
    particles.push({
      x: Math.random() * canvasEl.clientWidth,
      y: Math.random() * canvasEl.clientHeight,
      vx: ruhig.matches ? 0 : (Math.random() - 0.5) * 0.9,
      vy: ruhig.matches ? 0 : (Math.random() - 0.5) * 0.9,
      size: 2 + Math.random() * 3,
      hue: 170 + Math.random() * 90
    });
  }
}

function step() {
  const width = canvasEl.clientWidth;
  const height = canvasEl.clientHeight;
  ctxEl.clearRect(0, 0, width, height);

  if (!ruhig.matches) tick += 0.01 * energy;
  const ziehen = !ruhig.matches || zeigerAktiv;
  const bremse = ruhig.matches ? 0.9 : 0.98;

  particles.forEach((p) => {
    const dx = mouseX - p.x;
    const dy = mouseY - p.y;
    const dist = Math.max(Math.hypot(dx, dy), 40);
    const pull = (120 / dist) * 0.006;
    if (ziehen) {
      p.vx += dx * pull;
      p.vy += dy * pull;
    }

    p.x += p.vx * energy;
    p.y += p.vy * energy;
    p.vx *= bremse;
    p.vy *= bremse;

    if (p.x < 0 || p.x > width) p.vx *= -1;
    if (p.y < 0 || p.y > height) p.vy *= -1;

    ctxEl.beginPath();
    ctxEl.fillStyle = `hsla(${p.hue + Math.sin(tick) * 20}, 80%, 60%, 0.8)`;
    ctxEl.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctxEl.fill();
  });

  requestAnimationFrame(step);
}

function setEnergy(value) {
  energy = value;
}

function follow(event) {
  const rect = canvasEl.getBoundingClientRect();
  mouseX = event.clientX - rect.left;
  mouseY = event.clientY - rect.top;
  zeigerAktiv = true;
}

document.addEventListener("pointermove", follow);
document.addEventListener("pointerdown", follow);

document.querySelectorAll("[data-action]").forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.action;
    if (action === "boost") {
      setEnergy(1.6);
    }
    if (action === "reset") {
      setEnergy(1);
      spawnParticles();
    }
  });
});

window.addEventListener("resize", () => {
  resizeCanvas();
  spawnParticles();
});

resizeCanvas();
spawnParticles();
step();
