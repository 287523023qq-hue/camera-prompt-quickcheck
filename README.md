# ShotGuard — AI Video Camera Prompt Linter, MCP Server & Browser Copilot

> 5ms deterministic pre-flight camera physics linter (`C01–C10`), 1-click safe Motion Contract rewriter, 30+ bilingual cinema camera templates, and character consistency generator for **Kling AI, Jimeng/Dreamina, Runway Gen-4, Sora, Google Veo 3 & Hailuo**. Zero external dependencies, 100% local.

[![Live Web Studio](https://img.shields.io/badge/Live_Web_Studio-Free_Online_Tool-10b981?style=flat-square)](https://287523023qq-hue.github.io/ai-cinematic-skills/)
[![MCP Server](https://img.shields.io/badge/MCP_Server-v1.4.0_Stdio-2563eb?style=flat-square)](#mcp-server-setup-claude-desktop--cursor--claude-code)
[![Glama MCP Server](https://glama.ai/mcp/servers/287523023qq-hue/camera-prompt-quickcheck/badges/score.svg)](https://glama.ai/mcp/servers/287523023qq-hue/camera-prompt-quickcheck)
[![Upstream](https://img.shields.io/badge/claude--skills_v2.14.15-Contributor-6366f1?style=flat-square)](https://github.com/alirezarezvani/claude-skills/releases/tag/v2.14.15)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

Stop burning credits on failed AI video clips caused by raw `"zoom in"` 2D cropping, competing camera axes, or missing start/end locks.

- **Try Free Online (No Signup, EN / 中文)**: [ShotGuard Live Studio (Custom Domain)](https://gaoyaguo.eu.cc/shotguard/) · [GitHub Pages Mirror](https://287523023qq-hue.github.io/ai-cinematic-skills/) · [即梦/可灵中文版](https://287523023qq-hue.github.io/ai-cinematic-skills/jimeng-zh.html) · [30+ Camera Prompts Library](https://287523023qq-hue.github.io/ai-cinematic-skills/camera-movements-library.html)
- **Zero-Install Remote MCP Endpoint (Official MCP Registry: `cc.eu.gaoyaguo/shotguard`)**: `https://gaoyaguo.eu.cc/mcp/shotguard` (Streamable HTTP — connect in 1 click from Claude, Cursor, VS Code, or Windsurf!)
- **Browser Extension v1.4 (Chrome / Edge / Firefox / Tampermonkey)**: [Install Hub & Releases](https://287523023qq-hue.github.io/ai-cinematic-skills/install.html)
- **Complete 4-in-1 Pro Agent Skills Suite**: [AI Game & Visual Asset Studio Suite (`$9.99`, Save 41%)](https://www.agensi.io/r/CREATOR980D20B?to=/bundles/ai-game-visual-asset-studio-suite&utm_source=github_quickcheck)

## MCP Server Setup (Claude Desktop / Cursor / Claude Code)

`scripts/mcp_server.py` is a zero-dependency **Model Context Protocol (MCP)** stdio server (pure Python 3 stdlib — no `pip install` needed) exposing 4 tools:
1. `lint_camera_prompt` — 5ms 10-rule camera physics audit (`C01–C10`)
2. `rewrite_camera_prompt` — 1-click 6-slot Motion Contract rewrite (`25 → 100/100`)
3. `search_camera_movements` — search verified bilingual cinema camera contracts
4. `generate_character_lock_pack` — generate master portrait, 3-view turnaround, 3×3 expression sheet & I2V identity lock prefix

Add to your `claude_desktop_config.json`, Cursor `.cursor/mcp.json`, or Claude Code MCP config:

```json
{
  "mcpServers": {
    "shotguard": {
      "command": "python3",
      "args": ["/path/to/camera-prompt-quickcheck/scripts/mcp_server.py"]
    }
  }
}
```

Or download the self-contained MCP Bundle (`shotguard-mcp-v1.4.0.mcpb`) directly from [GitHub Releases](https://github.com/287523023qq-hue/camera-prompt-quickcheck/releases/latest).

### Try it on Glama

You can explore the [ShotGuard MCP server listing on Glama](https://glama.ai/mcp/servers/287523023qq-hue/camera-prompt-quickcheck) (part of the [Glama MCP Servers directory](https://glama.ai/mcp/servers)) to:

- browse the server's 4 read-only annotated tools and inspect its quality score
- test the server online using [MCP Inspector](https://glama.ai/mcp/inspector) before installing locally

## What It Catches (`C01`–`C06`)

1. **`C01` Missing Primary Mechanism**: Catches prompts with no physical camera action (`dolly`, `truck`, `pan`, `tilt`, `orbit`, `pedestal`, `rack focus`, `locked tripod`).
2. **`C02` Dolly vs Optical Zoom Confusion**: Flags ambiguous `"zoom in/out"` before it produces flat 2D digital scaling instead of real 3D parallax.
3. **`C03` Multi-Axis / Dolly+Zoom Conflict**: Catches 3+ competing camera axes or unlabeled dolly+zoom warping.
4. **`C04` Buzzword Fluff Density**: Flags `"cinematic"`, `"epic"`, `"dynamic"` when lacking concrete speed/curve qualifiers.
5. **`C05` Missing Subject / Horizon Lock**: Catches unanchored shots likely to drift off-subject.
6. **`C06` Missing End-Settle State**: Flags clips with no terminal rest frame or reveal.

## Quick Install (Claude Code / Cursor / Codex / Antigravity)

```bash
npx skills add 287523023qq-hue/camera-prompt-quickcheck
```

## Quick Run

```bash
# Pass arbitrary untrusted prompt text safely as stdin data (no shell quoting hazards)
printf '%s\n' 'Cinematic epic zoom in on detective face.' | python3 scripts/lint_camera_prompt.py --stdin

# JSON output via direct argument vector
python3 scripts/lint_camera_prompt.py --json 'Slow steady dolly in from a medium shot, keeping horizon level and settling on a close-up.'

# Run unit tests
python3 -m unittest discover -s tests -v
```

---

## Go Beyond Linting — Full Production Studio Pipeline

Need a complete **7-slot Hollywood motion contract compiler** + **4-view character turnaround lock** + **Bento/video visual pack generator** + **WebGL/Canvas game scaffold**?

- **4-in-1 Official Bundle — `$9.99` (Save 33% / $4.99 off $14.98):** [AI Game & Visual Asset Studio Suite](https://www.agensi.io/r/CREATOR980D20B?to=/bundles/ai-game-visual-asset-studio-suite&utm_source=github_quickcheck)
- **Character Turnaround Workflow — `$5.00`:** [Character Creation Studio](https://www.agensi.io/r/CREATOR980D20B?to=/skills/character-creation-studio&utm_source=github_quickcheck)
- **Standalone Camera Contract Skill (`$3.99`):** [Cinematic Shot Prompting](https://www.agensi.io/r/CREATOR980D20B?to=/skills/cinematic-shot-prompting&utm_source=github_quickcheck)
- **Live Interactive Playground & Showcase:** [AI Cinematic Skills (`#quickcheck`)](https://287523023qq-hue.github.io/ai-cinematic-skills/#quickcheck)
