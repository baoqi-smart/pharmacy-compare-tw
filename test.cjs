// SPDX-License-Identifier: AGPL-3.0-only
'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { retail } = require('./engine.js');
const sample = require('./data/example.json');

function near(actual, expected) {
  assert.ok(Number.isFinite(actual) &&
    Math.abs(actual - expected) <= 1e-10 * Math.max(1, Math.abs(expected)),
  `expected ${expected}, got ${actual}`);
}

function input() {
  return {
    a: {name: '示範甲', price: 10, qty: 7},
    b: {name: '示範乙', price: 4, qty: 3},
    match: 'same'
  };
}

test('虛構範例：每錠較便宜，整包需多付 180 元', () => {
  const {a, b, comparison: c, scenario: s} = retail(sample);
  assert.equal(a.unitPrice, 12);
  assert.equal(b.unitPrice, 9);
  near(a.perGram, 120);
  near(b.perGram, 90);
  near(c.equivalentB, 270);
  near(c.savingPct, 25);
  assert.equal(c.buyBPacks, 1);
  assert.equal(c.buyBTotal, 540);
  assert.equal(c.leftover, 30);
  assert.equal(c.actualCashDifference, -180);
  assert.equal(s.grossLow, 90);
  assert.equal(s.grossHigh, 180);
  near(s.rateLowPct, 25);
  near(s.rateHighPct, 50);
});

test('分數單價不先捨入，未滿一包向上取整', () => {
  const {comparison: c, scenario} = retail(input());
  near(c.unitGap, 2 / 21);
  near(c.equivalentB, 28 / 3);
  near(c.savingPct, 100 / 15);
  assert.equal(c.buyBPacks, 3);
  assert.equal(c.buyBTotal, 12);
  assert.equal(c.leftover, 2);
  assert.equal(c.actualCashDifference, -2);
  assert.equal(scenario, null);
});

test('可整除時不多買一包，保留小數金額', () => {
  const x = input();
  x.a.qty = 6;
  x.a.price = 10.1;
  x.b.price = 4.35;
  const c = retail(x).comparison;
  assert.equal(c.buyBPacks, 2);
  assert.equal(c.leftover, 0);
  near(c.buyBTotal, 8.7);
  near(c.equivalentB, 8.7);
  near(c.actualCashDifference, 1.4);
});

test('含量不同不可標同款，相似或待確認都不給省款估計', () => {
  const x = input();
  x.a.mg = 2.5;
  x.b.mg = 5;
  assert.throws(() => retail(x), /含量/);
  for (const match of ['similar', 'unknown']) {
    const out = retail({...x, match});
    assert.equal(out.comparison, null);
    near(out.a.perGram, 10000 / 17.5);
    near(out.b.perGram, 4000 / 15);
  }
});

test('毫克數須成對提供且為合理正數', () => {
  for (const side of ['a', 'b']) {
    const x = input();
    x.match = 'similar';
    x[side].mg = 100;
    assert.throws(() => retail(x), /含量/);
  }
  for (const mg of [0, -1, NaN, Infinity, 1e-7, '20', null]) {
    const x = input();
    x.a.mg = x.b.mg = mg;
    assert.throws(() => retail(x), /含量/);
  }
});

test('拒絕名稱、價格、包裝數量或商品關係錯誤的輸入', () => {
  for (const side of ['a', 'b']) {
    for (const patch of [
      {name: '  '}, {price: 0}, {price: -1}, {price: '17'}, {price: Infinity},
      {qty: 2.5}, {qty: 0}, {qty: -2}, {qty: 1e8}
    ]) {
      const x = input();
      Object.assign(x[side], patch);
      assert.throws(() => retail(x));
    }
  }
  assert.throws(() => retail({...input(), match: 'maybe'}));
});

test('成本範圍只適用 A，允許虧損情境，拒絕顛倒或缺值', () => {
  const s = retail({...input(), costLow: 0, costHigh: 12.5}).scenario;
  near(s.rateLowPct, -25);
  near(s.rateHighPct, 100);
  near(s.grossLow, -2.5);
  near(s.grossHigh, 10);
  for (const patch of [
    {costLow: 0}, {costHigh: 10}, {costLow: 2, costHigh: 1},
    {costLow: -1, costHigh: 10}, {costLow: 0, costHigh: Infinity}
  ]) assert.throws(() => retail({...input(), ...patch}), /成本/);
});
