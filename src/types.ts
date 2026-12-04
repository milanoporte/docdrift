export type CheckStatus = "CREATED" | "COMPLETED";
export type Outcome = "OK" | "DRIFT" | "UNVERIFIABLE" | "SOURCE_UNAVAILABLE";
export type Category = "CLI_FLAG" | "COMMAND" | "ENDPOINT" | "ENV_VAR";

export const CATEGORY_BIT: Record<Category, number> = {
  CLI_FLAG: 1,
  COMMAND: 2,
  ENDPOINT: 4,
  ENV_VAR: 8,
};

export interface Finding {
  category: Category;
  name: string;
  docs_quote: string;
}

export interface DriftCheck {
  id: string;
  creator: string;
  project_name: string;
  docs_url: string;
  docs_fingerprint: string;
  code_url: string;
  code_fingerprint: string;
  category_mask: number;
  categories: Category[];
  status: CheckStatus;
  docs_available: boolean;
  code_available: boolean;
  canonical_outcome: "" | Outcome;
  drift_mask: number;
  drifted_categories: Category[];
  verdict: "" | Outcome;
  reason_code: string;
  summary: string;
  findings: Finding[];
}

export function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return 0;
}

export function normalizeCheck(raw: unknown): DriftCheck {
  const source = (raw ?? {}) as Record<string, unknown>;
  const categories = Array.isArray(source.categories) ? (source.categories as Category[]) : [];
  const drifted = Array.isArray(source.drifted_categories)
    ? (source.drifted_categories as Category[])
    : [];
  const findings = Array.isArray(source.findings) ? (source.findings as Finding[]) : [];
  return {
    id: String(source.id ?? ""),
    creator: String(source.creator ?? ""),
    project_name: String(source.project_name ?? ""),
    docs_url: String(source.docs_url ?? ""),
    docs_fingerprint: String(source.docs_fingerprint ?? ""),
    code_url: String(source.code_url ?? ""),
    code_fingerprint: String(source.code_fingerprint ?? ""),
    category_mask: toNumber(source.category_mask),
    categories,
    status: source.status === "COMPLETED" ? "COMPLETED" : "CREATED",
    docs_available: Boolean(source.docs_available),
    code_available: Boolean(source.code_available),
    canonical_outcome: (source.canonical_outcome ?? "") as "" | Outcome,
    drift_mask: toNumber(source.drift_mask),
    drifted_categories: drifted,
    verdict: (source.verdict ?? "") as "" | Outcome,
    reason_code: String(source.reason_code ?? ""),
    summary: String(source.summary ?? ""),
    findings,
  };
}

export function maskLabel(mask: number): string {
  const parts = (Object.keys(CATEGORY_BIT) as Category[]).filter((key) => mask & CATEGORY_BIT[key]);
  return parts.length ? parts.join(" | ") : "none";
}