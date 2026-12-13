#!/usr/bin/env python3
"""ShotGuard MCP Server — Zero-dependency stdio Model Context Protocol (MCP) server
for AI video camera physics linting, 1-click Motion Contract rewriting, verified cinema
camera movement search, and AI character consistency lock sheet generation.

Supports Kling AI, Jimeng/Dreamina, Runway Gen-4, OpenAI Sora, Google Veo 3 & Hailuo.
Runs 100% locally with Python 3 stdlib only (no external packages, no API keys, no telemetry).
"""
from __future__ import annotations

import json
import re
import sys
from typing import Any

SERVER_NAME = "shotguard-mcp"
SERVER_VERSION = "1.4.0"
PROTOCOL_VERSION = "2025-03-26"

# ── Deterministic 10-Rule Camera Physics Engine (C01–C10) ─────────────

_MECH_RE = [
    re.compile(r"\bdolly(?:\s+(?:in|out|forward|back|left|right))?\b", re.I),
    re.compile(r"\bpush(?:es|ing)?\s+in\b", re.I),
    re.compile(r"\bpull(?:s|ing)?\s+(?:back|out|away)\b", re.I),
    re.compile(r"\btruck(?:s|ing)?\s+(?:left|right|laterally)?\b", re.I),
    re.compile(r"\btrack(?:s|ing)?\s+(?:alongside|behind|ahead|with|shot)?\b", re.I),
    re.compile(r"\bpan(?:s|ning)?\s+(?:left|right|across)?\b", re.I),
    re.compile(r"\btilt(?:s|ing)?\s+(?:up|down)?\b", re.I),
    re.compile(r"\bpedestal\s+(?:up|down)\b", re.I),
    re.compile(r"\bcrane\s+(?:up|down)\b", re.I),
    re.compile(r"\borbit(?:s|ing)?\b", re.I),
    re.compile(r"\barc(?:\s+(?:around|left|right))?\b|\b\d+[- ]degree\s+arc\b", re.I),
    re.compile(r"\brack\s+focus\b", re.I),
    re.compile(r"\bstatic\s+(?:camera|shot|tripod|frame)\b", re.I),
    re.compile(r"\blocked[- ]off\s+(?:camera|tripod|shot)\b|\blocked\s+tripod\b", re.I),
    re.compile(r"推镜|推进|轻推|拉镜|拉远|横移|平移|摇镜|升降|环绕|绕行|固定机位|三脚架|跟拍|甩镜|拉焦|眩晕变焦|俯冲"),
]

_PACE_RE = [
    re.compile(r"\b(?:slow(?:ly)?|steady|steadily|smooth(?:ly)?|measured|gentle|gently|constant|gradual(?:ly)?|even(?:ly)?|decelerat|ease)\b", re.I),
    re.compile(r"\b\d+(?:\.\d+)?\s*(?:s|sec|seconds|秒|度|deg)\b", re.I),
    re.compile(r"缓慢|匀速|平稳|轻柔|减速|缓停|柔和|慢速|平滑"),
]

_FLUFF_RE = [
    re.compile(r"\b(?:cinematic|epic|amazing|stunning|dynamic|masterpiece|ultra[- ]?realistic|8k|4k|best\s+quality)\b", re.I),
    re.compile(r"电影感|电影级质感|大片感|大片质感|大片|动态|震撼|史诗级|高级感|极致细节|超高清|8K|4K"),
]

_VAGUE_RE = [
    re.compile(r"炫酷运镜|炫酷转场|随意移动|酷炫|自由运镜|随机移动|花式运镜"),
    re.compile(r"\b(?:cool\s+camera|random\s+movement|awesome\s+transition|wild\s+camera)\b", re.I),
]

_ANCHOR_RE = [
    re.compile(r"\b(?:centered|center\b|level\s+horizon|locked\s+horizon|starting\s+from|medium\s+shot|wide\s+shot|close[- ]up|eye[- ]level|locked\s+tripod)\b", re.I),
    re.compile(r"保持水平|地平线水平|主体居中|居中|起幅|中景|全景|近景|特写|眼平|固定高度|固定机位"),
]

_SETTLE_RE = [
    re.compile(r"\b(?:settl(?:e|es|ing)|hold(?:s|ing)?\s+(?:steady|sharp|cleanly)|resting\s+steadily|come(?:s)?\s+to\s+a\s+rest|easing\s+(?:into|gently)|landing\s+on)\b", re.I),
    re.compile(r"落幅|定格|停稳|停住|制动|收束|最终.*清晰"),
]

_I2V_LOCK_RE = [
    re.compile(r"\b(?:preserve|exact\s+(?:character|appearance|product)|reference\s+(?:image|frame)|appearance\s+unchanged|consistent)\b", re.I),
    re.compile(r"保持首帧|参考图|外貌.*不变|外貌一致|人物.*不变|服装.*一致|特征.*一致|保持.*稳定"),
]

_ENV_RESP_RE = [
    re.compile(r"\b(?:parallax|lighting\s+continuous|continuous\s+(?:lighting|background)|background.*rigid|non[- ]flickering|without\s+flicker|bokeh|distortion[- ]free)\b", re.I),
    re.compile(r"视差|背景.*连续|光线.*连续|不闪烁|无跳变|虚化|无变形|不扭曲"),
]


def _detect_zh(text: str) -> bool:
    return len(re.findall(r"[\u4e00-\u9fff]", text or "")) >= 2


def _match_any(text: str, patterns: list[re.Pattern[str]]) -> list[str]:
    hits: list[str] = []
    for p in patterns:
        hits.extend(m.group(0) for m in p.finditer(text))
    return list(dict.fromkeys(hits))


def lint_camera_prompt(prompt: str, i2v: bool = True, lang: str = "auto") -> dict[str, Any]:
    text = re.sub(r"\s+", " ", str(prompt or "")).strip()
    zh = (lang == "zh") if lang in ("zh", "en") else _detect_zh(text)
    if not text:
        return {"score": 0, "status": "HIGH_RISK", "findings": [{"code": "C00", "severity": "ERROR", "deduction": 100, "message": "Empty prompt."}]}

    score = 100
    findings: list[dict[str, Any]] = []

    mech_hits = _match_any(text, _MECH_RE)
    if not mech_hits:
        score -= 28
        findings.append({
            "code": "C01", "severity": "ERROR", "deduction": 28,
            "message": "缺少明确物理运镜机制" if zh else "Missing explicit physical camera rig mechanism.",
            "fix": "指定单一物理运动，如沿光轴缓慢匀速推进。" if zh else "Specify 1 rig motion like 'slow steady dolly-in along the optical axis'.",
        })

    has_zoom = bool(re.search(r"\bzoom(?:\s+(?:in|out))?\b|变焦|放大|拉近镜头", text, re.I))
    has_vertigo = bool(re.search(r"\bdolly[- ]zoom\b|\bvertigo\b|希区柯克|眩晕变焦", text, re.I))
    if has_zoom and not has_vertigo and not re.search(r"固定三脚架|光学变焦|optical\s+zoom|stationary\s+tripod", text, re.I):
        score -= 18
        findings.append({
            "code": "C02", "severity": "WARN", "deduction": 18,
            "message": "裸写变焦/放大易触发 2D 扁平裁切" if zh else "Raw 'zoom' often triggers flat 2D scaling instead of 3D parallax.",
            "fix": "改为物理机位推进（slow steady dolly-in）。" if zh else "Replace 'zoom in' with 'slow steady dolly-in'.",
        })

    axes = sum(bool(re.search(p, text, re.I)) for p in [
        r"\bdolly\b|\bpush\s+in\b|\bpull\s+back\b|推镜|推进|轻推|拉镜|拉远",
        r"\bpan\b|摇镜",
        r"\btilt\b|向上摇|向下摇",
        r"\borbit\b|\barc\b|环绕|绕行",
        r"\btruck\b|横移|平移",
        r"\bpedestal\b|\bcrane\b|升降|俯冲",
    ])
    if (has_zoom and re.search(r"\bdolly\b|\bpush\s+in\b|\bpull\s+back\b|推镜|推进|拉镜", text, re.I) and not has_vertigo) or axes >= 3:
        score -= 22
        findings.append({
            "code": "C03", "severity": "ERROR", "deduction": 22,
            "message": "多轴运镜冲突或推镜+变焦打架" if zh else "Competing camera axes or dolly+zoom collision warps geometry.",
            "fix": "单个 5 秒镜头仅保留 1 个主运动轴。" if zh else "Commit to 1 primary camera axis per 5-second shot.",
        })

    fluff_hits = _match_any(text, _FLUFF_RE)
    pace_hits = _match_any(text, _PACE_RE)
    if fluff_hits and not pace_hits:
        score -= 15
        findings.append({
            "code": "C04", "severity": "WARN", "deduction": 15,
            "message": f"含空洞词({', '.join(fluff_hits[:4])})且缺速度曲线" if zh else f"Qualitative fluff ({', '.join(fluff_hits[:4])}) lacks speed pacing.",
            "fix": "删掉形容词堆砌，补明确匀速曲线与时长。" if zh else "Remove fluff and add 'at a slow steady pace over 5 seconds'.",
        })
    elif not pace_hits and mech_hits and not re.search(r"固定机位|三脚架|static|locked", text, re.I):
        score -= 10
        findings.append({
            "code": "C04", "severity": "INFO", "deduction": 10,
            "message": "未限定速度曲线，中段易加速" if zh else "Unspecified speed curve may spike mid-clip.",
            "fix": "补充缓慢匀速与时长。" if zh else "Specify 'at a steady measured pace over 5 seconds'.",
        })

    if not _match_any(text, _ANCHOR_RE):
        score -= 14
        findings.append({
            "code": "C05", "severity": "WARN", "deduction": 14,
            "message": "缺少起幅景别与地平线/主体居中锚定" if zh else "Missing start framing & level horizon / subject lock.",
            "fix": "开头加中景起幅保持地平线水平且主体居中。" if zh else "Open with 'Starting from an eye-level medium shot with level horizon and centered subject'.",
        })

    if not _match_any(text, _SETTLE_RE):
        score -= 10
        findings.append({
            "code": "C06", "severity": "INFO", "deduction": 10,
            "message": "缺结尾落幅停稳指令" if zh else "Missing terminal settle/hold on final second.",
            "fix": "结尾加末段平稳减速并落幅定格停稳。" if zh else "End with 'easing smoothly to hold steady on the close-up'.",
        })

    if i2v and not _match_any(text, _I2V_LOCK_RE):
        score -= 10
        findings.append({
            "code": "C07", "severity": "WARN", "deduction": 10,
            "message": "图生视频缺少首帧外观锁定" if zh else "Missing Image-to-Video reference identity lock.",
            "fix": "句首加保持首帧参考图人物外貌、服装与场景完全不变。" if zh else "Prepend 'Preserve exact character appearance, outfit, and scene style from the reference frame.'.",
        })

    if not _match_any(text, _ENV_RESP_RE):
        score -= 8
        findings.append({
            "code": "C08", "severity": "INFO", "deduction": 8,
            "message": "缺环境物理响应约束（视差与光线连续）" if zh else "Missing foreground parallax & non-flickering backdrop constraint.",
            "fix": "补充前景轻微视差与背景光线连续不闪烁。" if zh else "Specify 'subtle foreground parallax and continuous non-flickering background lighting'.",
        })

    if re.search(r"先.+然后.+再", text) or len(re.findall(r"\b(?:then|next|after\s+that|finally)\b", text, re.I)) >= 2:
        score -= 15
        findings.append({
            "code": "C09", "severity": "ERROR", "deduction": 15,
            "message": "单镜头动作叠罗汉" if zh else "Too many sequential beats crammed into one 5s shot.",
            "fix": "1 个镜头只留 1 个核心微动作。" if zh else "Keep 1 core beat per 5s shot.",
        })

    vague_hits = _match_any(text, _VAGUE_RE)
    if vague_hits:
        score -= 12
        findings.append({
            "code": "C10", "severity": "WARN", "deduction": 12,
            "message": f"含模糊失控词({', '.join(vague_hits)})" if zh else f"Vague uncontrollable phrase ({', '.join(vague_hits)}).",
            "fix": "替换为明确机位方向与物理轨迹。" if zh else "Replace with an explicit camera direction.",
        })

    bounded = max(0, min(100, score))
    return {
        "score": bounded,
        "status": "PASS" if bounded >= 85 else ("WARN" if bounded >= 60 else "HIGH_RISK"),
        "findings": findings,
    }


def rewrite_camera_prompt(prompt: str, platform: str = "kling", i2v: bool = True, lang: str = "auto") -> dict[str, Any]:
    raw = re.sub(r"\s+", " ", str(prompt or "")).strip()
    zh = (lang == "zh") if lang in ("zh", "en") else _detect_zh(raw)
    before = lint_camera_prompt(raw, i2v=i2v, lang="zh" if zh else "en")

    core = raw
    for p in _FLUFF_RE + _VAGUE_RE:
        core = p.sub("", core)

    if zh:
        core = re.sub(r"镜头一边[^，,。]*一边(?:环绕)?", "", core)
        core = re.sub(r"(?:俯冲|拉远|拉近|推进|推镜|横移|平移|环绕|绕行|摇镜|向上摇镜|向下摇镜|变焦|放大|镜头|同时|跟踪)", "", core)
        core = re.sub(r"先([^，,。]+?)(?:然后|接着|再|最后)[^。]*", r"\1", core)
        core = re.sub(r"[，,、\s]{2,}", "，", core).strip("，,、.。 ") or "画面主体保持自然微动作"
        lock = "保持首帧参考图人物外貌、服装材质与环境风格完全不变。" if i2v else ""
        rewritten = (
            f"{lock}中景起幅保持地平线水平且主体居中，相机沿光轴缓慢匀速向前推进（单一物理运镜，无多余轴向切换），"
            f"持续5秒聚焦呈现：{core}。主体仅做轻量连贯微动作，前景产生自然轻微视差，背景结构与光线全程连续无跳变不闪烁，"
            "末段平稳减速并在核心近景落幅定格停稳。"
        )
    else:
        core = re.sub(r"\b(?:zoom(?:s|ing)?\s*(?:in|out)?|orbit(?:s|ing)?|pan(?:s|ning)?|tilt(?:s|ing)?|dolly(?:\s+(?:in|out))?|shot\s+of|camera\s+moves?)\b", "", core, flags=re.I)
        core = re.sub(r"\b(?:and\s+then|then|finally)[^.]*", "", core, flags=re.I)
        core = re.sub(r"\s*,\s*,+", ",", core).strip(" ,.;")
        core = re.sub(r"\s{2,}", " ", core) or "the main subject with subtle natural motion"
        lock = "Preserve exact character appearance, outfit, lighting, and scene style from the reference frame. " if i2v else ""
        rewritten = (
            f"{lock}Starting from an eye-level medium shot with a level horizon and centered subject, "
            f"perform a single slow steady dolly-in along the optical axis over 5 seconds focusing on {core}. "
            "Keep subject movement subtle and natural, maintain crisp foreground parallax and continuous non-flickering background lighting, "
            "easing smoothly to hold steady on a sharp close-up."
        )

    after = lint_camera_prompt(rewritten, i2v=i2v, lang="zh" if zh else "en")
    return {
        "platform": platform,
        "before_score": before["score"],
        "after_score": after["score"],
        "after_status": after["status"],
        "rewritten_prompt": rewritten,
        "web_studio": "https://287523023qq-hue.github.io/ai-cinematic-skills/",
    }


CAMERA_LIBRARY = [
    {"id": "01", "category": "dolly", "name": "Slow Optical Dolly-In / 光轴缓推", "en": "Preserve exact appearance from reference frame. Starting from an eye-level medium shot with level horizon and centered subject, perform a slow steady dolly-in along the optical axis over 5 seconds into an eye-level close-up; subtle micro-expression only, continuous non-flickering lighting, easing gently to hold steady.", "zh": "保持首帧参考图人物外貌、服装与场景完全不变。中景起幅保持地平线水平且主体居中，相机沿光轴缓慢匀速向前推进5秒至眼平特写；仅保留微弱呼吸与眼神波动，背景光线连续不闪烁，末段平稳减速定格停稳。"},
    {"id": "02", "category": "dolly", "name": "Slow Pull-Back Reveal / 缓慢拉远交代环境", "en": "Starting from a centered close-up with level horizon, perform a slow steady dolly-out along the optical axis over 5 seconds to reveal the wide surrounding space; subject shrinks cleanly while remaining sharp, continuous architecture and light, easing gently to rest.", "zh": "保持首帧人物与场景一致。从主体近景起幅保持水平，相机沿光轴缓慢匀速向后拉远5秒展开宽阔全景；主体逐渐变小但轮廓清晰，环境结构与光线连贯，末段平稳缓停。"},
    {"id": "03", "category": "dolly", "name": "Hitchcock Dolly-Zoom (Vertigo) / 希区柯克眩晕变焦", "en": "Classic dolly-zoom vertigo effect: keeping centered subject at constant frame scale, camera smoothly dollys backward while optically zooming in so background perspective stretches dramatically behind rigid subject; eases smoothly to stop.", "zh": "经典希区柯克眩晕变焦：主体严格居中不动，相机沿光轴平稳后退的同时反向光学变焦拉近，使主体画面尺度恒定而背景透视强烈拉伸压缩，末段平滑停稳。"},
    {"id": "04", "category": "truck", "name": "Lateral Parallax Truck / 滑轨横移视差", "en": "Starting from a wide establishing shot with level horizon, perform a steady 6-second lateral truck left past the centered subject; crisp foreground pillars glide across frame edges creating clear 3D parallax while distant architecture stays rigid, settling cleanly.", "zh": "全景起幅保持地平线水平，相机固定高度与朝向平稳匀速向左横移6秒经过主体；近前景柱体/树叶掠过边缘形成强空间视差，远景建筑刚性连续不变形，末段停稳。"},
    {"id": "05", "category": "truck", "name": "Foreground Occlusion Reveal / 遮挡移出揭示", "en": "Frame opens partially occluded by dark foreground doorway on the left; steady lateral truck right with level horizon clears occlusion smoothly over 2 seconds with strong foreground parallax to reveal centered subject in a medium shot, holding steady.", "zh": "起幅画面左侧被近处深色门框/竹林部分遮挡，地平线水平锁定，相机缓慢匀速向右平移，近前景遮挡2秒内平滑退出画面完整揭示居中主角，末段平稳停稳。"},
    {"id": "06", "category": "orbit", "name": "Restrained 150° Semi-Orbit / 克制半弧环绕", "en": "Preserve exact face and outfit. With centered subject stationary, camera orbits smoothly right along a wide constant-radius 150-degree arc at eye level, always facing subject; fabric sways softly, rigid continuous background parallax, easing smoothly to rest.", "zh": "保持首帧五官与服装一致。主体居中静止不自转，相机保持大半径水平沿弧线缓慢匀速向右绕行约150度始终朝向主体；背景连续透视变化且光线无跳变，末段减速停稳。"},
    {"id": "07", "category": "orbit", "name": "45° E-Commerce Product Hero Arc / 电商45°精品弧线", "en": "Preserve exact product packaging, logo text, and specular texture 100%. Fixed on tabletop center, camera glides along a smooth constant-radius 45-degree arc at 15-degree elevation over 5 seconds; crisp reflections, rigid silhouette, resting steadily.", "zh": "保持首帧产品外包装、文字细节与材质光泽100%不变。产品稳放桌面正中，相机以固定半径与15度俯角沿45度平滑弧线匀速绕拍5秒，柔和棚拍高光自然滑过瓶身，末段停稳。"},
    {"id": "08", "category": "focus", "name": "Locked Tripod Rack Focus / 三脚架前后景拉焦", "en": "Locked tripod with zero camera movement and rigid framing. Perform a smooth 3-second rack focus from foreground subject eyes onto the key object on the background table; foreground softens cleanly while target locks razor-sharp and holds 1s.", "zh": "固定机位三脚架完全静止，构图与尺度全程锁死；焦点在3秒内从前景人物清晰双眼平滑拉焦转移至后景桌上的关键道具，前景柔化虚焦，后景目标锐利清晰并定格1秒。"},
    {"id": "09", "category": "crane", "name": "Crane Up Into High Overview / 摇臂升起转高位俯视", "en": "Starting eye-level medium on subject, camera rises smoothly along a continuous crane arc while tilting gradually downward into a high-angle wide overview revealing the grand environment; coordinated smooth pacing, coming cleanly to rest.", "zh": "从人物眼平中景起幅，相机沿流畅摇臂弧线5秒内缓慢升高并平滑向下调整俯角，落幅于高位俯视全景交代宏大环境，机位与俯角协调连贯停稳。"},
    {"id": "10", "category": "tracking", "name": "Backward Lead Tracking / 倒退等速跟拍", "en": "Facing approaching subject at eye level, camera dollys smoothly backward matching walking speed to maintain constant medium framing for 5 seconds; locked horizon, continuous passing background, easing gently to stop.", "zh": "相机面向迎面走来的主角保持眼平高度与恒定中景距离，以与步速完全一致的速度平稳向后倒退跟拍5秒；主体尺度居中稳定，街景连续后退，末段缓停。"},
    {"id": "11", "category": "aerial", "name": "Ridge-Clear Vertical Drone Rise / 航拍越过前景抬升", "en": "Frame opens occluded by foreground roof/ridge; drone executes a steady straight vertical rise over 5 seconds clearing the edge to unveil sweeping panorama and skyline; strict vertical axis with zero wobble, settling steadily.", "zh": "起幅被近处屋顶/山脊遮挡视野，相机沿垂直轴线平稳匀速抬升5秒越过遮挡边缘，宏大展开后方城市全景与辽阔天际线，末段高位停稳。"},
    {"id": "12", "category": "aerial", "name": "90° Overhead Top-Down Slow Spin / 正上方90°俯拍慢旋", "en": "Overhead 90-degree top-down camera locked at constant altitude above centered geometric subject; camera performs only a slow steady clockwise roll of ~30 degrees around optical axis; rigid geometry, easing cleanly to stop.", "zh": "相机固定于正上方90度绝对垂直俯拍且高度不变，仅围绕画面中心轴缓慢匀速顺时针旋转约30度，地面与构图中心刚性不变形，末段停稳。"},
    {"id": "13", "category": "specialty", "name": "Locked Cinemagraph Stillness / 固定机位人静景动", "en": "Locked tripod with zero camera motion: centered subject stands still and razor-sharp while surrounding crowds, mist, or light trails flow smoothly with subtle motion blur for 5 seconds; rigid architecture, zero flicker.", "zh": "三脚架绝对固定不动：居中主体保持静止与五官锐利，周围人群、薄雾或车流光轨呈丝滑轻微动态模糊流动5秒，建筑刚性不变形。"},
]


def search_camera_movements(query: str = "", category: str = "", lang: str = "both", limit: int = 5) -> dict[str, Any]:
    q = (query or "").strip().lower()
    cat = (category or "").strip().lower()
    results = []
    for item in CAMERA_LIBRARY:
        if cat and item["category"] != cat:
            continue
        blob = f"{item['name']} {item['category']} {item['en']} {item['zh']}".lower()
        if q and q not in blob:
            continue
        entry = {"id": item["id"], "category": item["category"], "name": item["name"]}
        if lang != "zh":
            entry["en"] = item["en"]
        if lang != "en":
            entry["zh"] = item["zh"]
        results.append(entry)
    return {
        "total_matched": len(results),
        "items": results[: max(1, min(20, int(limit or 5)))],
        "full_library_url": "https://287523023qq-hue.github.io/ai-cinematic-skills/camera-movements-library.html",
    }


def generate_character_lock_pack(role: str, face: str, hair: str, outfit: str, style: str = "Realistic 35mm cinema texture") -> dict[str, Any]:
    anchor = f"IMMUTABLE CHARACTER ANCHOR: {role}; Face: {face}; Hair: {hair}; Outfit & Palette: {outfit}."
    return {
        "anchor": anchor,
        "master_portrait_prompt": (
            f"{anchor} Full-body front-facing standing pose, arms slightly away from sides, eye-level framing, "
            f"neutral relaxed expression with lips gently closed. Even soft studio lighting (NO dramatic side shadows), "
            f"plain seamless light-gray background. {style}, no text, no watermark."
        ),
        "turnaround_3view_prompt": (
            f"Strictly preserve 100% facial identity, hair ornaments, outfit layers, and exact accessory count from the attached Master reference image. "
            f"{anchor} 16:9 horizontal orthographic character model sheet showing front view, 90-degree side profile, and back view aligned on identical baselines. "
            f"Even soft studio light, plain light-gray backdrop, {style}, no text labels."
        ),
        "expression_grid_3x3_prompt": (
            f"Use the attached Master portrait as sole identity source; modify ONLY facial muscles and gaze. {anchor} "
            f"Clean 3x3 grid of close-up portraits on plain light-gray backdrop: calm neutral, subtle smirk, startled, restrained tears, "
            f"fierce anger, warm smile, pensive frown, alert side glance, determined resolve. {style}, no text."
        ),
        "i2v_identity_lock_prefix": (
            f"Preserve exact character identity ({role}, {face}, {hair}, {outfit}) from the reference frame with zero facial morphing, "
            "zero outfit palette drift, and exact accessory count preserved throughout the shot."
        ),
        "web_generator_url": "https://287523023qq-hue.github.io/ai-cinematic-skills/character-consistency-generator.html",
    }


# ── MCP Tool Schemas & JSON-RPC 2.0 Stdio Transport ───────────────────

_READONLY_ANNOTATIONS = {
    "readOnlyHint": True,
    "destructiveHint": False,
    "idempotentHint": True,
    "openWorldHint": False,
}

TOOLS = [
    {
        "name": "lint_camera_prompt",
        "title": "Lint AI Video Camera Prompt",
        "description": "Audit an AI video prompt (Kling, Jimeng, Runway, Sora, Veo, Hailuo) against 10 deterministic camera physics rules (C01-C10) in 5ms.",
        "annotations": {**_READONLY_ANNOTATIONS, "title": "Lint AI Video Camera Prompt"},
        "inputSchema": {
            "type": "object",
            "properties": {
                "prompt": {"type": "string", "description": "Raw AI video prompt in English or Chinese."},
                "i2v": {"type": "boolean", "default": True, "description": "Whether Image-to-Video identity lock should be checked."},
                "lang": {"type": "string", "enum": ["auto", "en", "zh"], "default": "auto"},
            },
            "required": ["prompt"],
        },
    },
    {
        "name": "rewrite_camera_prompt",
        "title": "Rewrite Broken Camera Prompt",
        "description": "Rewrite a broken/drifting AI video prompt into a 100/100 6-slot physical Motion Contract ready for Kling, Runway, Sora, Veo, or Jimeng.",
        "annotations": {**_READONLY_ANNOTATIONS, "title": "Rewrite Broken Camera Prompt"},
        "inputSchema": {
            "type": "object",
            "properties": {
                "prompt": {"type": "string", "description": "Raw AI video prompt to fix."},
                "platform": {"type": "string", "default": "kling", "description": "Target platform (kling, runway, sora, veo, jimeng, hailuo)."},
                "i2v": {"type": "boolean", "default": True},
                "lang": {"type": "string", "enum": ["auto", "en", "zh"], "default": "auto"},
            },
            "required": ["prompt"],
        },
    },
    {
        "name": "search_camera_movements",
        "title": "Search Cinema Camera Movements",
        "description": "Search verified bilingual (EN/ZH) cinema camera movement prompt contracts (dolly, truck, orbit, focus, crane, tracking, aerial, specialty).",
        "annotations": {**_READONLY_ANNOTATIONS, "title": "Search Cinema Camera Movements"},
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "default": "", "description": "Keyword filter (e.g., dolly, orbit, rack focus, drone, 推镜, 电商)."},
                "category": {"type": "string", "default": "", "description": "Optional category: dolly, truck, orbit, focus, crane, tracking, aerial, specialty."},
                "lang": {"type": "string", "enum": ["both", "en", "zh"], "default": "both"},
                "limit": {"type": "integer", "default": 5},
            },
        },
    },
    {
        "name": "generate_character_lock_pack",
        "title": "Generate Character Lock Sheet Pack",
        "description": "Generate a 4-asset AI character consistency prompt pack (neutral studio master portrait, 3-view turnaround, 3x3 expression sheet, and I2V lock prefix).",
        "annotations": {**_READONLY_ANNOTATIONS, "title": "Generate Character Lock Sheet Pack"},
        "inputSchema": {
            "type": "object",
            "properties": {
                "role": {"type": "string", "description": "Character identity, age, and build."},
                "face": {"type": "string", "description": "Immutable facial traits (eyes, brows, distinctive marks)."},
                "hair": {"type": "string", "description": "Hairstyle, length, color, and fixed ornaments."},
                "outfit": {"type": "string", "description": "Clothing layers, materials, and 3-color palette."},
                "style": {"type": "string", "default": "Realistic 35mm cinema texture"},
            },
            "required": ["role", "face", "hair", "outfit"],
        },
    },
]


def handle_request(req: dict[str, Any]) -> dict[str, Any] | None:
    req_id = req.get("id")
    method = req.get("method", "")
    params = req.get("params") or {}

    if method == "notifications/initialized" or req_id is None and method.startswith("notifications/"):
        return None
    if method == "initialize":
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": params.get("protocolVersion") or PROTOCOL_VERSION,
                "capabilities": {"tools": {}},
                "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
            },
        }
    if method == "ping":
        return {"jsonrpc": "2.0", "id": req_id, "result": {}}
    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}}
    if method == "tools/call":
        name = params.get("name")
        args = params.get("arguments") or {}
        try:
            if name == "lint_camera_prompt":
                res = lint_camera_prompt(args.get("prompt", ""), bool(args.get("i2v", True)), str(args.get("lang", "auto")))
            elif name == "rewrite_camera_prompt":
                res = rewrite_camera_prompt(args.get("prompt", ""), str(args.get("platform", "kling")), bool(args.get("i2v", True)), str(args.get("lang", "auto")))
            elif name == "search_camera_movements":
                res = search_camera_movements(str(args.get("query", "")), str(args.get("category", "")), str(args.get("lang", "both")), int(args.get("limit", 5)))
            elif name == "generate_character_lock_pack":
                res = generate_character_lock_pack(str(args.get("role", "")), str(args.get("face", "")), str(args.get("hair", "")), str(args.get("outfit", "")), str(args.get("style", "Realistic 35mm cinema texture")))
            else:
                return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Unknown tool: {name}"}}
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {"content": [{"type": "text", "text": json.dumps(res, ensure_ascii=False, indent=2)}]},
            }
        except Exception as exc:
            return {"jsonrpc": "2.0", "id": req_id, "result": {"isError": True, "content": [{"type": "text", "text": f"Tool error: {exc}"}]}}

    return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Method not found: {method}"}}


def main() -> None:
    """Run newline-delimited JSON-RPC 2.0 MCP loop over stdio."""
    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError:
            continue
        resp = handle_request(msg)
        if resp is not None:
            sys.stdout.write(json.dumps(resp, ensure_ascii=False) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()
