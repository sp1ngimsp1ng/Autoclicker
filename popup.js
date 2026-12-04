const cpmInput = document.getElementById("cpm");
const targetMode = document.getElementById("targetMode");
const pickBtn = document.getElementById("pickBtn");
const coordDisplay = document.getElementById("coordDisplay");
const durationInput = document.getElementById("duration");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const statusBadge = document.getElementById("statusBadge");

let fixedCoords = null;

function setStatus(running) {
  statusBadge.textContent = running ? "RUNNING" : "IDLE";
  statusBadge.classList.toggle("active", running);
}

async function sendToActiveTab(message) {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  if (tabs[0]) {
    return browser.tabs.sendMessage(tabs[0].id, message);
  }
}

targetMode.addEventListener("change", () => {
  if (targetMode.value === "fixed") {
    pickBtn.style.display = "inline-block";
    coordDisplay.textContent = fixedCoords
      ? `Locked at X: ${fixedCoords.x}, Y: ${fixedCoords.y}`
      : "Click 'Pick Spot', then click anywhere on the webpage";
  } else {
    pickBtn.style.display = "none";
    coordDisplay.textContent = "Mode: Clicks wherever your cursor moves";
  }
});

pickBtn.addEventListener("click", async () => {
  coordDisplay.textContent = "Click anywhere on the webpage now...";
  await sendToActiveTab({ action: "PICK_SPOT" });
  window.close();
});

startBtn.addEventListener("click", async () => {
  const cpm = Math.max(1, Number(cpmInput.value) || 60);
  const duration = Math.max(0, Number(durationInput.value) || 0);
  const mode = targetMode.value;

  const res = await sendToActiveTab({
    action: "START",
    cpm,
    duration,
    mode,
    coords: fixedCoords
  });

  if (res && res.running) {
    setStatus(true);
  }
});

stopBtn.addEventListener("click", async () => {
  await sendToActiveTab({ action: "STOP" });
  setStatus(false);
});

// Sync state when popup opens
(async () => {
  try {
    const state = await sendToActiveTab({ action: "GET_STATE" });
    if (state) {
      setStatus(state.running);
      if (state.coords) {
        fixedCoords = state.coords;
        targetMode.value = "fixed";
        pickBtn.style.display = "inline-block";
        coordDisplay.textContent = `Locked at X: ${fixedCoords.x}, Y: ${fixedCoords.y}`;
      }
    }
  } catch (e) {
    coordDisplay.textContent = "Refresh the page before starting.";
  }
})();
