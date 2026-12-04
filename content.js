(() => {
  let clickInterval = null;
  let durationTimeout = null;
  let cursorX = 0;
  let cursorY = 0;
  let savedCoords = null;
  let isPicking = false;

  document.addEventListener("mousemove", (e) => {
    cursorX = e.clientX;
    cursorY = e.clientY;
  });

  function showMarker(x, y) {
    const existing = document.getElementById("sp1ng-target-marker");
    if (existing) existing.remove();

    const dot = document.createElement("div");
    dot.id = "sp1ng-target-marker";
    Object.assign(dot.style, {
      position: "fixed",
      left: `${x - 8}px`,
      top: `${y - 8}px`,
      width: "16px",
      height: "16px",
      borderRadius: "50%",
      border: "2px solid #38bdf8",
      backgroundColor: "rgba(56, 189, 248, 0.35)",
      pointerEvents: "none",
      zIndex: "2147483647"
    });
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 1500);
  }

  function triggerClick(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return;

    const eventOpts = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y
    };

    el.dispatchEvent(new MouseEvent("mousedown", eventOpts));
    el.dispatchEvent(new MouseEvent("mouseup", eventOpts));
    el.click();
  }

  function stopClicking() {
    if (clickInterval) {
      clearInterval(clickInterval);
      clickInterval = null;
    }
    if (durationTimeout) {
      clearTimeout(durationTimeout);
      durationTimeout = null;
    }
  }

  function startClicking({ cpm, duration, mode, coords }) {
    stopClicking();

    // Convert Clicks Per Minute to milliseconds between clicks (minimum 10ms)
    const intervalMs = Math.max(10, Math.round(60000 / cpm));
    const useFixed = mode === "fixed" && (coords || savedCoords);
    const target = coords || savedCoords;

    clickInterval = setInterval(() => {
      const x = useFixed ? target.x : cursorX;
      const y = useFixed ? target.y : cursorY;
      triggerClick(x, y);
    }, intervalMs);

    if (duration > 0) {
      durationTimeout = setTimeout(() => {
        stopClicking();
      }, duration * 1000);
    }
  }

  browser.runtime.onMessage.addListener((msg) => {
    if (msg.action === "PICK_SPOT") {
      isPicking = true;
      document.body.style.cursor = "crosshair";

      const onPick = (e) => {
        if (!isPicking) return;
        e.preventDefault();
        e.stopPropagation();
        isPicking = false;
        document.body.style.cursor = "";
        savedCoords = { x: e.clientX, y: e.clientY };
        showMarker(e.clientX, e.clientY);
        document.removeEventListener("click", onPick, true);
      };

      document.addEventListener("click", onPick, true);
      return Promise.resolve({ picking: true });
    }

    if (msg.action === "START") {
      startClicking(msg);
      return Promise.resolve({ running: true });
    }

    if (msg.action === "STOP") {
      stopClicking();
      return Promise.resolve({ running: false });
    }

    if (msg.action === "GET_STATE") {
      return Promise.resolve({
        running: Boolean(clickInterval),
        coords: savedCoords
      });
    }
  });
})();
