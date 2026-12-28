import { BrowserProvider, Contract, ContractFactory, Interface, JsonRpcProvider, keccak256, toUtf8Bytes } from 'ethers';
import art from './ConditionReport.json';
import { CHAIN, CONTRACT } from '../config.js';

export { keccak256, toUtf8Bytes };
export const live = Boolean(CONTRACT);
const reader = new JsonRpcProvider(CHAIN.rpc, CHAIN.id, { staticNetwork: true, batchMaxCount: 10 });
const read = live ? new Contract(CONTRACT, art.abi, reader) : null;
const face = new Interface(art.abi);

/** Errors carry a sentence a person can act on. */
export class ChainError extends Error { constructor(code, text) { super(text); this.code = code; } }
const NO = {
  NotFound: 'That number isn’t on the contract.',
  NotOwner: 'Only the wallet that owns this item can do that.',
  OwnReport: 'You can’t countersign your own item or your own report. Ask someone else to look.',
  AlreadySigned: 'This wallet has already signed this report.',
  SignaturesFull: 'This report already has ten signatures.',
  BadInput: 'The contract didn’t accept that. Check the text length and try again.',
};
export function explain(e) {
  if (e instanceof ChainError) return e;
  const code = e?.code ?? e?.info?.error?.code;
  if (code === 'ACTION_REJECTED' || code === 4001) return new ChainError('rejected', 'You closed the request in MetaMask. Nothing was sent.');
  const data = e?.data ?? e?.info?.error?.data?.data ?? e?.info?.error?.data ?? e?.error?.data;
  if (typeof data === 'string' && data.length >= 10) {
    const err = face.parseError(data);
    if (err && NO[err.name]) return new ChainError(err.name, NO[err.name]);
  }
  if (code === 'INSUFFICIENT_FUNDS') return new ChainError('gas', `This wallet doesn’t have enough ${CHAIN.coin.symbol} for gas.`);
  if (code === 'CALL_EXCEPTION' && e.receipt) return new ChainError('failed', 'The transaction reached the chain but failed. Nothing was saved.');
  if (code === 'TIMEOUT') return new ChainError('slow', 'The chain is taking longer than usual. Check MetaMask before you try again.');
  if (code === 'NETWORK_ERROR' || code === 'SERVER_ERROR') return new ChainError('network', 'BOT Chain didn’t answer. Try again in a moment.');
  console.error(e);
  return new ChainError('unknown', 'Something went wrong while talking to the chain. Try again.');
}

// ---- wallet
const eth = () => window.ethereum;
export const wallet = { address: null, right: false };
const listeners = new Set();
export const onWallet = (fn) => { listeners.add(fn); fn(wallet); return () => listeners.delete(fn); };
const tell = () => listeners.forEach((fn) => fn(wallet));
export const hasWallet = () => Boolean(eth());

async function refresh(accounts) {
  accounts ??= await eth().request({ method: 'eth_accounts' });
  wallet.address = accounts[0] ? (await import('ethers')).getAddress(accounts[0]) : null;
  wallet.right = Number(await eth().request({ method: 'eth_chainId' })) === CHAIN.id;
  tell();
}
export async function initWallet() {
  if (!eth()) return;
  eth().on?.('accountsChanged', (a) => refresh(a));
  eth().on?.('chainChanged', () => refresh());
  if (localStorage.getItem('loupe:wallet') === '1') await refresh().catch(() => {});
}
export async function connect() {
  if (!eth()) throw new ChainError('none', 'MetaMask isn’t installed in this browser. You can still read reports.');
  try {
    await refresh(await eth().request({ method: 'eth_requestAccounts' }));
    localStorage.setItem('loupe:wallet', '1');
    if (!wallet.right) await switchChain();
  } catch (e) { throw explain(e); }
  return wallet.address;
}
export function forget() { localStorage.removeItem('loupe:wallet'); wallet.address = null; tell(); }
export async function switchChain() {
  const chainId = '0x' + CHAIN.id.toString(16);
  try {
    await eth().request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
  } catch (e) {
    if (e?.code === 4001) throw explain(e);
    // 4902, or a mobile wallet that reports an unknown chain another way
    await eth().request({ method: 'wallet_addEthereumChain', params: [{ chainId, chainName: CHAIN.name, nativeCurrency: CHAIN.coin, rpcUrls: [CHAIN.rpc], blockExplorerUrls: [CHAIN.explorer] }] });
  }
  await refresh();
  if (!wallet.right) throw new ChainError('chain', `Switch MetaMask to ${CHAIN.name} (chain ID ${CHAIN.id}) and try again.`);
}

async function signer() {
  if (!wallet.address) await connect();
  if (!wallet.right) await switchChain();
  return new BrowserProvider(eth(), CHAIN.id).getSigner();
}
/** Sends one contract call. onSent fires once MetaMask has handed it to the chain. */
async function send(name, args, onSent) {
  try {
    if (!live) throw new ChainError('off', 'The contract isn’t live yet, so nothing can be written to the chain.');
    const c = new Contract(CONTRACT, art.abi, await signer());
    const tx = await c[name](...args);
    onSent?.(tx.hash);
    const receipt = await tx.wait(1, 120_000);
    return { hash: tx.hash, events: receipt.logs.map((l) => face.parseLog(l)).filter(Boolean) };
  } catch (e) { throw explain(e); }
}
const idFrom = (r, event) => Number(r.events.find((e) => e.name === event).args.id);
export const addItem = async (kind, name, year, sent) => idFrom(await send('addItem', [kind, name, year || 0], sent), 'ItemAdded');
export const publish = async (item, grade, marks, cid, hash, sent) => idFrom(await send('publish', [item, grade, marks, cid, hash], sent), 'Published');
export const countersign = (report, matches, note, sent) => send('countersign', [report, matches, note], sent);
export const transferItem = (item, to, sent) => send('transferItem', [item, to], sent);

export async function deploy(onSent) {
  try {
    const c = await new ContractFactory(art.abi, art.bytecode, await signer()).deploy();
    onSent?.(c.deploymentTransaction().hash);
    await c.waitForDeployment();
    return await c.getAddress();
  } catch (e) { throw explain(e); }
}

// ---- reads
const need = () => { if (!read) throw new ChainError('off', 'The contract isn’t live yet.'); return read; };
const guard = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { throw explain(e); } };
const n = Number;
export const getItem = guard(async (id) => { const i = await need().getItem(id); return { id: n(id), owner: i.owner, kind: n(i.kind), name: i.name, year: n(i.year), at: n(i.getValue('at')) }; });
export const getReport = guard(async (id) => { const r = await need().getReport(id); return { id: n(id), item: n(r.item), by: r.by, grade: n(r.grade), marks: n(r.marks), cid: r.cid, hash: r.hash, at: n(r.getValue('at')) }; });
export const signaturesOf = guard(async (id) => (await need().signaturesOf(id)).map((s) => ({ by: s.by, matches: s.matches, note: s.note, at: n(s.getValue('at')) })));
export const reportsOf = guard(async (item) => (await need().reportsOf(item)).map(n));
export const itemsOf = guard(async (owner) => (await need().itemsOf(owner)).map(n));
export const totals = guard(async () => { const [items, reports, countersigned] = await need().totals(); return { items: n(items), reports: n(reports), countersigned: n(countersigned) }; });
/** The newest item that has two or more reports, for the compare section. */
export const comparable = guard(async () => {
  const { reports } = await totals();
  const seen = new Set();
  for (let id = reports; id > 0 && id > reports - 12; id--) {
    const { item } = await getReport(id);
    if (seen.has(item)) continue;
    seen.add(item);
    if ((await reportsOf(item)).length > 1) return item;
  }
  return null;
});
