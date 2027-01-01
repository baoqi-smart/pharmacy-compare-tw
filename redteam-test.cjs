// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
const {retail}=require('./engine.js');
const same=(a,b)=>({a:{name:'甲',qty:30,price:360,...a},b:{name:'乙',qty:60,price:540,...b},match:'same'});
class Element{
  constructor(){this.children=[];this.dataset={};this.style={};this.value='';this.checked=false;}
  set value(v){this.v=String(v)}
  get value(){return this.v}
  get valueAsNumber(){return this.v.trim()?Number(this.v):NaN}
  append(...v){this.children.push(...v)}
  appendChild(x){this.append(x);return x}
  replaceChildren(...v){this.children=v}
  setAttribute(k,v){this[k]=v}
  addEventListener(k,fn){this[k]=fn}
  get words(){return [this.textContent,...this.children.map(c=>c.words)].join(' ')}
}
const doc={createElement:()=>new Element(),createTextNode:textContent=>({textContent}),addEventListener(){}};
const now=new Date('2028-02-22T12:00:00Z');
class Clock extends Date {constructor(...args){super(...(args.length?args:[now]))}}
function usage(change={},d=same()){
 const window={},box=new Element();
 vm.runInNewContext(src('habit.js'),{window,document:doc,Date:Clock});
 const h=window.habit;h.mount(box);
 const record={...h.example(),...change};for(const k of Object.keys(record))if(record[k]===undefined)delete record[k];h.set(record);
 return {h:h.refresh(d),text:box.words};
}
test('0.30 與 0.10 × 3 沒有價差或假折扣，Skill 和主引擎一致',()=>{
 assert.equal(src('engine.js'),src('pharmacy-compare/scripts/engine.js'));
 const c=retail(same({price:.3,qty:3},{price:.1,qty:1})).comparison;
 assert.equal(c.buyBTotal,.3);assert.equal(c.actualCashDifference,0);assert.equal(c.unitGap,0);assert.equal(c.savingPct,0);
});
test('整包總支出超出可精算範圍就停止',()=>{
 assert.throws(()=>retail(same({qty:99999999},{qty:1,price:999999999999})),/精確/);
});
test('A 的 10 元用 3 單位，B 只用 2 單位，打平價最高 6.66 元',()=>{
 const code=src('app.js').match(/function parityCap\([^]*?\n\}/)[0];
 const cap=vm.runInNewContext('('+code+')');
 assert.equal(cap(10,3,2),6.66);assert.equal(cap(9.99,3,2),6.66);
});
test('0 用量、庫存足夠或取消需求時，首選零支出',()=>{
 for(const patch of [{used30:0},{stock:12},{stock:300},{daysWanted:0},{daysWanted:15,stock:6}]){
  const {h,text}=usage(patch);
  assert.equal(h.need,0);assert.equal(h.purchase.cost,0);assert.match(text,/補貨 0 包/);
 }
});
test('月用 12，庫存 2，90 天效期。先看 10 單位缺口，再辨認低單價大包反而浪費',()=>{
 const {h}=usage({stock:2});
 assert.equal(h.need,10);assert.equal(h.purchase.cost,360);assert.equal(h.aUsed,30);assert.equal(h.bUsed,34);assert.match(h.headline,/反而/);
});
test('開封期或效期縮短會淘汰便宜但不足量的包裝',()=>{
 const {h}=usage({openDaysA:15});
 assert.equal(h.aUsed,6);assert.equal(h.purchase.cost,540);
 const x=usage({expiryA:'2027-01-01',expiryB:'2027-01-01'}).h;
 assert.equal(x.aUsed,0);assert.equal(x.bUsed,0);assert.equal(x.purchase.cost,null);
});
test('低單位成本不等於本期最低支出，不重複套用一次券',()=>{
 const x=usage({used30:10},same({qty:10,price:100},{qty:25,price:125})).h;
 assert.ok(x.aEffective>x.bEffective);assert.equal(x.purchase.cost,100);
 const {h,text}=usage({used30:100});
 assert.equal(h.purchase.cost,null);assert.match(text,/單次折扣不能重複/);
});
test('缺值、成分差異不出補貨價。不存在的日期不得正規化成下個月',()=>{
 assert.equal(usage({stock:undefined},same()).h,null);
 assert.equal(usage({},same({mg:25},{mg:100})).h,null);
 assert.throws(()=>usage({expiryA:'2027-02-29'}),/日期/);
});
function page(file,expose){
 const html=src(file+'.html'),fields={};
 for(const m of html.matchAll(/id="([^"]+)"/g))fields[m[1]]=new Element();
 const document={...doc,getElementById:id=>fields[id]};
 if(fields.editor)fields.editor.querySelectorAll=()=>Object.values(fields);
 const win={addEventListener(){}};
 return vm.runInNewContext(html.split('<script>')[1].split('</script>')[0]+'\n({'+expose+'})',
  {document,window:win,Date:Clock,TextEncoder,localStorage:{getItem:()=>null},setInterval(){}},{filename:file+'.html'});
}
function overseas(){
 const obj=page('overseas','$,load,calculate,render');obj.load(true);
 return obj;
}
test('海外費用只加一次，扣損耗後兩種門檻取低值',()=>{
 const {$,calculate,render}=overseas();
 assert.equal(calculate().total,83952);assert.match($('target').textContent,/719.58/);
 $('goods').value=10.075;$('ship').value=0;$('fx').value=1;
 assert.equal(calculate().paid,1008);
 $('owaste').value=90;render();assert.equal($('threshold').hidden,true);assert.match($('headline').textContent,/不足/);
});
test('海外藥品、許可未核對、免查驗數量超限均不出價差',()=>{
 for(const [id,value] of [['kind','med'],['kind','health'],['kind','unknown'],['packs',13],['others',35]]){
  const {$,render}=overseas();$(id).value=value;render();assert.equal($('numbers').hidden,true);
 }
 const {$,calculate}=overseas();$('form').value='other';$('usd').value=1000;$('kg').value=6;
 assert.equal(calculate().total,83952);$('kg').value=6.01;assert.throws(calculate,/重量/);
});
test('低價免稅和食品查驗分開判斷，改運費後不得沿用舊完稅價格',()=>{
 const {$,calculate}=overseas();$('tax').value='exempt';$('eligible').checked=true;
 $('frequency').value=5;$('cif').value=2000;assert.equal(calculate().total,79952);
 $('frequency').value=6;assert.throws(calculate);$('frequency').value=5;$('cif').value=2000.01;assert.throws(calculate);
 $('cif').value=2000;$('editor').input({target:{id:'ship'}});assert.equal($('cif').value,'');assert.throws(calculate);
});
test('日曆跨閏日正好提前 7 天，無消耗、過期、庫存已空不匯出',()=>{
 const {plan,num,date,calendar}=page('refill','plan,num,date,calendar');
 const t=num('2028-02-22');
 const item={name:'測試🫛'.repeat(8)+';,\\\r\nATTENDEE:',start:date(t),end:'2028-03-06',stock:14,used:30,tag:'',id:'abc-123',rev:0};
 const res=plan(item,t);assert.equal(res.out-res.due,7);assert.equal(date(res.due),'2028-02-29');
 for(const change of [{stock:0},{stock:6},{used:0},{end:'2028-03-05'},{end:'2028-02-21'},{end:''}])assert.equal(plan({...item,...change},t).due,undefined);
 const data=calendar(item,res),lines=data.split('\r\n');
 assert.ok(lines.includes('DTSTART;VALUE=DATE:20280229'));assert.ok(lines.includes('DTEND;VALUE=DATE:20280301'));
 assert.ok(lines.includes('TRIGGER:PT9H'));assert.ok(lines.every(l=>Buffer.byteLength(l)<=75));assert.doesNotMatch(data,/\r\nATTENDEE:/);
});
