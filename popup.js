const cpsInput = document.getElementById("cps");
const cpsSlider = document.getElementById("cpsSlider");
const intervalHint = document.getElementById("intervalHint");
const targetMode = document.getElementById("targetMode");
const pickBtn = document.getElementById("pickBtn");
const coordDisplay = document.getElementById("coordDisplay");
const durationInput = document.getElementById("duration");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const statusBadge = document.getElementById("statusBadge");

let fixedCoords = null;
let isRunning = false;

function sanitizeCps(rawValue) {
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num <= 0) return 1;
  return Math.min(200, Math.max(0.1, Number(num.toFixed(2))));
}

function updateCpsUi(cps) {
  const delayMs = Math.max(1, Math.round(1000 / cps));
  intervalHint.textContent = `${delayMs} ms / click`;
  if (Number(cpsInput.value) !== cps) {
    cpsInput.value = cps;
  }
  const sliderVal = Math.min(50, Math.max(1, Math.round(cps)));
  if (Number(cpsSlider.value) !== sliderVal) {
    cpsSlider.value = sliderVal;
  }
}

function setStatus(running) {
  isRunning = Boolean(running);
  statusBadge.textContent = isRunning ? "RUNNING" : "IDLE";
  statusBadge.classList.toggle("active", isRunning);
  startBtn.disabled = isRunning;
  stopBtn.disabled = !isRunning;
}

async function sendToActiveTab(message) {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const activeTab = tabs && tabs[0];
  if (!activeTab || typeof activeTab.id !== "number") {
    throw new Error("No active tab found.");
  }
  return browser.tabs.sendMessage(activeTab.id, message);
}

async function pushLiveCpsChange() {
  const cps = sanitizeCps(cpsInput.value);
  updateCpsUi(cps);

  if (!isRunning) return;

  try {
    const res = await sendToActiveTab({
      action: "UPDATE_CPS",
      cps
    });
    if (res && typeof res.running === "boolean") {
      setStatus(res.running);
    }
  } catch (_) {
    setStatus(false);
  }
}

cpsInput.addEventListener("input", pushLiveCpsChange);
cpsInput.addEventListener("change", pushLiveCpsChange);

cpsSlider.addEventListener("input", () => {
  cpsInput.value = cpsSlider.value;
  pushLiveCpsChange();
});

targetMode.addEventListener("change", () => {
  if (targetMode.value === "fixed") {
    pickBtn.style.display = "block";
    coordDisplay.textContent = fixedCoords
      ? `Locked at X: ${fixedCoords.x}, Y: ${fixedCoords.y}`
      : "Click 'Pick Spot on Page', then click anywhere on the webpage";
  } else {
    pickBtn.style.display = "none";
    coordDisplay.textContent = "Mode: Clicks wherever your cursor moves";
  }
});

pickBtn.addEventListener("click", async () => {
  try {
    coordDisplay.textContent = "Click anywhere on the webpage now...";
    await sendToActiveTab({ action: "PICK_SPOT" });
    window.close();
  } catch (_) {
    coordDisplay.textContent = "Refresh the page before picking a spot.";
  }
});

startBtn.addEventListener("click", async () => {
  const cps = sanitizeCps(cpsInput.value);
  const duration = Math.max(0, Number(durationInput.value) || 0);
  const mode = targetMode.value;

  updateCpsUi(cps);

  try {
    const res = await sendToActiveTab({
      action: "START",
      cps,
      duration,
      mode,
      coords: fixedCoords
    });

    if (res && res.running) {
      setStatus(true);
    }
  } catch (_) {
    setStatus(false);
    coordDisplay.textContent = "Refresh the page before starting.";
  }
});

stopBtn.addEventListener("click", async () => {
  // Update UI immediately so STOP never feels stuck
  setStatus(false);
  try {
    await sendToActiveTab({ action: "STOP" });
  } catch (_) {
    // UI state is already set to IDLE
  }
});

// Sync state when popup opens
(async () => {
  updateCpsUi(sanitizeCps(cpsInput.value));
  try {
    const state = await sendToActiveTab({ action: "GET_STATE" });
    if (state) {
      setStatus(Boolean(state.running));
      if (typeof state.cps === "number" && state.cps > 0) {
        updateCpsUi(sanitizeCps(state.cps));
      }
      if (state.coords) {
        fixedCoords = state.coords;
        targetMode.value = "fixed";
        pickBtn.style.display = "block";
        coordDisplay.textContent = `Locked at X: ${fixedCoords.x}, Y: ${fixedCoords.y}`;
      }
    }
  } catch (_) {
    setStatus(false);
    coordDisplay.textContent = "Refresh the page before starting.";
  }
})();
