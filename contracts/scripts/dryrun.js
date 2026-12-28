// Asks each live chain to run the constructor without sending anything: proves it accepts the opcodes, and prices it.
const { bytecode, deployedBytecode } = require('../artifacts/contracts/ConditionReport.sol/ConditionReport.json');
const { JsonRpcProvider, formatEther } = require('ethers');
(async () => {
  for (const [name, url, id] of [['mainnet', 'https://rpc.botchain.ai', 677], ['testnet', 'https://rpc.bohr.life', 968]]) {
    const p = new JsonRpcProvider(url, id, { staticNetwork: true });
    const code = await p.call({ data: bytecode });
    const gas = await p.estimateGas({ data: bytecode });
    const price = BigInt(await p.send('eth_gasPrice', []));
    console.log(name, 'code matches:', code === deployedBytecode, '| gas', gas.toString(), '| cost', formatEther(gas * price), 'BOT');
    p.destroy();
  }
})();
