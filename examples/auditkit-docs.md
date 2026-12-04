# auditkit

`auditkit` inspects a repository checkout and reports drift between the documented
surface of a project and the code that must support it. It runs as a one-shot CLI
or as a small HTTP service.

## Install

    pip install auditkit

## Usage

Run a full audit of the current checkout:

    python auditkit.py check --strict --max-depth 4

Print the report of the last run without auditing again:

    python auditkit.py report

Start the HTTP service on port 8787:

    python auditkit.py serve --port 8787

### Options

| flag | meaning |
| --- | --- |
| `--strict` | exit with status 1 when any artifact is missing |
| `--max-depth N` | limit directory traversal depth |
| `--baseline PATH` | read a stored snapshot and report only drift added since then |

## Environment

| variable | meaning |
| --- | --- |
| `AUDIT_TOKEN` | bearer token used when posting results to a dashboard |
| `AUDIT_TIMEOUT` | per-request timeout in seconds, default 20 |
| `AUDIT_CACHE_DIR` | directory used to cache rendered pages between runs |

## HTTP API

`auditkit serve` exposes:

- `POST /v1/audit` submit a checkout for auditing
- `GET /v1/rules` list the rule identifiers this server enforces
- `GET /healthz` liveness probe

## Output

Each run prints one line per drifted artifact and a final mask that names the artifact
classes that fell behind: flags, commands, endpoints and environment variables.