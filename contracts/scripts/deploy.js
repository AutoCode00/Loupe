// npx hardhat run scripts/deploy.js --network botTestnet   (DEPLOYER_KEY in the environment)
const { ethers, network } = require('hardhat');
(async () => {
  const c = await ethers.deployContract('ConditionReport');
  await c.waitForDeployment();
  console.log(`ConditionReport on ${network.name}: ${await c.getAddress()}`);
})().catch((e) => { console.error(e); process.exit(1); });
