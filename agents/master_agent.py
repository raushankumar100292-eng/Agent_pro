"""
Master Investigation Agent — reference implementation.

Demonstrates the full usage pattern:
  • Boot the runtime once
  • Fire multiple concurrent agent requests
  • Stream a long-running prompt
  • Inspect job queue
  • Run a health check
  • Graceful shutdown

Run from the repo root:
    python agents/master_agent.py
"""

from __future__ import annotations

import concurrent.futures
import json
import sys
from pathlib import Path

# Ensure the repo root is on sys.path so `runtime` is importable
sys.path.insert(0, str(Path(__file__).parent.parent))

from runtime import ClaudeRuntime


# ── Agent definitions ────────────────────────────────────────────────────────

AGENTS = [
    {
        "name": "MITRE Agent",
        "prompt": (
            "List the top 5 most commonly abused MITRE ATT&CK techniques "
            "in ransomware campaigns and briefly describe each one."
        ),
    },
    {
        "name": "Threat Intel Agent",
        "prompt": (
            "What are the key indicators of compromise (IOCs) for a "
            "spear-phishing campaign targeting financial institutions?"
        ),
    },
    {
        "name": "SOC Analyst Agent",
        "prompt": (
            "Explain the triage steps an analyst should follow when they receive "
            "a SIEM alert for a potential lateral movement event."
        ),
    },
]


# ── Helpers ──────────────────────────────────────────────────────────────────

def print_divider(title: str = "") -> None:
    width = 72
    if title:
        print(f"\n{'─' * 4}  {title}  {'─' * (width - len(title) - 8)}\n")
    else:
        print("─" * width)


def print_result(result: dict, agent_name: str) -> None:
    ok = result.get("success", False)
    status = "✓ SUCCESS" if ok else "✗ FAILED"
    print(f"[{agent_name}] {status}")
    print(f"  job_id   : {result.get('job_id', 'n/a')}")
    print(f"  model    : {result.get('model', 'n/a')}")
    print(f"  duration : {result.get('duration', 0):.2f}s")
    print(f"  tokens   : {result.get('tokens', 0)}")
    if ok:
        response = result.get("response", "")
        preview  = response[:300].replace("\n", " ")
        print(f"  response : {preview}{'…' if len(response) > 300 else ''}")
    else:
        print(f"  error    : {result.get('error')}")
    print()


# ── Main ─────────────────────────────────────────────────────────────────────

def main() -> None:
    # Instantiate — reads config/claude_runtime.json automatically
    runtime = ClaudeRuntime()

    # ── 1. Connect & validate session ────────────────────────────────────────
    print_divider("CONNECT")
    health = runtime.connect()
    print(json.dumps(health, indent=2))

    try:
        # ── 2. Concurrent agent execution ─────────────────────────────────────
        print_divider("CONCURRENT AGENT EXECUTION")

        futures = {}
        with concurrent.futures.ThreadPoolExecutor(max_workers=len(AGENTS)) as pool:
            for agent in AGENTS:
                f = pool.submit(
                    runtime.execute,
                    agent_name=agent["name"],
                    prompt=agent["prompt"],
                )
                futures[f] = agent["name"]

            for f in concurrent.futures.as_completed(futures):
                agent_name = futures[f]
                try:
                    result = f.result()
                    print_result(result, agent_name)
                except Exception as exc:
                    print(f"[{agent_name}] Exception: {exc}")

        # ── 3. Execute from file ───────────────────────────────────────────────
        prompt_file = Path(__file__).parent / "sample_prompt.txt"
        if prompt_file.exists():
            print_divider("EXECUTE FROM FILE")
            result = runtime.execute_file(
                agent_name="File Agent",
                file_path=str(prompt_file),
            )
            print_result(result, "File Agent")

        # ── 4. Streaming example ───────────────────────────────────────────────
        print_divider("STREAMING RESPONSE")
        print("[Stream Agent] ", end="", flush=True)
        full_response = ""
        for chunk in runtime.stream(
            agent_name="Stream Agent",
            prompt="In exactly two sentences, what is zero-trust security?",
        ):
            print(chunk, end=" ", flush=True)
            full_response += chunk + " "
        print(f"\n[Stream Agent] Total chars: {len(full_response)}\n")

        # ── 5. Queue snapshot ─────────────────────────────────────────────────
        print_divider("QUEUE STATS")
        stats = runtime.queue_stats()
        print(json.dumps(stats, indent=2))

        # ── 6. Health check ───────────────────────────────────────────────────
        print_divider("HEALTH CHECK")
        report = runtime.health(force=True)
        for k, v in report.items():
            print(f"  {k:<20}: {v}")

    finally:
        # ── 7. Graceful shutdown ──────────────────────────────────────────────
        print_divider("DISCONNECT")
        runtime.disconnect()
        print("Runtime shut down cleanly.")


if __name__ == "__main__":
    main()
