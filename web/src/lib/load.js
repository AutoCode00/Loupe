import { getReport, keccak256 } from '../chain/index.js';
import { cidOf, fileUrl, readReport } from './report.js';

/** Fetches a published report and checks the file against what the contract recorded. */
export async function load(id) {
  const chain = await getReport(id);
  const out = { chain, report: null, checks: { file: false, hash: false, facts: false }, problem: null };
  let bytes;
  try {
    const res = await fetch(fileUrl(chain.cid));
    if (!res.ok) throw new Error(res.status);
    bytes = new Uint8Array(await res.arrayBuffer());
  } catch { out.problem = 'missing'; return out; }
  out.checks.file = (await cidOf(bytes)) === chain.cid;
  out.checks.hash = keccak256(bytes) === chain.hash;
  if (!out.checks.hash) { out.problem = 'changed'; return out; }
  try { out.report = readReport(JSON.parse(new TextDecoder().decode(bytes))); } catch { /* handled below */ }
  if (!out.report) { out.problem = 'unreadable'; return out; }
  out.checks.facts = out.report.grade === chain.grade && out.report.marks.length === chain.marks;
  return out;
}
