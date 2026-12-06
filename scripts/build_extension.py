#!/usr/bin/env python3
"""从单一核心构建 ShotGuard 多端商店扩展包（Chrome/Edge、Firefox AMO、油猴脚本及图标）。"""
from __future__ import annotations

import copy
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
// @name         ShotGuard — AI Video Prompt Copilot (Kling / Jimeng / Runway / Veo / Sora / Hailuo)
// @name:zh-CN   ShotGuard — 可灵/即梦/Runway/Veo/海螺 防废片运镜体检与一键改写插件
// @namespace    https://github.com/287523023qq-hue/camera-prompt-quickcheck
// @homepageURL  https://287523023qq-hue.github.io/ai-cinematic-skills/
// @supportURL   https://github.com/287523023qq-hue/camera-prompt-quickcheck/issues
// @version      {version}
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

            dist_center = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            ring_outer = size * 0.30
            ring_inner = size * 0.21
            dot_r = max(1.2, size * 0.08)
            if ring_inner <= dist_center <= ring_outer or dist_center <= dot_r:
                r, g, b = 250, 250, 252

            buf[idx : idx + 4] = bytes((r, g, b, 255))
    return encode_png_rgba(size, size, bytes(buf))


def main() -> None:
    """生成扩展图标、油猴脚本及 Chrome/Edge、Firefox 三端商店过审压缩包。"""
    manifest = json.loads((EXT / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["manifest_version"] == 3

    version = manifest["version"]
    ICONS.mkdir(parents=True, exist_ok=True)
    for sz in (16, 48, 128):
        (ICONS / f"icon{sz}.png").write_bytes(render_icon(sz))
    # Edge Partner Center 需要 300x300 商店 Logo（放在 assets/ 下不打进插件包）
    (ROOT / "assets").mkdir(parents=True, exist_ok=True)
    (ROOT / "assets" / "edge-store-logo-300x300.png").write_bytes(render_icon(300))

    USERSCRIPT_DIR.mkdir(parents=True, exist_ok=True)
    core_js = (EXT / "shotguard-core.js").read_text(encoding="utf-8")
    content_js = (EXT / "content.js").read_text(encoding="utf-8")
    userscript_out = USERSCRIPT_DIR / "shotguard.user.js"
    userscript_out.write_text(
        f"{USERSCRIPT_HEADER_TEMPLATE.format(version=version)}\n{core_js}\n{content_js}",
        encoding="utf-8",
    )

    # 1. 手动解压安装版 zip（带顶层目录）
    zip_path = ROOT / "shotguard-chrome-extension.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for p in sorted(EXT.rglob("*")):
            if p.is_file() and ".DS_Store" not in p.name:
                zf.write(p, arcname=f"shotguard-extension/{p.relative_to(EXT)}")

    # 2. Chrome Web Store & Microsoft Edge Add-ons 过审包（manifest.json 位于根目录）
    cws_zip_path = ROOT / f"shotguard-chrome-edge-store-v{version}.zip"
    with zipfile.ZipFile(cws_zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for p in sorted(EXT.rglob("*")):
            if p.is_file() and ".DS_Store" not in p.name:
                zf.write(p, arcname=str(p.relative_to(EXT)))

    # 3. Mozilla Firefox Add-ons (AMO) 过审包（注入 gecko id 与零数据采集声明）
    ff_manifest = copy.deepcopy(manifest)
    ff_manifest["browser_specific_settings"] = {
        "gecko": {
            "id": "shotguard@ai-cinematic-skills.github.io",
            "strict_min_version": "109.0",
            "data_collection_permissions": {
                "required": ["none"]
            },
        }
    }
    ff_zip_path = ROOT / f"shotguard-firefox-addons-v{version}.zip"
    with zipfile.ZipFile(ff_zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for p in sorted(EXT.rglob("*")):
            if p.is_file() and ".DS_Store" not in p.name:
                rel = str(p.relative_to(EXT))
                if rel == "manifest.json":
                    zf.writestr("manifest.json", json.dumps(ff_manifest, ensure_ascii=False, indent=2))
                else:
                    zf.write(p, arcname=rel)

    print("BUILT_ICONS:", [f"icon{s}.png" for s in (16, 48, 128)], "+ edge-store-logo-300x300.png")
    print("BUILT_USERSCRIPT:", userscript_out, userscript_out.stat().st_size)
    print("BUILT_MANUAL_ZIP:", zip_path, zip_path.stat().st_size)
    print("BUILT_CHROME_EDGE_ZIP:", cws_zip_path, cws_zip_path.stat().st_size)
    print("BUILT_FIREFOX_ZIP:", ff_zip_path, ff_zip_path.stat().st_size)


if __name__ == "__main__":
    main()
