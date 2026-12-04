#!/usr/bin/env python3
"""auditkit - report drift between documented artifacts and the code that serves them.

This file is the fixture used by the DocDrift demo. It implements the flags, commands,
routes and environment variables that the documentation claims, with three deliberate
omissions so the gate has a positive case:

  * the documented --baseline flag is never parsed
  * the documented GET /v1/rules route is never registered
  * the documented AUDIT_CACHE_DIR variable is never read
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

TIMEOUT = float(os.environ.get("AUDIT_TIMEOUT", "20"))
TOKEN = os.environ.get("AUDIT_TOKEN", "")


def collect(depth: int) -> dict:
    """Walk the checkout and return the artifact inventory used by the report."""
    return {"depth": depth, "artifacts": [], "token_set": bool(TOKEN), "timeout": TIMEOUT}


def write_report(payload: dict) -> None:
    print(json.dumps(payload, indent=2, sort_keys=True))


class Handler(BaseHTTPRequestHandler):
    """HTTP surface of `auditkit serve`."""

    def _send(self, status: int, body: dict) -> None:
        raw = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/healthz":
            self._send(200, {"status": "ok"})
            return
        self._send(404, {"error": "unknown route"})

    def do_POST(self) -> None:  # noqa: N802
        if self.path == "/v1/audit":
            length = int(self.headers.get("content-length", "0"))
            body = json.loads(self.rfile.read(length) or b"{}")
            self._send(200, collect(int(body.get("depth", 2))))
            return
        self._send(404, {"error": "unknown route"})


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="auditkit")
    sub = parser.add_subparsers(dest="command", required=True)

    check = sub.add_parser("check", help="audit the current checkout")
    check.add_argument("--strict", action="store_true", help="exit 1 on any missing artifact")
    check.add_argument("--max-depth", type=int, default=2, help="traversal depth limit")

    report = sub.add_parser("report", help="print the report of the last run")

    serve = sub.add_parser("serve", help="run the HTTP service")
    serve.add_argument("--port", type=int, default=8787)

    args = parser.parse_args(argv)

    if args.command == "check":
        result = collect(args.max_depth)
        result["strict"] = args.strict
        write_report(result)
        return 0

    if args.command == "report":
        write_report({"report": "last run", "artifacts": []})
        return 0

    if args.command == "serve":
        HTTPServer(("127.0.0.1", args.port), Handler).serve_forever()
        return 0

    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))