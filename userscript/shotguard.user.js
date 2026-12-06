// ==UserScript==
// @name         ShotGuard — AI Video Prompt Copilot (Kling / Jimeng / Runway / Veo / Sora / Hailuo)
// @name:zh-CN   ShotGuard — 可灵/即梦/Runway/Veo/海螺 防废片运镜体检与一键改写插件
// @namespace    https://github.com/287523023qq-hue/camera-prompt-quickcheck
// @homepageURL  https://287523023qq-hue.github.io/ai-cinematic-skills/
// @supportURL   https://github.com/287523023qq-hue/camera-prompt-quickcheck/issues
// @version      1.3.0
// @description  5ms deterministic camera physics linter + 1-click safe rewrite directly inside Kling, Jimeng, Runway, Sora, Veo, Hailuo, Wan, PixVerse, ChatGPT & Claude.
// @author       Guopeng (creator-980)
// @match        https://app.klingai.com/*
// @match        https://klingai.com/*
// @match        https://*.klingai.com/*
// @match        https://klingai.kuaishou.com/*
// @match        https://jimeng.jianying.com/*
// @match        https://dreamina.capcut.com/*
// @match        https://app.runwayml.com/*
// @match        https://sora.com/*
// @match        https://sora.chatgpt.com/*
// @match        https://labs.google/*
// @match        https://gemini.google.com/*
// @match        https://hailuoai.video/*
// @match        https://hailuoai.com/*
// @match        https://wan.video/*
// @match        https://app.pixverse.ai/*
// @match        https://pika.art/*
// @match        https://chatgpt.com/*
// @match        https://claude.ai/*
// @grant        none
// @license      MIT
// ==/UserScript==


/**
 * ShotGuard Core Engine — 确定性 AI 视频运镜物理体检与一键改写核心模块
 * 与 Python CLI (lint_camera_prompt.py) 保持 C01–C06 规则完全一致，无外部依赖。
 */
(function (root) {
  "use strict";

  const PRIMARY_MECHANISM = [
    /\bdolly(?:\s+(?:in|out|forward|back|left|right))?\b/i,
    /\bpush(?:es|ing)?\s+in\b/i,
    /\bpull(?:s|ing)?\s+(?:back|out|away)\b/i,
    /\btruck(?:s|ing)?\s+(?:left|right|laterally)?\b/i,
    /\btrack(?:s|ing)?\s+(?:alongside|behind|ahead|with|shot)?\b/i,
    /\bpan(?:s|ning)?\s+(?:left|right|across)?\b/i,
    /\btilt(?:s|ing)?\s+(?:up|down)?\b/i,
    /\bpedestal\s+(?:up|down)\b/i,
    /\bcrane\s+(?:up|down)\b/i,
    /\borbit(?:s|ing)?\b/i,
    /\barc\s+(?:around|left|right)\b/i,
    /\brack\s+focus\b/i,
    /\bstatic\s+(?:camera|shot|tripod|frame)\b/i,
    /\blocked[- ]off\s+(?:camera|tripod|shot)\b/i,
    /\bwhip\s+pan\b/i,
    /推镜|拉镜|横移|摇镜|升降|环绕|固定机位|跟拍|甩镜|拉焦|眩晕变焦/
  ];

  const PACE_CURVE = [
    /\b(?:slow(?:ly)?|steady|steadily|smooth(?:ly)?|measured|gentle|gently|constant|gradual(?:ly)?|even(?:ly)?)\b/i,
    /\b(?:decelerat(?:e|es|ing)|accelerat(?:e|es|ing)|ease(?:s)?\s+(?:in|out))\b/i,
    /\b\d+(?:\.\d+)?\s*(?:m|meter|meters|ft|deg|degrees|%|s|sec|seconds)\b/i,
    /缓慢|匀速|平稳|轻柔|减速|缓停|柔和/
  ];

  const FLUFF = [
    /\bcinematic\b/ig,
    /\bepic\b/ig,
    /\bamazing\b/ig,
    /\bstunning\b/ig,
    /\bdynamic\b/ig,
    /\bmovie[- ]?(?:like|quality|style)\b/ig,
    /\bmasterpiece\b/ig,
    /\bultra[- ]?realistic\b/ig,
    /\b8k\b/ig,
    /电影感|大片感|震撼|史诗级|高级感/g
  ];

  const ANCHOR = [
    /\bkeep(?:ing)?\s+(?:the\s+)?(?:subject|character|face|eyes|product|horizon)\b/i,
    /\bcentered\b/i,
    /\block(?:ed)?\s+(?:horizon|focus|eye[- ]line|center|centerpiece)\b/i,
    /\blevel\s+horizon\b/i,
    /\bfrom\s+(?:wide|medium|close[- ]up|establishing|low[- ]angle|eye[- ]level|over[- ]the[- ]shoulder)\b/i,
    /\bstart(?:s|ing)?\s+(?:on|at|with|from)\b/i,
    /保持水平|视线锁定|主体居中|居中|起幅|中景起幅|特写起幅|全景起幅/
  ];

  const SETTLE = [
    /\bsettl(?:e|es|ing)\s+(?:into|on|to)\b/i,
    /\bend(?:s|ing)?\s+(?:on|with|in|at)\b/i,
    /\bcome(?:s)?\s+to\s+(?:a\s+)?rest\b/i,
    /\bhold(?:s|ing)?\s+(?:steady|for)\b/i,
    /\breveal(?:s|ing)?\b/i,
    /\bterminat(?:e|es|ing)\b/i,
    /\bland(?:s|ing)?\s+(?:on|at)\b/i,
    /落幅|定格|停稳|停住|揭示|收束/
  ];

  function matchAny(text, patterns) {
    const hits = [];
    for (const p of patterns) {
      const flags = p.flags.includes("g") ? p.flags : p.flags + "g";
      const rx = new RegExp(p.source, flags);
      const m = text.match(rx);
      if (m) hits.push(...m);
    }
    return hits;
  }

  function detectZh(text) {
    const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
    return cjk >= 2;
  }

  function lintCameraPrompt(prompt, lang) {
    const cleaned = String(prompt || "").trim().replace(/\s+/g, " ");
    const zh = lang ? lang === "zh" : detectZh(cleaned);
    if (!cleaned) {
      return {
        score: 0,
        status: "HIGH_RISK",
        findings: [{
          code: "C00",
          severity: "ERROR",
          deduction: 100,
          message: zh ? "提示词为空，请先输入或选中视频输入框。" : "Empty prompt supplied.",
          fix: zh ? "写入起幅景别、物理推拉摇移与停稳落点。" : "Describe start framing, physical camera rig motion, and end settle."
        }]
      };
    }

    const findings = [];
    let score = 100;

    const mechHits = matchAny(cleaned, PRIMARY_MECHANISM);
    if (!mechHits.length) {
      findings.push({
        code: "C01",
        severity: "ERROR",
        deduction: 30,
        message: zh ? "缺少明确物理运镜机制（如 dolly in / 推镜 / 横移 / 环绕 / 固定机位）。" : "No explicit physical camera mechanism (dolly in, truck, pan, orbit, locked tripod).",
        fix: zh ? "开头写明 '沿光轴缓慢推镜' 或 'Slow dolly in'。" : "Start with 'Slow steady dolly in' or 'Steady lateral truck left'."
      });
      score -= 30;
    }

    const hasZoom = /\bzoom(?:s|ing)?\s*(?:in|out)?\b|变焦/i.test(cleaned);
    const hasDollyZoom = /\bdolly[- ]zoom\b|\bvertigo\b|希区柯克|眩晕变焦/i.test(cleaned);
    if (hasZoom && !hasDollyZoom && !/\boptical\s+zoom\b|\bfocal\s+length\b|\bstationary\s+tripod\b|固定三脚架/i.test(cleaned)) {
      findings.push({
        code: "C02",
        severity: "WARN",
        deduction: 20,
        message: zh ? "裸写 zoom / 变焦 易触发扁平 2D 裁切放大，丢失空间透视。" : "Raw 'zoom' often triggers flat 2D digital scaling instead of 3D parallax.",
        fix: zh ? "改用 '缓慢匀速推镜 (slow steady dolly in)'。" : "Replace 'zoom in' with 'slow steady dolly in'."
      });
      score -= 20;
    }

    const axisGroups = {
      dolly_depth: /\bdolly\b|\bpush(?:es|ing)?\s+in\b|\bpull(?:s|ing)?\s+(?:back|out)\b|推镜|拉镜/i.test(cleaned),
      pan_yaw: /\bpan(?:s|ning)?\b|摇镜/i.test(cleaned),
      tilt_pitch: /\btilt(?:s|ing)?\b/i.test(cleaned),
      orbit_arc: /\borbit(?:s|ing)?\b|\barc\b|环绕/i.test(cleaned),
      truck_lateral: /\btruck(?:s|ing)?\b|横移/i.test(cleaned),
      pedestal_elev: /\bpedestal\b|\bcrane\b|升降/i.test(cleaned)
    };
    const activeAxes = Object.keys(axisGroups).filter((k) => axisGroups[k]);
    if (hasZoom && axisGroups.dolly_depth && !hasDollyZoom) {
      findings.push({
        code: "C03",
        severity: "ERROR",
        deduction: 25,
        message: zh ? "推镜与变焦冲突：未标明眩晕变焦会导致背景橡皮筋式扭曲。" : "Dolly + Zoom collision without 'dolly-zoom vertigo' warps backgrounds.",
        fix: zh ? "去掉冗余变焦，保留单一物理推镜。" : "Remove raw 'zoom' when dollying physically."
      });
      score -= 25;
    } else if (activeAxes.length >= 3) {
      findings.push({
        code: "C03",
        severity: "WARN",
        deduction: 20,
        message: zh ? "单镜塞入 3 个以上运镜方向轴，容易撕裂建筑和人脸。" : "3+ competing camera axes (" + activeAxes.join(", ") + ") risk warping.",
        fix: zh ? "精简为 1 个主运动机制。" : "Keep 1 primary camera mechanism."
      });
      score -= 20;
    }

    const fluffHits = matchAny(cleaned, FLUFF);
    const paceHits = matchAny(cleaned, PACE_CURVE);
    if (fluffHits.length && !paceHits.length) {
      findings.push({
        code: "C04",
        severity: "WARN",
        deduction: 15,
        message: zh ? "含空洞形容词（电影感/epic/dynamic）但缺明确速度曲线。" : "Qualitative fluff (" + Array.from(new Set(fluffHits)).join(", ") + ") lacks pacing.",
        fix: zh ? "加上 '缓慢匀速、末段平稳减速'。" : "Add pace & curve like 'slow steady pace, easing smoothly'."
      });
      score -= 15;
    } else if (!paceHits.length && mechHits.length && !/\bstatic\b|\blocked\b|固定/i.test(cleaned)) {
      findings.push({
        code: "C04",
        severity: "INFO",
        deduction: 10,
        message: zh ? "未限定运镜速度曲线，模型可能中段突然加速。" : "Speed curve unspecified (generator may spike mid-clip).",
        fix: zh ? "补充 '缓慢匀速' 或 'steady measured pace'。" : "Specify 'at a steady measured pace'."
      });
      score -= 10;
    }

    if (!matchAny(cleaned, ANCHOR).length) {
      findings.push({
        code: "C05",
        severity: "WARN",
        deduction: 15,
        message: zh ? "缺起幅景别与地平线/主体居中锁定。" : "Missing start shot size & horizon/subject lock.",
        fix: zh ? "开头加 '中景起幅保持水平并主体居中'。" : "Start with 'Starting from a medium wide shot, keeping horizon level and subject centered'."
      });
      score -= 15;
    }

    if (!matchAny(cleaned, SETTLE).length) {
      findings.push({
        code: "C06",
        severity: "INFO",
        deduction: 10,
        message: zh ? "缺结尾落幅定格，尾帧最后 1 秒容易飘走。" : "Missing end-frame settle/hold.",
        fix: zh ? "结尾加 '最终平稳减速并落幅定格停稳'。" : "Append ', easing smoothly into a close-up and holding steady'."
      });
      score -= 10;
    }

    const bounded = Math.max(0, Math.min(100, score));
    return {
      score: bounded,
      status: bounded >= 85 ? "PASS" : (bounded >= 60 ? "WARN" : "HIGH_RISK"),
      findings
    };
  }

  function autoFixPrompt(raw, res) {
    const cleaned = String(raw || "").trim().replace(/\s+/g, " ");
    const isZh = detectZh(cleaned);
    if (!cleaned) {
      return isZh
        ? "中景起幅保持水平并主体居中，沿光轴缓慢匀速推进，保持人物五官稳定与背景连续，最终平稳减速并落幅定格停稳。"
        : "Starting from a medium wide shot, keeping horizon level and subject centered, slow steady dolly in at a measured pace, easing gently into an eye-level close-up and holding steady.";
    }
    const check = res || lintCameraPrompt(cleaned);
    if (!check.findings.length) return cleaned;

    let out = cleaned;
    for (const p of FLUFF) out = out.replace(p, "");
    out = out.replace(/\b4k\b/ig, "").replace(/\s*,\s*,+/g, ",").replace(/，\s*，+/g, "，").replace(/^[,\s，、.。]+|[,\s，、]+$/g, "");

    const hasDollyZoom = /\bdolly[- ]zoom\b|\bvertigo\b|希区柯克|眩晕变焦/i.test(out);
    if (!hasDollyZoom && /\bzoom(?:s|ing)?\s*(?:in|out)?\b|变焦/i.test(out)) {
      if (/\bdolly\b|\bpush(?:es|ing)?\s+in\b|\bpull(?:s|ing)?\s+(?:back|out)\b|推镜|拉镜/i.test(out)) {
        out = out.replace(/,?\s*(?:while\s+)?zoom(?:s|ing)?\s*(?:in|out)?/ig, "").replace(/，?\s*(?:同时)?变焦(?:放大|缩小)?/g, "");
      } else {
        out = out
          .replace(/\bzoom(?:s|ing)?\s+in\b/ig, "slow steady dolly in at a measured pace")
          .replace(/\bzoom(?:s|ing)?\s+out\b/ig, "slow steady pull back at a measured pace")
          .replace(/\bzoom(?:s|ing)?\b/ig, "slow steady dolly in at a measured pace")
          .replace(/变焦/g, "缓慢匀速推镜");
      }
    }

    out = out.replace(/,?\s*(?:and\s+)?tilting\s+(?:up|down)\b/ig, "")
      .replace(/,?\s*(?:and\s+)?pedestal\s+(?:up|down)\b/ig, "")
      .replace(/^[,\s，]+|[,\s，]+$/g, "");

    if (!matchAny(out, PRIMARY_MECHANISM).length) {
      out = isZh
        ? ("沿光轴缓慢匀速推镜，" + out)
        : ("Slow steady dolly in at a measured pace on " + out.charAt(0).toLowerCase() + out.slice(1));
    }
    if (!matchAny(out, PACE_CURVE).length && !/\bstatic\b|\blocked\b|固定/i.test(out)) {
      out = isZh ? (out.replace(/[，,]+$/, "") + "，保持匀速平滑运动") : (out.replace(/[.,]+$/, "") + " at a steady measured pace");
    }
    if (!matchAny(out, ANCHOR).length) {
      out = isZh
        ? ("中景起幅保持水平并主体居中，" + out)
        : ("Starting from a medium wide shot, keeping horizon level and subject centered, " + out.charAt(0).toLowerCase() + out.slice(1));
    }
    if (!matchAny(out, SETTLE).length) {
      out = out.replace(/[.,，。]+$/, "") + (isZh ? "，最终平稳减速并落幅定格停稳。" : ", easing gently into an eye-level close-up and holding steady.");
    }

    return out.replace(/\s*,\s*,+/g, ",").replace(/，\s*，+/g, "，").replace(/,\s*\./g, ".").replace(/\s{2,}/g, " ").trim();
  }

  const TEMPLATES = [
    {
      id: "dolly_i2v",
      labelZh: "图生视频·人物推镜",
      labelEn: "I2V Character Push-In",
      zh: "保持首帧参考图人物外貌、服装与场景完全不变。相机从当前中景起幅保持水平并主体居中，沿光轴缓慢匀速向前推镜，5秒内平滑收紧并在末段减速停稳在人物双眼近景；前景产生轻微视差，背景光线连续不闪烁。",
      en: "Preserve exact character appearance, outfit, and scene style from reference image. Starting from an eye-level medium shot with horizon locked and subject centered, perform a slow steady dolly-in along the optical axis over 5 seconds, gently decelerating to hold steady on a sharp close-up of the eyes with continuous background lighting."
    },
    {
      id: "truck_parallax",
      labelZh: "横移建构视差",
      labelEn: "Lateral Parallax Truck",
      zh: "相机从远景起幅保持地平线水平，平稳匀速水平向左横移（truck left），持续6秒并在终点稳稳停住；主体居中稳定行进，近前景物体快速从边缘掠过形成强空间视差，背景建筑线条保持连续稳定。",
      en: "Starting from a wide shot with level horizon and centered subject, perform a steady lateral truck left over 6 seconds, settling cleanly on the final frame. Crisp foreground parallax occlusion moves smoothly across edges while background architecture remains rigid and distortion-free."
    },
    {
      id: "rack_focus",
      labelZh: "三脚架零抖动拉焦",
      labelEn: "Locked Rack Focus",
      zh: "固定机位三脚架完全不动。焦点在3秒内从前景人物清晰双眼平滑拉焦转移至后景桌上的关键物品，前景柔化虚焦，物品细节最终锐利清晰，光线与构图全程稳定并停稳保持1秒。",
      en: "Locked tripod with zero camera movement. Perform a smooth 3-second rack focus from the foreground subject's eyes onto the key object on the background table, keeping framing, scale, and lighting completely rigid while settling sharply on the target."
    },
    {
      id: "char_master",
      labelZh: "角色不换脸母版锁",
      labelEn: "Character Master Sheet",
      zh: "全身正面站姿，双手自然微离身体两侧，中性放松神情且双唇轻闭；平柔均匀的影棚白光，纯净浅灰色无缝背景，禁止戏剧化强阴影遮脸，严格保持面部特征、发饰与服装材质颜色不变，无文字无水印。",
      en: "Full body, front view, neutral relaxed expression, arms slightly away from sides, even soft studio lighting, plain light gray seamless background, strict facial/outfit/palette preservation across angles, no dramatic face shadows, no text, no watermark."
    }
  ];

  root.ShotGuardCore = {
    lintCameraPrompt,
    autoFixPrompt,
    TEMPLATES,
    detectZh
  };
})(typeof globalThis !== "undefined" ? globalThis : window);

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
  uLeft.href = "https://287523023qq-hue.github.io/ai-cinematic-skills/camera-movements-library.html";
  uLeft.target = "_blank";
  uLeft.textContent = "40+ 电影运镜词库";
  const uRight = document.createElement("a");
  uRight.href = "https://287523023qq-hue.github.io/ai-cinematic-skills/character-consistency-generator.html";
  uRight.target = "_blank";
  uRight.textContent = "角色三视图锁脸工具";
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
