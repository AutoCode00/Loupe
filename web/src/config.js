// Everything you change per deployment lives here.
const env = import.meta.env;

/** ConditionReport on BOT Chain mainnet. Deploy it at /deploy, then paste the address here. */
export const CONTRACT = env.VITE_CONTRACT ?? '';

/** The Cloudflare worker (photos, reports, AI). No trailing slash. */
export const WORKER = env.VITE_WORKER ?? '';

const MAINNET = {
  id: 677,
  name: 'BOT Chain',
  rpc: 'https://rpc.botchain.ai',
  explorer: 'https://scan.botchain.ai',
  coin: { name: 'BOT', symbol: 'BOT', decimals: 18 },
};
const TESTNET = {
  id: 968,
  name: 'BOT Chain Testnet',
  rpc: 'https://rpc.bohr.life',
  explorer: 'https://scan.bohr.life',
  coin: { name: 'tBOT', symbol: 'tBOT', decimals: 18 },
};
/** VITE_CHAIN=testnet builds against chain 968. VITE_RPC points at a local node for tests. */
export const CHAIN = { ...(env.VITE_CHAIN === 'testnet' ? TESTNET : MAINNET), ...(env.VITE_RPC && { rpc: env.VITE_RPC }) };

export const LINKS = {
  bot: 'https://botchain.ai',
  docs: 'https://dev-docs.botchain.ai/docs/Developers',
  faucet: 'https://faucet.botchain.ai/basic',
  telegram: 'https://t.me/BOTChainNetwork',
};
