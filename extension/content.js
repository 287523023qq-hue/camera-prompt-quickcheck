/**
 * ShotGuard Content Script — 悬浮挂载于可灵 / 即梦 / Runway / Sora / Veo / ChatGPT / Claude 网页端
 * 采用 Shadow DOM 彻底隔离宿主网站样式，支持 React/Vue 受控输入框与 contenteditable 安全读写。
 */
(function () {
  "use strict";

  const Core = window.ShotGuardCore;
  if (!Core) return;
  if (document.getElementById("shotguard-shadow-host")) return;

  let activeInputEl = null;
  let drawerOpen = false;
  let forceLang = ""; // "" 自动识别, "zh", "en"

  function isCandidateInput(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest && el.closest("#shotguard-shadow-host")) return false;
    const tag = el.tagName;
    const editable = tag === "TEXTAREA" || (tag === "INPUT" && (!el.type || el.type === "text" || el.type === "search")) || el.isContentEditable;
    if (!editable) return false;
    const rect = el.getBoundingClientRect();
    return rect.width >= 150 && rect.height >= 34;
  }

  function findBestInput() {
    if (isCandidateInput(activeInputEl)) return activeInputEl;
    const nodes = document.querySelectorAll("textarea, [contenteditable='true'], [role='textbox']");
    let best = null;
    let bestArea = 0;
    nodes.forEach((n) => {
      if (!isCandidateInput(n)) return;
      const r = n.getBoundingClientRect();
      const area = r.width * r.height;
      if (area > bestArea) {
        bestArea = area;
        best = n;
      }
    });
    return best;
  }

  function readInput(el) {
    if (!el) return "";
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") return el.value || "";
    return (el.innerText || el.textContent || "").trim();
  }

  function writeInput(el, val) {
    if (!el) return false;
    el.focus();
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      const proto = el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      const desc = Object.getOwnPropertyDescriptor(proto, "value");
      if (desc && desc.set) {
        desc.set.call(el, val);
      } else {
        el.value = val;
      }
      el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText", data: val }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }
    if (el.isContentEditable) {
      try {
        const sel = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(el);
        sel.removeAllRanges();
        sel.addRange(range);
        const ok = document.execCommand("insertText", false, val);
        if (!ok || readInput(el) !== val.trim()) {
          el.textContent = val;
        }
      } catch (e) {
        el.textContent = val;
      }
      el.dispatchEvent(new InputEvent("input", { bubbles: true, data: val }));
      return true;
    }
    return false;
  }

  // Create Shadow DOM Root
  const host = document.createElement("div");
  host.id = "shotguard-shadow-host";
  host.style.cssText = "all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483647;";
  document.documentElement.appendChild(host);

  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = `
    :host { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Inter", sans-serif; color: #f4f4f5; }
    * { box-sizing: border-box; }
    .pill {
      display: inline-flex; align-items: center; gap: 8px; padding: 9px 14px; border-radius: 999px;
      background: rgba(17, 17, 22, 0.94); border: 1px solid rgba(255,255,255,0.16);
      color: #f4f4f5; font-size: 12.5px; font-weight: 700; cursor: pointer;
      box-shadow: 0 10px 28px rgba(0,0,0,0.45); backdrop-filter: blur(12px);
      transition: transform 0.16s ease, border-color 0.16s ease;
    }
    .pill:hover { transform: translateY(-1px); border-color: rgba(16,185,129,0.65); }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: #10b981; }
    .dot.warn { background: #f59e0b; }
    .dot.risk { background: #ef4444; }
    .drawer {
      width: 368px; max-width: calc(100vw - 28px); max-height: 82vh; overflow-y: auto;
      background: #0d0d11; border: 1px solid rgba(255,255,255,0.14); border-radius: 16px;
      padding: 16px; box-shadow: 0 22px 54px rgba(0,0,0,0.65); display: none;
    }
    .drawer.open { display: block; }
    .hdr { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
    .title { font-size: 14px; font-weight: 800; display: flex; align-items: center; gap: 6px; }
    .sub { font-size: 11px; color: #a1a1aa; margin-bottom: 10px; }
    .icon-btn {
      border: 1px solid rgba(255,255,255,0.14); background: #18181c; color: #e4e4e7;
      border-radius: 8px; padding: 4px 8px; font-size: 11px; cursor: pointer; font-weight: 600;
    }
    .icon-btn:hover { background: #27272a; }
    textarea {
      width: 100%; background: #070709; color: #f4f4f5; border: 1px solid rgba(255,255,255,0.14);
      border-radius: 10px; padding: 9px 10px; font-size: 12px; line-height: 1.5; resize: vertical;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace; outline: none;
    }
    textarea:focus { border-color: #10b981; }
    .score-bar {
      display: flex; align-items: center; justify-content: space-between; margin: 10px 0 8px;
      padding: 8px 10px; border-radius: 10px; background: #141419; border: 1px solid rgba(255,255,255,0.08);
    }
    .score-num { font-size: 20px; font-weight: 800; }
    .badge { padding: 2px 7px; border-radius: 6px; font-size: 10px; font-weight: 700; }
    .b-pass { background: rgba(16,185,129,0.16); color: #6ee7b7; border: 1px solid rgba(16,185,129,0.35); }
    .b-warn { background: rgba(245,158,11,0.16); color: #fcd34d; border: 1px solid rgba(245,158,11,0.35); }
    .b-risk { background: rgba(239,68,68,0.16); color: #fca5a5; border: 1px solid rgba(239,68,68,0.35); }
    .findings { display: flex; flex-direction: column; gap: 6px; max-height: 135px; overflow-y: auto; margin-bottom: 10px; }
    .f-item { padding: 7px 9px; border-radius: 8px; font-size: 11px; background: #16161b; border: 1px solid rgba(255,255,255,0.08); }
    .f-item.err { border-color: rgba(239,68,68,0.38); background: rgba(239,68,68,0.08); }
    .f-item.warn { border-color: rgba(245,158,11,0.38); background: rgba(245,158,11,0.07); }
    .fix-box {
      padding: 10px; border-radius: 10px; border: 1px solid rgba(16,185,129,0.35);
      background: rgba(16,185,129,0.08); margin-bottom: 10px;
    }
    .fix-txt {
      font-size: 11.5px; color: #ecfdf5; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      line-height: 1.45; word-break: break-word; margin: 6px 0 8px;
    }
    .actions { display: flex; gap: 6px; flex-wrap: wrap; }
    .btn {
      flex: 1; border: 0; border-radius: 8px; padding: 7px 10px; font-size: 11.5px; font-weight: 700;
      cursor: pointer; color: #042f2e; background: #10b981; transition: filter 0.15s;
    }
    .btn:hover { filter: brightness(1.08); }
    .btn-sec { background: #27272a; color: #f4f4f5; border: 1px solid rgba(255,255,255,0.14); }
    .tpl-row { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 10px; }
    .tpl-chip {
      border: 1px solid rgba(255,255,255,0.12); background: #15151a; color: #d4d4d8;
      border-radius: 8px; padding: 6px 8px; font-size: 11px; cursor: pointer; text-align: left;
    }
    .tpl-chip:hover { border-color: #3b82f6; color: #fff; }
    .upsell {
      border-top: 1px solid rgba(255,255,255,0.1); padding-top: 9px; font-size: 11px; color: #a1a1aa;
      display: flex; justify-content: space-between; align-items: center; gap: 8px;
    }
    .upsell a { color: #60a5fa; text-decoration: none; font-weight: 700; }
    .upsell a:hover { text-decoration: underline; }
  `;
  shadow.appendChild(style);

  const pill = document.createElement("button");
  pill.type = "button";
  pill.className = "pill";
  const pillDot = document.createElement("span");
  pillDot.className = "dot";
  const pillLabel = document.createElement("span");
  pillLabel.textContent = "ShotGuard 运镜体检";
  pill.appendChild(pillDot);
  pill.appendChild(pillLabel);

  const drawer = document.createElement("div");
  drawer.className = "drawer";

  const hdr = document.createElement("div");
  hdr.className = "hdr";
  const titleEl = document.createElement("div");
  titleEl.className = "title";
  titleEl.textContent = "ShotGuard Copilot";
  const hdrBtns = document.createElement("div");
  hdrBtns.style.cssText = "display:flex;gap:6px;";
  const syncBtn = document.createElement("button");
  syncBtn.type = "button";
  syncBtn.className = "icon-btn";
  syncBtn.textContent = "读取输入框";
  const langBtn = document.createElement("button");
  langBtn.type = "button";
  langBtn.className = "icon-btn";
  langBtn.textContent = "EN/中文";
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "icon-btn";
  closeBtn.textContent = "收起";
  hdrBtns.appendChild(syncBtn);
  hdrBtns.appendChild(langBtn);
  hdrBtns.appendChild(closeBtn);
  hdr.appendChild(titleEl);
  hdr.appendChild(hdrBtns);

  const sub = document.createElement("div");
  sub.className = "sub";
  sub.textContent = "生成前 5ms 检测假变焦、轴向冲突与缺锚点，一键修复回填输入框";

  const promptTa = document.createElement("textarea");
  promptTa.rows = 3;
  promptTa.placeholder = "在网页输入框打字会自动同步，也可直接粘贴测试...";

  const scoreBar = document.createElement("div");
  scoreBar.className = "score-bar";
  const scoreLeft = document.createElement("div");
  scoreLeft.style.cssText = "display:flex;align-items:center;gap:8px;";
  const scoreNum = document.createElement("span");
  scoreNum.className = "score-num";
  const scoreBadge = document.createElement("span");
  scoreBadge.className = "badge";
  scoreLeft.appendChild(scoreNum);
  scoreLeft.appendChild(scoreBadge);
  const countTxt = document.createElement("span");
  countTxt.style.cssText = "font-size:11px;color:#a1a1aa;";
  scoreBar.appendChild(scoreLeft);
  scoreBar.appendChild(countTxt);

  const findingsEl = document.createElement("div");
  findingsEl.className = "findings";

  const fixBox = document.createElement("div");
  fixBox.className = "fix-box";
  const fixTop = document.createElement("div");
  fixTop.style.cssText = "display:flex;justify-content:space-between;align-items:center;";
  const fixLbl = document.createElement("span");
  fixLbl.style.cssText = "font-size:11px;font-weight:700;color:#6ee7b7;";
  fixLbl.textContent = "一键安全改写版";
  const fixBadge = document.createElement("span");
  fixBadge.className = "badge b-pass";
  fixTop.appendChild(fixLbl);
  fixTop.appendChild(fixBadge);
  const fixTxt = document.createElement("div");
  fixTxt.className = "fix-txt";
  const actRow = document.createElement("div");
  actRow.className = "actions";
  const injectBtn = document.createElement("button");
  injectBtn.type = "button";
  injectBtn.className = "btn";
  injectBtn.textContent = "修复并填入页面";
  const copyBtn = document.createElement("button");
  copyBtn.type = "button";
  copyBtn.className = "btn btn-sec";
  copyBtn.textContent = "仅复制";
  actRow.appendChild(injectBtn);
  actRow.appendChild(copyBtn);
  fixBox.appendChild(fixTop);
  fixBox.appendChild(fixTxt);
  fixBox.appendChild(actRow);

  const tplLbl = document.createElement("div");
  tplLbl.style.cssText = "font-size:11px;font-weight:700;color:#a1a1aa;margin-bottom:5px;";
  tplLbl.textContent = "快速插入 7 槽位 / 角色母版模板：";
  const tplRow = document.createElement("div");
  tplRow.className = "tpl-row";
  Core.TEMPLATES.forEach((t) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "tpl-chip";
    chip.textContent = t.labelZh;
    chip.addEventListener("click", () => {
      const zh = forceLang ? forceLang === "zh" : Core.detectZh(promptTa.value || document.documentElement.lang || "zh");
      const txt = zh ? t.zh : t.en;
      promptTa.value = txt;
      render();
      const target = findBestInput();
      if (target && writeInput(target, txt)) {
        chip.textContent = "已填入 ✓";
        setTimeout(() => { chip.textContent = t.labelZh; }, 1200);
      }
    });
    tplRow.appendChild(chip);
  });

  const upsell = document.createElement("div");
  upsell.className = "upsell";
  const uLeft = document.createElement("a");
  uLeft.href = "https://www.agensi.io/r/CREATOR980D20B?to=/bundles/ai-game-visual-asset-studio-suite&utm_source=extension_shotguard";
  uLeft.target = "_blank";
  uLeft.textContent = "4合1工作室套件 ($9.99 · 省33%)";
  const uRight = document.createElement("a");
  uRight.href = "https://287523023qq-hue.github.io/ai-cinematic-skills/#custom-service";
  uRight.target = "_blank";
  uRight.textContent = "定制 / 白标合作";
  upsell.appendChild(uLeft);
  upsell.appendChild(uRight);

  drawer.appendChild(hdr);
  drawer.appendChild(sub);
  drawer.appendChild(promptTa);
  drawer.appendChild(scoreBar);
  drawer.appendChild(findingsEl);
  drawer.appendChild(fixBox);
  drawer.appendChild(tplLbl);
  drawer.appendChild(tplRow);
  drawer.appendChild(upsell);

  shadow.appendChild(drawer);
  shadow.appendChild(pill);

  function render() {
    const val = promptTa.value;
    const res = Core.lintCameraPrompt(val, forceLang || undefined);

    // Update floating pill status
    if (!val.trim()) {
      pillDot.className = "dot";
      pillLabel.textContent = "ShotGuard 运镜体检";
    } else {
      pillDot.className = "dot " + (res.status === "PASS" ? "" : (res.status === "WARN" ? "warn" : "risk"));
      pillLabel.textContent = "ShotGuard · " + res.score + "/100";
    }

    scoreNum.textContent = res.score + "/100";
    scoreNum.style.color = res.status === "PASS" ? "#34d399" : (res.status === "WARN" ? "#fbbf24" : "#f87171");
    scoreBadge.textContent = res.status;
    scoreBadge.className = "badge " + (res.status === "PASS" ? "b-pass" : (res.status === "WARN" ? "b-warn" : "b-risk"));
    countTxt.textContent = res.findings.length ? (res.findings.length + " 项隐患") : "全部通过";

    findingsEl.replaceChildren();
    if (!res.findings.length) {
      const ok = document.createElement("div");
      ok.className = "f-item";
      ok.style.borderColor = "rgba(16,185,129,0.4)";
      ok.textContent = "C01–C06 物理检查全部通过，可以直接点生成。";
      findingsEl.appendChild(ok);
    } else {
      res.findings.forEach((f) => {
        const item = document.createElement("div");
        item.className = "f-item " + (f.severity === "ERROR" ? "err" : (f.severity === "WARN" ? "warn" : ""));
        const top = document.createElement("div");
        top.style.cssText = "display:flex;justify-content:space-between;font-weight:700;margin-bottom:2px;";
        const c = document.createElement("span");
        c.textContent = f.code + " · " + f.severity;
        const p = document.createElement("span");
        p.textContent = "-" + f.deduction;
        top.appendChild(c);
        top.appendChild(p);
        const m = document.createElement("div");
        m.textContent = f.message;
        item.appendChild(top);
        item.appendChild(m);
        findingsEl.appendChild(item);
      });
    }

    const fixed = Core.autoFixPrompt(val, res);
    const fixedRes = Core.lintCameraPrompt(fixed, forceLang || undefined);
    fixTxt.textContent = fixed;
    fixBadge.textContent = fixedRes.score + "/100 " + fixedRes.status;
  }

  function syncFromPage() {
    const el = findBestInput();
    if (el) {
      activeInputEl = el;
      const txt = readInput(el);
      if (txt !== promptTa.value) {
        promptTa.value = txt;
      }
    }
    render();
  }

  pill.addEventListener("click", () => {
    drawerOpen = true;
    pill.style.display = "none";
    drawer.classList.add("open");
    syncFromPage();
  });

  closeBtn.addEventListener("click", () => {
    drawerOpen = false;
    drawer.classList.remove("open");
    pill.style.display = "inline-flex";
  });

  syncBtn.addEventListener("click", syncFromPage);
  langBtn.addEventListener("click", () => {
    forceLang = forceLang === "en" ? "zh" : "en";
    render();
  });
  promptTa.addEventListener("input", render);

  injectBtn.addEventListener("click", () => {
    const fixed = fixTxt.textContent;
    if (!fixed) return;
    navigator.clipboard?.writeText(fixed).catch(() => {});
    const target = findBestInput();
    if (target && writeInput(target, fixed)) {
      promptTa.value = fixed;
      render();
      injectBtn.textContent = "已填入并复制 ✓";
      setTimeout(() => { injectBtn.textContent = "修复并填入页面"; }, 1600);
    } else {
      injectBtn.textContent = "已复制到剪贴板 ✓";
      setTimeout(() => { injectBtn.textContent = "修复并填入页面"; }, 1600);
    }
  });

  copyBtn.addEventListener("click", () => {
    const fixed = fixTxt.textContent;
    if (!fixed) return;
    navigator.clipboard?.writeText(fixed).then(() => {
      copyBtn.textContent = "已复制 ✓";
      setTimeout(() => { copyBtn.textContent = "仅复制"; }, 1400);
    }).catch(() => {});
  });

  // Live listen to host inputs to update pill badge unobtrusively
  let timer = null;
  function onHostInput(ev) {
    if (!isCandidateInput(ev.target)) return;
    activeInputEl = ev.target;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const txt = readInput(activeInputEl);
      if (drawerOpen) {
        promptTa.value = txt;
      } else {
        if (!txt.trim()) {
          pillDot.className = "dot";
          pillLabel.textContent = "ShotGuard 运镜体检";
        } else {
          const r = Core.lintCameraPrompt(txt);
          pillDot.className = "dot " + (r.status === "PASS" ? "" : (r.status === "WARN" ? "warn" : "risk"));
          pillLabel.textContent = "ShotGuard · " + r.score + "/100";
        }
      }
      if (drawerOpen) render();
    }, 180);
  }

  document.addEventListener("focusin", onHostInput, true);
  document.addEventListener("input", onHostInput, true);
  render();
})();
