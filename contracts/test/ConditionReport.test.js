const { expect } = require('chai');
const { ethers } = require('hardhat');
const { anyValue } = require('@nomicfoundation/hardhat-chai-matchers/withArgs');
const H = ethers.id('report');

describe('ConditionReport', () => {
  let c, owner, buyer, shop, all;
  beforeEach(async () => {
    all = await ethers.getSigners();
    [owner, buyer, shop] = all;
    c = await ethers.deployContract('ConditionReport');
    await c.addItem(0, 'Omega Seamaster', 1968);
  });
  const err = (tx, name) => expect(tx).to.be.revertedWithCustomError(c, name);

  it('adds items from id 1 and lists them by owner', async () => {
    await expect(c.connect(buyer).addItem(5, 'Lamp', 0)).to.emit(c, 'ItemAdded').withArgs(2, buyer.address, 5, 'Lamp', 0);
    const it = await c.getItem(1);
    expect([it.owner, it.kind, it.name, it.year]).to.eql([owner.address, 0n, 'Omega Seamaster', 1968n]);
    expect(await c.itemsOf(owner)).to.eql([1n]);
    await err(c.getItem(0), 'NotFound');
    await err(c.getItem(3), 'NotFound');
  });
  it('rejects bad items', async () => {
    await err(c.addItem(6, 'x', 0), 'BadInput');
    await err(c.addItem(0, '', 0), 'BadInput');
    await err(c.addItem(0, 'x'.repeat(81), 0), 'BadInput');
  });
  it('publishes, and keeps older reports untouched', async () => {
    await expect(c.publish(1, 2, 5, 'bafy1', H)).to.emit(c, 'Published').withArgs(1, 1, owner.address, 2, 5, 'bafy1', H);
    await c.publish(1, 3, 7, 'bafy2', ethers.id('two'));
    expect(await c.reportsOf(1)).to.eql([1n, 2n]);
    const r = await c.getReport(1);
    expect([r.item, r.by, r.grade, r.marks, r.cid, r.hash]).to.eql([1n, owner.address, 2n, 5n, 'bafy1', H]);
  });
  it('only lets the owner publish, with valid input', async () => {
    await err(c.connect(buyer).publish(1, 0, 0, 'b', H), 'NotOwner');
    await err(c.publish(9, 0, 0, 'b', H), 'NotFound');
    await err(c.publish(1, 5, 0, 'b', H), 'BadInput');
    await err(c.publish(1, 0, 0, '', H), 'BadInput');
    await err(c.publish(1, 0, 0, 'b'.repeat(101), H), 'BadInput');
    await err(c.publish(1, 0, 0, 'b', ethers.ZeroHash), 'BadInput');
  });
  it('countersigns once per wallet and never by the owner', async () => {
    await c.publish(1, 2, 5, 'b', H);
    await err(c.countersign(1, true, ''), 'OwnReport');
    await expect(c.connect(buyer).countersign(1, true, '')).to.emit(c, 'Countersigned').withArgs(1, buyer.address, true, '');
    await err(c.connect(buyer).countersign(1, false, 'x'), 'AlreadySigned');
    await err(c.connect(shop).countersign(1, false, ''), 'BadInput');
    await c.connect(shop).countersign(1, false, 'Crown is newer');
    const s = await c.signaturesOf(1);
    expect(s.map((x) => [x.by, x.matches, x.note])).to.eql([[buyer.address, true, ''], [shop.address, false, 'Crown is newer']]);
    await err(c.connect(shop).countersign(2, true, ''), 'NotFound');
  });
  it('limits notes by bytes, allowing 120 four-byte characters', async () => {
    await c.publish(1, 2, 5, 'b', H);
    await err(c.connect(buyer).countersign(1, true, 'x'.repeat(481)), 'BadInput');
    await c.connect(buyer).countersign(1, true, '🔎'.repeat(120));
  });
  it('stops at ten signatures', async () => {
    await c.publish(1, 2, 5, 'b', H);
    for (let i = 1; i <= 10; i++) await c.connect(all[i]).countersign(1, true, '');
    await err(c.connect(all[11]).countersign(1, true, ''), 'SignaturesFull');
    expect(await c.totals()).to.eql([1n, 1n, 10n]);
  });
  it('transfers the item, keeps reports, and still blocks the original publisher from signing', async () => {
    await c.addItem(1, 'Card', 0); await c.addItem(2, 'Camera', 0);
    await c.publish(1, 2, 5, 'b', H);
    await err(c.connect(buyer).transferItem(1, buyer), 'NotOwner');
    await err(c.transferItem(1, ethers.ZeroAddress), 'BadInput');
    await err(c.transferItem(1, owner), 'BadInput');
    await expect(c.transferItem(1, buyer)).to.emit(c, 'Transferred').withArgs(1, owner.address, buyer.address);
    expect(await c.itemsOf(owner)).to.eql([3n, 2n]);
    expect(await c.itemsOf(buyer)).to.eql([1n]);
    expect(await c.reportsOf(1)).to.eql([1n]);
    await err(c.countersign(1, true, ''), 'OwnReport');
    await err(c.connect(buyer).countersign(1, true, ''), 'OwnReport');
    await err(c.publish(1, 0, 0, 'b', H), 'NotOwner');
    await c.connect(buyer).publish(1, 0, 0, 'b2', H);
    await c.transferItem(3, buyer); await c.transferItem(2, buyer); await c.connect(buyer).transferItem(1, owner);
    expect(await c.itemsOf(owner)).to.eql([1n]);
    expect(await c.itemsOf(buyer)).to.eql([2n, 3n]);
  });
  it('takes no money', async () => {
    await expect(owner.sendTransaction({ to: await c.getAddress(), value: 1 })).to.be.reverted;
  });
});
