require('@nomicfoundation/hardhat-toolbox');
const accounts = process.env.DEPLOYER_KEY ? [process.env.DEPLOYER_KEY] : [];
module.exports = {
  solidity: { version: '0.8.24', settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: 'paris' } },
  networks: {
    hardhat: { chainId: 677 }, // `npx hardhat node` stands in for BOT Chain in local tests
    botTestnet: { url: 'https://rpc.bohr.life', chainId: 968, accounts },
    botMainnet: { url: 'https://rpc.botchain.ai', chainId: 677, accounts },
  },
};
