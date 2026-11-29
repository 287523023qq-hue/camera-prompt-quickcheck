(function () {
  "use strict";
  const Core = window.ShotGuardCore;
  const input = document.getElementById("pop-input");
  const scoreEl = document.getElementById("pop-score");
  const statusEl = document.getElementById("pop-status");
  const findingsEl = document.getElementById("pop-findings");
  const fixScoreEl = document.getElementById("pop-fix-score");
  const fixTxtEl = document.getElementById("pop-fix-txt");
  const copyBtn = document.getElementById("pop-copy");

  function render() {
    const r = Core.lintCameraPrompt(input.value);
    scoreEl.textContent = r.score + "/100";
    scoreEl.style.color = r.status === "PASS" ? "#34d399" : (r.status === "WARN" ? "#fbbf24" : "#f87171");
    statusEl.textContent = r.status;

    findingsEl.replaceChildren();
    r.findings.forEach((f) => {
      const d = document.createElement("div");
      d.className = "f";
      d.textContent = "[" + f.code + " -" + f.deduction + "] " + f.message;
      findingsEl.appendChild(d);
    });

    const fixed = Core.autoFixPrompt(input.value, r);
    const fr = Core.lintCameraPrompt(fixed);
    fixScoreEl.textContent = fr.score + "/100 " + fr.status;
    fixTxtEl.textContent = fixed;
  }

  copyBtn.addEventListener("click", () => {
    navigator.clipboard?.writeText(fixTxtEl.textContent).then(() => {
      copyBtn.textContent = "已复制 ✓";
      setTimeout(() => { copyBtn.textContent = "复制改写结果"; }, 1200);
    });
  });

  input.addEventListener("input", render);
  render();
})();
