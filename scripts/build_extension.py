#!/usr/bin/env python3
"""从单一核心构建 ShotGuard Chrome 扩展图标、油猴脚本及发行压缩包。"""
from __future__ import annotations

import json
import pathlib
import struct
import zipfile
import zlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXT = ROOT / "extension"
ICONS = EXT / "icons"
USERSCRIPT_DIR = ROOT / "userscript"

USERSCRIPT_HEADER_TEMPLATE = """// ==UserScript==
// @name         ShotGuard — AI Video Prompt Copilot (Kling / Jimeng / Runway / Veo / Sora)
// @name:zh-CN   ShotGuard — 可灵/即梦/Runway/Veo 防废片运镜体检与一键改写插件
// @namespace    https://github.com/287523023qq-hue/camera-prompt-quickcheck
// @homepageURL  https://287523023qq-hue.github.io/ai-cinematic-skills/
// @supportURL   https://github.com/287523023qq-hue/camera-prompt-quickcheck/issues
// @version      {version}
// @description  5ms deterministic camera physics linter (C01-C06) + 1-click safe rewrite directly inside Kling, Jimeng, Runway, Sora, Veo, ChatGPT & Claude.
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
// @match        https://chatgpt.com/*
// @match        https://claude.ai/*
// @grant        none
// @license      MIT
// ==/UserScript==

"""


def encode_png_rgba(width: int, height: int, pixels: bytes) -> bytes:
    """用 Python 标准库将 RGBA 像素编码为 PNG 二进制。"""
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(pixels[y * stride : (y + 1) * stride])

    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), level=9)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def render_icon(size: int) -> bytes:
    """绘制圆角渐变绿蓝相机准星图标（无外部图形库依赖）。"""
    buf = bytearray(size * size * 4)
    radius = size * 0.24
    cx = (size - 1) / 2.0
    cy = (size - 1) / 2.0

    for y in range(size):
        for x in range(size):
            # 圆角矩形遮罩
            dx = max(0.0, abs(x - cx) - (size / 2.0 - radius))
            dy = max(0.0, abs(y - cy) - (size / 2.0 - radius))
            dist_corner = (dx * dx + dy * dy) ** 0.5
            idx = (y * size + x) * 4
            if dist_corner > radius + 0.5:
                buf[idx : idx + 4] = b"\x00\x00\x00\x00"
                continue

            t = (x + y) / max(1.0, 2.0 * (size - 1))
            r = int(16 * (1 - t) + 59 * t)
            g = int(185 * (1 - t) + 130 * t)
            b = int(129 * (1 - t) + 246 * t)

            # 白色中心准星与镜头环
            dist_center = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            ring_outer = size * 0.30
            ring_inner = size * 0.21
            dot_r = max(1.2, size * 0.08)
            in_ring = ring_inner <= dist_center <= ring_outer
            in_dot = dist_center <= dot_r
            if in_ring or in_dot:
                r, g, b = 250, 250, 252

            buf[idx : idx + 4] = bytes((r, g, b, 255))
    return encode_png_rgba(size, size, bytes(buf))


def main() -> None:
    """生成扩展图标、单文件油猴脚本并打 Release 压缩包。"""
    manifest = json.loads((EXT / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["manifest_version"] == 3

    version = manifest["version"]
    ICONS.mkdir(parents=True, exist_ok=True)
    for sz in (16, 48, 128):
        (ICONS / f"icon{sz}.png").write_bytes(render_icon(sz))

    USERSCRIPT_DIR.mkdir(parents=True, exist_ok=True)
    core_js = (EXT / "shotguard-core.js").read_text(encoding="utf-8")
    content_js = (EXT / "content.js").read_text(encoding="utf-8")
    userscript_header = USERSCRIPT_HEADER_TEMPLATE.format(version=version)
    userscript_out = USERSCRIPT_DIR / "shotguard.user.js"
    userscript_out.write_text(f"{userscript_header}\n{core_js}\n{content_js}", encoding="utf-8")

    # GitHub Release zip (contains top-level folder for unpacked extraction)
    zip_path = ROOT / "shotguard-chrome-extension.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for p in sorted(EXT.rglob("*")):
            if p.is_file() and ".DS_Store" not in p.name:
                zf.write(p, arcname=f"shotguard-extension/{p.relative_to(EXT)}")

    # Chrome Web Store zip (manifest.json MUST live directly at archive root)
    cws_zip_path = ROOT / f"shotguard-chrome-webstore-v{version}.zip"
    with zipfile.ZipFile(cws_zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for p in sorted(EXT.rglob("*")):
            if p.is_file() and ".DS_Store" not in p.name:
                zf.write(p, arcname=str(p.relative_to(EXT)))

    print("BUILT_ICONS:", [f"icon{s}.png" for s in (16, 48, 128)])
    print("BUILT_USERSCRIPT:", userscript_out, userscript_out.stat().st_size)
    print("BUILT_ZIP:", zip_path, zip_path.stat().st_size)
    print("BUILT_CWS_ZIP:", cws_zip_path, cws_zip_path.stat().st_size)


if __name__ == "__main__":
    main()
