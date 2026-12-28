// Copies the ABI and bytecode the site uses, so /deploy ships exactly what the tests ran against.
const fs = require('fs'), path = require('path');
const a = require('../artifacts/contracts/ConditionReport.sol/ConditionReport.json');
const out = path.join(__dirname, '../../web/src/chain/ConditionReport.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ abi: a.abi, bytecode: a.bytecode }));
console.log('wrote', out, (a.deployedBytecode.length - 2) / 2, 'bytes deployed');
