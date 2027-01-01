'use strict';
function requireValue(v,msg){ if(!v) throw new Error(msg); }
function numberOK(x,zero=false){return Number.isFinite(x)&&x<1e12&&(zero?x>=0:x>0)}
function goodName(s){return typeof s==='string'&&s.trim().length>0&&s.length<=200}
function estimate(total,low,high){
  requireValue(numberOK(low,true)&&numberOK(high,true)&&low<=high,'請核對成本上下限，金額須小於一兆，且上限不可低於下限。');
  return {costLow:low,costHigh:high,grossLow:total-high,grossHigh:total-low,
         rateLowPct:(total-high)/total*100,rateHighPct:(total-low)/total*100,
         note:'依輸入的成本假設試算，並非業者已確認的毛利或淨利。'};
}
function retail({a,b,match,costLow,costHigh}){
  requireValue(['same','similar','unknown'].includes(match),'請選擇商品關係。');
  const hasMg = a?.mg!==undefined||b?.mg!==undefined;
  function pack(p){
    requireValue(goodName(p?.name),'請輸入兩款商品名稱。');
    requireValue(numberOK(p.price)&&Number.isSafeInteger(p.qty)&&p.qty>0&&p.qty<1e8,'每包實付須大於零，數量須為正整數。');
    if(hasMg)requireValue(numberOK(p.mg)&&p.mg>=0.000001,'兩款都須填寫每單位含量，或全部留白。');
    return {name:p.name,price:p.price,qty:p.qty,unitPrice:p.price/p.qty,...(hasMg?{mg:p.mg,perGram:p.price*1000/(p.qty*p.mg)}:{})};
  }
  const A=pack(a),B=pack(b);
  if(match==='same')requireValue(A.mg===B.mg,'每單位含量不同，請改選「成分相近」或核對標示。');
  const packs=Math.ceil(A.qty/B.qty);
  // Keep checkout amounts in integer cents even when fractional unit prices repeat.
  const ac=Math.round(A.price*100),bc=Math.round(B.price*100);
  const exact=ac/100===A.price && bc/100===B.price;
  if(match==='same')requireValue(Number.isSafeInteger(Math.round(B.price*100)*packs),'整筆金額超出精確計算範圍。');
  const tie=exact && BigInt(ac)*BigInt(B.qty)===BigInt(bc)*BigInt(A.qty);
  const comparison=match==='same'?{
    equivalentB:B.unitPrice*A.qty, unitGap:tie?0:A.unitPrice-B.unitPrice,
    savingPct:tie?0:(1-B.unitPrice/A.unitPrice)*100,
    buyBPacks:packs,buyBTotal:exact?bc*packs/100:packs*B.price,leftover:packs*B.qty-A.qty,
    actualCashDifference:exact?(ac-bc*packs)/100:A.price-packs*B.price
  }:null;
  const scenario=costLow===undefined&&costHigh===undefined?null:estimate(A.price,costLow,costHigh);
  return {a:A,b:B,match,comparison,scenario,note:comparison?'同品依使用者確認，整包支出以至少買足 A 的數量計算。多包試算假設每包皆同價，限用一次的折扣請以整筆實付另算。':'分列單價，不推論可替代性或可省金額。'};
}
if(typeof module!=='undefined')module.exports={retail};
