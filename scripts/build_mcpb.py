#!/usr/bin/env python3
"""打包官方 MCP Registry 兼容的 .mcpb Bundle 并生成带精确 SHA-256 的 server.json。"""
from __future__ import annotations

import hashlib
import json
import pathlib
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
VERSION = "1.4.0"
REPO = "https://github.com/287523023qq-hue/camera-prompt-quickcheck"
MCPB_NAME = f"shotguard-mcp-v{VERSION}.mcpb"
MCPB_PATH = ROOT / MCPB_NAME


def main() -> None:
    mcpb_manifest = {
        "manifest_version": "0.2",
        "name": "shotguard-mcp",
        "version": VERSION,
        "description": "5ms offline AI video camera physics linter, 1-click Motion Contract rewriter, 30+ camera prompt library & character lock generator (Kling, Jimeng, Runway, Sora, Veo, Hailuo).",
        "author": {"name": "Guopeng", "url": "https://github.com/287523023qq-hue"},
        "homepage": "https://287523023qq-hue.github.io/ai-cinematic-skills/",
        "repository": {"type": "git", "url": REPO},
        "license": "MIT",
        "server": {
            "type": "python",
            "entry_point": "scripts/mcp_server.py",
            "mcp_config": {
                "command": "python3",
                "args": ["${__dirname}/scripts/mcp_server.py"],
            },
        },
        "tools": [
            {"name": "lint_camera_prompt", "description": "Audit AI video prompt against 10 deterministic camera physics rules (C01-C10)."},
            {"name": "rewrite_camera_prompt", "description": "Rewrite a drifting prompt into a 100/100 6-slot Motion Contract."},
            {"name": "search_camera_movements", "description": "Search verified bilingual cinema camera movement templates."},
            {"name": "generate_character_lock_pack", "description": "Generate 4-asset AI character turnaround & consistency prompts."},
        ],
    }

    with zipfile.ZipFile(MCPB_PATH, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("manifest.json", json.dumps(mcpb_manifest, ensure_ascii=False, indent=2))
        zf.write(ROOT / "scripts" / "mcp_server.py", arcname="scripts/mcp_server.py")
        zf.write(ROOT / "LICENSE", arcname="LICENSE")

    sha256 = hashlib.sha256(MCPB_PATH.read_bytes()).hexdigest()

    server_json = {
        "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
        "name": "io.github.287523023qq-hue/shotguard-mcp",
        "title": "ShotGuard — AI Video Camera Prompt Physics",
        "description": "5ms AI video camera prompt linter, safe rewriter & character lock for Kling, Runway, Sora & Veo.",
        "version": VERSION,
        "websiteUrl": "https://287523023qq-hue.github.io/ai-cinematic-skills/",
        "repository": {
            "url": REPO,
            "source": "github",
        },
        "packages": [
            {
                "registryType": "mcpb",
                "identifier": f"{REPO}/releases/download/v{VERSION}/{MCPB_NAME}",
                "fileSha256": sha256,
                "transport": {"type": "stdio"},
            }
        ],
    }
    (ROOT / "server.json").write_text(json.dumps(server_json, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"BUILT_MCPB: {MCPB_NAME} ({MCPB_PATH.stat().st_size} B) sha256={sha256}")


if __name__ == "__main__":
    main()
