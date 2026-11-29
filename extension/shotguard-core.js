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
