'use strict';
const assert=require('node:assert/strict');
const {parseLabel}=require('./importer.js');
const tests=[
  ['特價 NT$1,280 / 60粒 / 每2粒含葉黃素20 mg',{price:1280,qty:60,mg:10}],
  ['特價 ＮＴ＄１，２８０　６０粒　每２粒含葉黃素２０ ｍｇ',{price:1280,qty:60,mg:10}],
  ['NT$1,280 60 粒 1,200元',{qty:60}],
  ['30 顆，每顆含 DHA 500mg',{qty:30,mg:500}],
  ['價格：990元 / 60粒 / 每一顆 0.7毫克',{price:990,qty:60,mg:0.7}],
  ['每2粒含20 mg',{mg:10}],
  ['原價 NT$1500 特價 $800 / 100粒',{qty:100}],
  ['30粒 每粒含EPA 200mg、DHA 100mg',{qty:30}],
  ['60顆 每份含葉黃素20mg',{qty:60}],
  ['買一送一 30粒 $880',{}],
  ['特價$500 30顆 60粒',{price:500}],
  ['US$20 60粒',{qty:60}],
  ['價格：-100元 30粒',{qty:30}],
  ['NT$1,20 60粒',{qty:60}],
  ['NT$999 60粒 每粒8~12mg',{price:999,qty:60}],
  ['NT$390\n400mg',{price:390}],
  [null,{}],['x'.repeat(5000),{}],['',{}]
];
for(const [s,expected] of tests) assert.deepEqual(parseLabel(s),expected,String(s).slice(0,100));
console.log('parseLabel PASS',tests.length);
