# DocDrift

A consensus-checked documentation drift gate for GenLayer. Validators read one
documentation page and one code source, then report which classes of documented
artifact the code no longer implements: CLI flags, commands, HTTP endpoints and
environment variables. The model never decides the verdict: contract code derives
the drift mask, the outcome and the reason code from a small set of booleans.

- Live app: https://milanoporte.github.io/docdrift/
- Network: GenLayer Studio Dev (chain 61997)
- Contract: [`0x134bCAf81003A3B3038E3928f3b9B8A9946636Ae`](https://explorer-studio-dev.genlayer.com/address/0x134bcaf81003a3b3038e3928f3b9b8a9946636ae)
- Deploy transaction: [`0x75906990663497b22eb4b49568e8105d474739276be5afe96cc3ea752c699d9e`](https://explorer-studio-dev.genlayer.com/address/0x134bcaf81003a3b3038e3928f3b9b8a9946636ae)

## Why

Documentation rots silently. A README keeps promising `--baseline`, a route, or an
environment variable long after the handler was deleted, and nothing in CI notices.
Asking an LLM "is this documentation accurate?" is worse: the answer is a paragraph,
it changes between runs, and it cannot be audited.

DocDrift turns the question into a bounded, comparative task over two fixed
sources, and makes the answer canonical on-chain.

## Check model

A check is created with immutable inputs:

| field | meaning |
| --- | --- |
| `check_id` | caller-chosen identifier, unique per contract |
| `project_name` | display label, stored as-is |
| `docs_url` | HTTPS URL of the documentation |
| `docs_fingerprint` | SHA-256 of the exact documentation bytes the caller pinned |
| `code_url` | HTTPS URL of the code source |
| `code_fingerprint` | SHA-256 of the exact code bytes the caller pinned |
| `category_mask` | which artifact classes are in scope |

Categories are bits: `CLI_FLAG = 1`, `COMMAND = 2`, `ENDPOINT = 4`, `ENV_VAR = 8`.

`create_check` stores the check in `CREATED` state. `request_check` may be called
once, by the creator, and performs the non-deterministic evaluation.

## Consensus design

The model receives both bodies as untrusted evidence and answers only:

```json
{
  "documented_artifacts_found": true,
  "missing": { "COMMAND": false, "ENDPOINT": true },
  "findings": [{ "category": "ENDPOINT", "name": "/v1/rules", "docs_quote": "list the rule identifiers" }],
  "summary": "optional prose"
}
```

Everything that matters is derived by contract code:

- `missing` must be an exact boolean per in-scope category; extra or absent keys
  invalidate the answer.
- `drift_mask` is the OR of the categories reported missing.
- `verdict` is `DRIFT` when the mask is non-zero, `OK` when it is zero.
- `documented_artifacts_found = false` yields `UNVERIFIABLE` with
  `NO_DOCUMENTED_ARTIFACTS`.
- A malformed or out-of-scope answer yields `UNVERIFIABLE` with
  `MODEL_OUTPUT_INVALID`.
- A body that could not be fetched yields `SOURCE_UNAVAILABLE` with `FETCH_FAILED`.
- `summary` and `findings` are stored as non-canonical evidence. Two runs that
  disagree only on wording still reach consensus.

Validators re-run the same evaluation and must agree with the leader on the
canonical fields only: `docs_available`, `code_available`, `canonical_outcome`,
`drift_mask`, `verdict`, `reason_code`. This keeps the verdict deterministic while
tolerating model prose drift.

The prompt also pins the scope: dependency bootstrap commands (`npm install`,
`pip install`, `git clone`, `docker build`) are never project artifacts, a command
is in scope only when it invokes a task the project itself defines, and a flag is in
scope only as an option of the project's own entry point.

## Verified checks

Both checks were created and evaluated on Studio Dev; the values below are read back
from `get_check`, not from a local model run.

| check | scope | verdict | reason | mask |
| --- | --- | --- | --- | --- |
| `dd-auditkit-fixture-20261204` | all four classes | `DRIFT` | `DOCS_BEHIND_CODE` | 13 (`CLI_FLAG | ENDPOINT | ENV_VAR`) |
| `dd-licenselens-commands-20261204` | commands only | `OK` | `NO_DRIFT_DETECTED` | 0 |

Transactions:

| step | transaction |
| --- | --- |
| create `dd-auditkit-fixture-20261204` | [`0x536f986124da30852a172f56d625f30d665c0ba6c27b9b44f6921283b6f5ca2c`](https://explorer-studio-dev.genlayer.com/tx/0x536f986124da30852a172f56d625f30d665c0ba6c27b9b44f6921283b6f5ca2c) |
| evaluate `dd-auditkit-fixture-20261204` | [`0x5a85bff551370b98527c40742be2448e52bd6caf57a18e37089f92e81399a075`](https://explorer-studio-dev.genlayer.com/tx/0x5a85bff551370b98527c40742be2448e52bd6caf57a18e37089f92e81399a075) |
| create `dd-licenselens-commands-20261204` | [`0x5e94c40507c9789cbeac771f01ada881c9b92acd82d39f88d03629ac08396e00`](https://explorer-studio-dev.genlayer.com/tx/0x5e94c40507c9789cbeac771f01ada881c9b92acd82d39f88d03629ac08396e00) |
| evaluate `dd-licenselens-commands-20261204` | [`0xf4dee5ad32459d6b6989aa80ea7526d146b742192c64425278933f78e8ec2cb4`](https://explorer-studio-dev.genlayer.com/tx/f4dee5ad32459d6b6989aa80ea7526d146b742192c64425278933f78e8ec2cb4) |

### The DRIFT case

[`examples/auditkit-docs.md`](examples/auditkit-docs.md) and
[`examples/auditkit-cli.py`](examples/auditkit-cli.py) are a **labelled fixture**, not
a real project. The fixture is deliberately self-documenting: the code implements the
`check`, `report` and `serve` commands, the `--strict`, `--max-depth` and `--port`
flags, `POST /v1/audit`, `GET /healthz`, and reads `AUDIT_TOKEN` and `AUDIT_TIMEOUT`.
Three documented artifacts are absent by construction:

- `--baseline` is never parsed (mask bit 1)
- `GET /v1/rules` is never registered (mask bit 4)
- `AUDIT_CACHE_DIR` is never read (mask bit 8)

`COMMAND` stays clean (mask bit 2 unset), which is what makes the mask meaningful:
the gate reports the classes that drifted, not "docs are wrong".

### The OK case

A real pair from a public repository: the LicenseLens README versus its
`package.json`. The README documents `npm run dev`, `npm run build` and
`npm run typecheck`, and all three scripts exist. `npm install` is ignored as
dependency bootstrap. The verdict is `OK` with a zero mask.

## Contract API

| method | kind | purpose |
| --- | --- | --- |
| `create_check(...)` | write | store immutable inputs in `CREATED` state |
| `request_check(check_id)` | write | evaluate once, creator only, then `COMPLETED` |
| `get_check(check_id)` | view | full record with derived fields and findings |

`get_check` returns `categories` and `drifted_categories` as readable names next to the
raw masks, so a client does not have to re-implement the bit layout.

## Frontend

`src/` is a Vite + React client that performs no computation of its own: it reads
`get_check` with `genlayer-js` and renders what the contract stored. No wallet, no
transaction, no write path.

```bash
npm install
npm run dev      # local dev server
npm run build    # type-check and produce dist/
```

The contract address is read from `VITE_DOCDRIFT_CONTRACT_ADDRESS`, falling back to
the deployed address in `src/config.ts`. `VITE_GENLAYER_RPC_URL` and
`VITE_GENLAYER_EXPLORER_URL` override the network endpoints.

## Deploying the contract

```bash
npm install -g genlayer
genlayer network set studio-dev
genlayer deploy --contract contracts/DocDrift.py
genlayer write <address> create_check --args <check_id> <project> <docs_url> <docs_sha256> <code_url> <code_sha256> <mask>
genlayer write <address> request_check --args <check_id>
genlayer call <address> get_check --args <check_id>
```

Pass each argument separately. The CLI parses a JSON array as a single array
argument, not as a positional list.

## Limits

- One documentation page and one code source per check. No crawler, no repository
  walk: the caller pins exactly what should be compared.
- The fingerprints are recorded, not enforced. The contract cannot re-hash a page it
  fetched through `web.render`, so the fingerprint is an auditable commitment for
  humans, not a runtime check.
- Evaluation is a single model call per validator. Ambiguity is reported as
  `UNVERIFIABLE` instead of being guessed.
- Checks are append-only per ID; a re-evaluation needs a new `check_id`.

## License

MIT — see [LICENSE](LICENSE).