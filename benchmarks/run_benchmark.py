#!/usr/bin/env python3
"""Reproducible 20-prompt EN/ZH latency & accuracy benchmark for ShotGuard."""
from __future__ import annotations

import pathlib
import statistics
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from mcp_server import lint_camera_prompt, rewrite_camera_prompt

BROKEN_CASES = [
    ("EN-01", "Cinematic epic 8k shot, zoom in on detective face, masterpiece."),
    ("EN-02", "Luxury perfume bottle, spin 360 while zooming in and tilting up, stunning 4k."),
    ("EN-03", "Random camera movement following a samurai in neon rain, cool transition."),
    ("EN-04", "Zoom out from coffee cup in a cozy cafe, cinematic lighting."),
    ("EN-05", "Dynamic action shot, hero draws sword, jumps to rooftop, turns and stares."),
    ("EN-06", "Awesome drone shot zooming closely and panning left over cyberpunk city."),
    ("EN-07", "Best quality ultra-realistic portrait of woman smiling, 8k."),
    ("EN-08", "Orbit 360 and dolly in and tilt down around red sports car."),
    ("EN-09", "Wild camera shakes while zooming in on glowing artifact."),
    ("EN-10", "Stunning fashion runway shot, amazing transitions, 4k."),
    ("ZH-01", "电影感大片，8K超高清，镜头一边变焦拉近一边环绕古风白衣女侠，炫酷运镜。"),
    ("ZH-02", "现代都市办公室，镜头放大拉近霸总特写，高级感，4K。"),
    ("ZH-03", "高级香水瓶广告，360度环绕加变焦推进，史诗级大片。"),
    ("ZH-04", "古风少年先拔剑然后转身飞上屋顶再特写眼神，震撼炫酷转场。"),
    ("ZH-05", "随意移动镜头拍摄街头女孩喝咖啡，电影级质感。"),
]

CLEAN_CASES = [
    ("OK-01", "Preserve exact appearance from reference frame. Starting from eye-level medium shot with level horizon and centered subject, perform a slow steady dolly-in along the optical axis over 5 seconds; natural 3D parallax, continuous lighting, easing gently to hold steady."),
    ("OK-02", "Preserve exact product logo and texture. Fixed on tabletop center, camera glides along a smooth constant-radius 45-degree arc over 5 seconds; crisp specular highlights, continuous lighting, resting steadily."),
    ("OK-03", "Locked tripod with zero camera movement. Perform a smooth 3-second rack focus from foreground subject eyes onto the background letter; continuous lighting, holding sharp for 1s."),
    ("OK-04", "保持首帧参考图人物外貌与服装不变。中景起幅保持地平线水平且主体居中，相机沿光轴缓慢匀速向前推进5秒至近景；背景光线连续不闪烁，末段平稳减速定格停稳。"),
    ("OK-05", "保持首帧外貌一致。三脚架固定机位完全静止，焦点在3秒内从前景人物平滑拉焦至后景道具，光线连续无跳变，最终清晰定格。"),
]


def main() -> int:
    times_ms: list[float] = []
    broken_scores, fixed_scores, clean_scores = [], [], []
    for cid, prompt in BROKEN_CASES:
        t0 = time.perf_counter()
        res = lint_camera_prompt(prompt, i2v=True)
        dt = (time.perf_counter() - t0) * 1000
        times_ms.append(dt)
        broken_scores.append(res["score"])
        rw = rewrite_camera_prompt(prompt, platform="kling", i2v=True)
        fixed_scores.append(rw["after_score"])
        assert res["score"] < 65, f"{cid} unexpectedly high: {res['score']}"
        assert rw["after_score"] >= 95, f"{cid} rewrite too low: {rw['after_score']}"

    for cid, prompt in CLEAN_CASES:
        t0 = time.perf_counter()
        res = lint_camera_prompt(prompt, i2v=True)
        dt = (time.perf_counter() - t0) * 1000
        times_ms.append(dt)
        clean_scores.append(res["score"])
        assert res["score"] >= 90, f"{cid} clean prompt scored low: {res}"

    print(f"BENCHMARK PASS (20 EN/ZH prompts)")
    print(f"  Latency median={statistics.median(times_ms):.3f}ms | p95={sorted(times_ms)[18]:.3f}ms | max={max(times_ms):.3f}ms")
    print(f"  Broken avg={statistics.mean(broken_scores):.1f}/100 -> Auto-Rewrite avg={statistics.mean(fixed_scores):.1f}/100")
    print(f"  Clean baseline avg={statistics.mean(clean_scores):.1f}/100 (100% pass/fail separation)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
