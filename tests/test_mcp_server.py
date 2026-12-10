"""End-to-end stdio JSON-RPC 2.0 tests for ShotGuard MCP Server."""
from __future__ import annotations

import json
import pathlib
import subprocess
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
SERVER = ROOT / "scripts" / "mcp_server.py"


class ShotGuardMCPTests(unittest.TestCase):
    def _run_session(self, requests: list[dict]) -> list[dict]:
        payload = "\n".join(json.dumps(r) for r in requests) + "\n"
        proc = subprocess.run(
            [sys.executable, str(SERVER)],
            input=payload,
            capture_output=True,
            text=True,
            timeout=10,
            check=True,
        )
        return [json.loads(line) for line in proc.stdout.splitlines() if line.strip()]

    def test_mcp_initialize_and_all_four_tools(self) -> None:
        resps = self._run_session([
            {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05"}},
            {"jsonrpc": "2.0", "method": "notifications/initialized"},
            {"jsonrpc": "2.0", "id": 2, "method": "tools/list"},
            {
                "jsonrpc": "2.0", "id": 3, "method": "tools/call",
                "params": {"name": "lint_camera_prompt", "arguments": {"prompt": "Cinematic epic zoom in and orbit, 8k."}},
            },
            {
                "jsonrpc": "2.0", "id": 4, "method": "tools/call",
                "params": {"name": "rewrite_camera_prompt", "arguments": {"prompt": "电影感大片，一边变焦一边环绕古风女侠，8K。"}},
            },
            {
                "jsonrpc": "2.0", "id": 5, "method": "tools/call",
                "params": {"name": "search_camera_movements", "arguments": {"query": "rack focus"}},
            },
            {
                "jsonrpc": "2.0", "id": 6, "method": "tools/call",
                "params": {
                    "name": "generate_character_lock_pack",
                    "arguments": {"role": "24yo swordswoman", "face": "amber eyes", "hair": "black ponytail", "outfit": "white robe"},
                },
            },
        ])
        self.assertEqual(len(resps), 6)
        self.assertEqual(resps[0]["result"]["serverInfo"]["name"], "shotguard-mcp")
        tool_names = {t["name"] for t in resps[1]["result"]["tools"]}
        self.assertEqual(tool_names, {"lint_camera_prompt", "rewrite_camera_prompt", "search_camera_movements", "generate_character_lock_pack"})

        lint_out = json.loads(resps[2]["result"]["content"][0]["text"])
        self.assertLess(lint_out["score"], 60)

        fix_out = json.loads(resps[3]["result"]["content"][0]["text"])
        self.assertEqual(fix_out["after_score"], 100)
        self.assertEqual(fix_out["after_status"], "PASS")

        search_out = json.loads(resps[4]["result"]["content"][0]["text"])
        self.assertGreaterEqual(search_out["total_matched"], 1)

        char_out = json.loads(resps[5]["result"]["content"][0]["text"])
        self.assertIn("master_portrait_prompt", char_out)
        self.assertIn("turnaround_3view_prompt", char_out)


if __name__ == "__main__":
    unittest.main()
