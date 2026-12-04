import { useState } from "react";
import { CONFIG, shortenAddress } from "./config";
import { readDriftCheck } from "./contract/readClient";
import { CATEGORY_BIT, maskLabel, normalizeCheck, type Category, type DriftCheck } from "./types";

const EXAMPLES = [
  {
    id: "dd-auditkit-fixture-20261204",
    title: "auditkit · fixture with intentional drift",
    note: "Positive case, evaluated on-chain. The docs promise --baseline, GET /v1/rules and AUDIT_CACHE_DIR; the code implements none of them while keeping the commands it does implement. Scope: all four classes.",
  },
  {
    id: "dd-licenselens-commands-20261204",
    title: "LicenseLens · documentation vs package.json",
    note: "Real pair, evaluated on-chain. The README promises npm run build, dev and typecheck; package.json defines all three. Scope: commands only.",
  },
] as const;

type LoadState = "idle" | "loading" | "done" | "error";

function outcomeClass(outcome: string): string {
  if (outcome === "OK") return "outcome consistent";
  if (outcome === "DRIFT") return "outcome material_conflict";
  if (outcome === "UNVERIFIABLE") return "outcome ambiguous";
  return "outcome";
}

function outcomePhrase(outcome: string): string {
  if (outcome === "OK") return "documentation in sync";
  if (outcome === "DRIFT") return "documentation behind code";
  if (outcome === "UNVERIFIABLE") return "no conclusive answer";
  if (outcome === "SOURCE_UNAVAILABLE") return "source could not be fetched";
  return "not evaluated yet";
}

export default function App() {
  const [checkId, setCheckId] = useState<string>(EXAMPLES[0].id);
  const [state, setState] = useState<LoadState>("idle");
  const [check, setCheck] = useState<DriftCheck | null>(null);
  const [error, setError] = useState<string>("");

  async function read() {
    const id = checkId.trim();
    if (!id) return;
    setState("loading");
    setError("");
    setCheck(null);
    try {
      const raw = await readDriftCheck(id);
      setCheck(normalizeCheck(raw));
      setState("done");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      setError(
        /does not exist/i.test(message)
          ? `No check is stored under "${id}" on this contract.`
          : message.split("\n")[0].slice(0, 240),
      );
      setState("error");
    }
  }

  const scopeCategories: Category[] = check ? check.categories : Object.keys(CATEGORY_BIT) as Category[];

  return (
    <main>
      <header className="hero">
        <div>
          <p className="eyebrow">DocDrift · GenLayer Studio Dev</p>
          <h1>DocDrift</h1>
          <p className="lede">
            A gate for documentation that fell behind the code it describes. Validators read one
            documentation page and one code source, then report which documented artifact classes
            the code no longer implements. Contract code derives the drift mask, never the model.
          </p>
        </div>
        <div className="network-card">
          <div className="network-badge">{CONFIG.networkName} · chain {CONFIG.chainId}</div>
          <a
            href={`${CONFIG.explorerUrl}/address/${CONFIG.contractAddress.toLowerCase()}`}
            target="_blank"
            rel="noreferrer"
          >
            {shortenAddress(CONFIG.contractAddress)}
          </a>
          <span>read-only · no wallet</span>
        </div>
      </header>

      <section>
        <div className="section-heading">
          <div>
            <p className="step">01</p>
            <h2>Choose a finalized check</h2>
          </div>
          <p>Both checks were evaluated on-chain; nothing is computed in the browser.</p>
        </div>

        <div className="field-grid">
          <label>
            Check ID
            <input
              value={checkId}
              onChange={(event) => setCheckId(event.target.value)}
              placeholder="dd-…"
              spellCheck={false}
            />
          </label>
        </div>

        <div className="examples">
          {EXAMPLES.map((example) => (
            <button
              key={example.id}
              className="text-button"
              type="button"
              onClick={() => setCheckId(example.id)}
            >
              {example.title}
            </button>
          ))}
        </div>

        <div className="inline" style={{ marginTop: 18 }}>
          <button onClick={read} disabled={state === "loading"}>
            {state === "loading" ? "Reading…" : "Read check"}
          </button>
        </div>
        <p className="privacy-note">{EXAMPLES.find((item) => item.id === checkId)?.note ?? "Custom check ID."}</p>
        {error && <p className="error">{error}</p>}
      </section>

      {check && (
        <section>
          <div className="section-heading">
            <div>
              <p className="step">02</p>
              <h2>Verdict</h2>
            </div>
            <p>{check.project_name}</p>
          </div>

          <div className="result-title">
            <h3>{check.status === "COMPLETED" ? check.verdict || "No verdict" : "Not evaluated"}</h3>
            <span className={outcomeClass(check.verdict)}>
              {check.status === "COMPLETED" ? outcomePhrase(check.verdict || check.canonical_outcome) : outcomePhrase("")}
            </span>
          </div>

          <dl className="result-grid">
            <div>
              <dt>Status</dt>
              <dd>{check.status}</dd>
            </div>
            <div>
              <dt>Drift mask</dt>
              <dd>
                {check.drift_mask} · {maskLabel(check.drift_mask)}
              </dd>
            </div>
            <div>
              <dt>Reason code</dt>
              <dd>{check.reason_code || "—"}</dd>
            </div>
            <div>
              <dt>Docs available</dt>
              <dd>{String(check.docs_available)}</dd>
            </div>
            <div>
              <dt>Code available</dt>
              <dd>{String(check.code_available)}</dd>
            </div>
            <div>
              <dt>Scope mask</dt>
              <dd>
                {check.category_mask} · {maskLabel(check.category_mask)}
              </dd>
            </div>
          </dl>

          <div className="categories">
            <span>Categories in scope</span>
            {scopeCategories.map((category) => {
              const drifted = Boolean(check.drift_mask & CATEGORY_BIT[category]);
              return (
                <strong key={category} className={drifted ? "drift-chip" : undefined}>
                  {category}
                  {drifted ? " · drifted" : " · in sync"}
                </strong>
              );
            })}
          </div>

          {check.summary && <p className="summary">{check.summary}</p>}

          {check.findings.length > 0 && (
            <div>
              <h3>Findings reported by the leader and kept as evidence</h3>
              <ul className="findings">
                {check.findings.map((finding, index) => (
                  <li key={`${finding.category}-${index}`}>
                    <span className="finding-category">{finding.category}</span>
                    <code>{finding.name}</code>
                    {finding.docs_quote && <em>{finding.docs_quote}</em>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="source-links">
            <a href={check.docs_url} target="_blank" rel="noreferrer">
              documentation source
            </a>
            <a href={check.code_url} target="_blank" rel="noreferrer">
              code source
            </a>
            <a
              href={`${CONFIG.explorerUrl}/address/${CONFIG.contractAddress.toLowerCase()}`}
              target="_blank"
              rel="noreferrer"
            >
              contract on the explorer
            </a>
          </div>

          <details>
            <summary>Raw contract response</summary>
            <pre>{JSON.stringify(check, null, 2)}</pre>
          </details>
        </section>
      )}

      <section>
        <div className="section-heading">
          <div>
            <p className="step">03</p>
            <h2>How the gate decides</h2>
          </div>
          <p>Deterministic aggregation, bounded model scope.</p>
        </div>
        <ul className="rules">
          <li>
            The caller fixes both URLs, both fingerprints and the scope mask. The model cannot add a
            source, widen the scope or rewrite the schema.
          </li>
          <li>
            The model returns only two things that matter: whether the documentation exposes any
            checkable artifact, and one boolean per in-scope class saying whether a documented
            artifact of that class is genuinely absent from the code.
          </li>
          <li>
            Contract code turns those booleans into the canonical verdict, the drift mask and the
            reason code. A missing source produces SOURCE_UNAVAILABLE; a malformed answer produces
            UNVERIFIABLE with MODEL_OUTPUT_INVALID.
          </li>
          <li>
            Validators re-run the same evaluation and must agree on the canonical fields. Findings
            and summary stay non-canonical evidence, so a different wording never breaks consensus.
          </li>
        </ul>
        <p className="privacy-note">
          Contract source and the two demo inputs live in{" "}
          <a href={CONFIG.repoUrl} target="_blank" rel="noreferrer">
            milanoporte/docdrift
          </a>
          .
        </p>
      </section>

      <footer className="footer">
        DocDrift · {CONFIG.networkName} · read-only client · no wallet, no transaction from this page
      </footer>
    </main>
  );
}