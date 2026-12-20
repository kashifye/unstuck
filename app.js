const STORE_KEY = "unstuck_state_v1";

const steps = {
  sigh: document.getElementById("step-sigh"),
  micro: document.getElementById("step-micro"),
  sprint: document.getElementById("step-sprint"),
  done: document.getElementById("step-done"),
};

const streakBadge = document.getElementById("streakBadge");
const breathRing = document.getElementById("breathRing");
const breathPhase = document.getElementById("breathPhase");
const breathCount = document.getElementById("breathCount");
const startBreathBtn = document.getElementById("startBreathBtn");

const taskInput = document.getElementById("taskInput");
const microInput = document.getElementById("microInput");
const cueInput = document.getElementById("cueInput");

const activeMicro = document.getElementById("activeMicro");
const activeTask = document.getElementById("activeTask");
const timerDisplay = document.getElementById("timerDisplay");
const toggleTimerBtn = document.getElementById("toggleTimerBtn");
const noiseBtn = document.getElementById("noiseBtn");
const historyList = document.getElementById("historyList");
const doneSummary = document.getElementById("doneSummary");

let state = loadState();
let breathTimers = [];
let sprintInterval = null;
let secondsLeft = 120;
let selectedSeconds = 120;
let timerRunning = false;

let audioCtx = null;
let noiseNode = null;
let noiseOn = false;

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) || { count: 0, logs: [] };
  } catch {
    return { count: 0, logs: [] };
  }
}

function saveState() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
  streakBadge.textContent = `${state.count} loop${state.count === 1 ? "" : "s"} broken`;
}

function showStep(name) {
  Object.values(steps).forEach((el) => el.classList.add("hidden"));
  steps[name].classList.remove("hidden");
  if (name !== "sprint") {
    document.title = "unstuck — 60-second doomscroll circuit-breaker";
  }
}

function clearBreathTimers() {
  breathTimers.forEach(clearTimeout);
  breathTimers = [];
  breathRing.className = "breath-ring";
}

function runBreathCycles(totalCycles = 3) {
  clearBreathTimers();
  startBreathBtn.disabled = true;
  let delay = 0;

  for (let i = 1; i <= totalCycles; i++) {
    breathTimers.push(setTimeout(() => {
      breathPhase.textContent = "Inhale";
      breathCount.textContent = `Cycle ${i}/${totalCycles} · nose`;
      breathRing.className = "breath-ring inhale";
    }, delay));
    delay += 4000;

    breathTimers.push(setTimeout(() => {
      breathPhase.textContent = "Top off & hold";
      breathCount.textContent = `Cycle ${i}/${totalCycles}`;
      breathRing.className = "breath-ring hold";
    }, delay));
    delay += 2000;

    breathTimers.push(setTimeout(() => {
      breathPhase.textContent = "Slow exhale";
      breathCount.textContent = `Cycle ${i}/${totalCycles} · let go`;
      breathRing.className = "breath-ring exhale";
    }, delay));
    delay += 6000;
  }

  breathTimers.push(setTimeout(() => {
    breathPhase.textContent = "Clear";
    breathCount.textContent = "Ready to move";
    breathRing.className = "breath-ring";
    startBreathBtn.disabled = false;
    showStep("micro");
  }, delay));
}

function formatTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function renderTimer() {
  const formatted = formatTime(secondsLeft);
  timerDisplay.textContent = formatted;
  if (timerRunning) {
    document.title = `${formatted} · unstuck`;
  }
}

function startSprintTimer() {
  clearInterval(sprintInterval);
  timerRunning = true;
  toggleTimerBtn.textContent = "Pause";
  renderTimer();

  sprintInterval = setInterval(() => {
    if (!timerRunning) return;
    secondsLeft = Math.max(0, secondsLeft - 1);
    renderTimer();
    if (secondsLeft === 0) {
      completeSprint();
    }
  }, 1000);
}

function toggleBrownNoise() {
  if (!noiseOn) {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const bufferSize = 2 * audioCtx.sampleRate;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.8;
    }
    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = audioCtx.createGain();
    gain.gain.value = 0.08;
    source.connect(gain);
    gain.connect(audioCtx.destination);
    source.start();

    noiseNode = source;
    noiseOn = true;
    noiseBtn.textContent = "Brown noise: On";
  } else {
    stopBrownNoise();
  }
}

function stopBrownNoise() {
  if (noiseNode) {
    try { noiseNode.stop(); } catch {}
    noiseNode = null;
  }
  noiseOn = false;
  noiseBtn.textContent = "Brown noise: Off";
}

function completeSprint() {
  clearInterval(sprintInterval);
  timerRunning = false;
  stopBrownNoise();

  const micro = microInput.value.trim() || "First tiny step";
  const task = taskInput.value.trim();
  const cue = cueInput.value.trim();

  state.count += 1;
  state.logs.unshift({
    micro,
    task,
    cue,
    at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  });
  state.logs = state.logs.slice(0, 5);
  saveState();

  doneSummary.textContent = `Loop #${state.count} broken. You did: "${micro}". Keep the wave going or close this tab proudly.`;
  historyList.innerHTML = state.logs
    .map(
      (item) =>
        `<div class="history-item"><span>${escapeHtml(item.micro)}</span><small>${escapeHtml(item.at)}</small></div>`
    )
    .join("");
  showStep("done");
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

startBreathBtn.addEventListener("click", () => runBreathCycles(3));
document.getElementById("skipToStep2").addEventListener("click", () => {
  clearBreathTimers();
  startBreathBtn.disabled = false;
  showStep("micro");
});
document.getElementById("backToStep1").addEventListener("click", () => showStep("sigh"));

document.getElementById("presetChips").addEventListener("click", (e) => {
  if (e.target.matches(".chip")) {
    microInput.value = e.target.dataset.micro;
  }
});

document.getElementById("startSprintBtn").addEventListener("click", () => {
  const micro = microInput.value.trim() || "Open the task and start for 2 minutes";
  const task = taskInput.value.trim();
  const cue = cueInput.value.trim();

  activeMicro.textContent = micro;
  activeTask.textContent = [task ? `Avoiding: ${task}` : "", cue ? `Cue: ${cue}` : ""]
    .filter(Boolean)
    .join(" · ");

  secondsLeft = selectedSeconds;
  showStep("sprint");
  startSprintTimer();
});

document.getElementById("durationRow").addEventListener("click", (e) => {
  if (!e.target.matches(".pill")) return;
  document.querySelectorAll(".pill").forEach((p) => p.classList.remove("active"));
  e.target.classList.add("active");
  selectedSeconds = Number(e.target.dataset.sec);
  secondsLeft = selectedSeconds;
  renderTimer();
});

toggleTimerBtn.addEventListener("click", () => {
  timerRunning = !timerRunning;
  toggleTimerBtn.textContent = timerRunning ? "Pause" : "Resume";
  renderTimer();
});

noiseBtn.addEventListener("click", toggleBrownNoise);
document.getElementById("finishBtn").addEventListener("click", completeSprint);
document.getElementById("restartBtn").addEventListener("click", () => {
  microInput.value = "";
  taskInput.value = "";
  cueInput.value = "";
  showStep("sigh");
});

saveState();
