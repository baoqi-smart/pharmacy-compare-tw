'use strict';
// Parse a single transcribed price label. Do not infer ingredient identity or equivalence.
function parseLabel(text) {
  const result = {};
  if (typeof text !== 'string' || !text.trim() || text.length > 4096) return result;
  const s = text.normalize('NFKC').replace(/\s+/gu,' ').trim();
  if (s.length>4096 || /[\x00-\x1f\u202a-\u202e\u2066-\u2069]/u.test(s)) return result;
  const value = token => Number(token.replace(/,/g,''));
  const digits = '(?:[0-9]{1,3}(?:,[0-9]{3}){1,3}|[0-9]{1,12})';
  const decimal = digits + '(?:\\.[0-9]{1,6})?';
  const unit = '(?:粒|錠|顆|片|包|袋|支|瓶|入|枚|條|份|罐)';
  const blocked = /買.{0,8}送|贈|加購|折抵|第二件|第2件|任選|滿.{1,8}折|組合價|[二兩三四五六七八九十] *(?:盒|袋|包|瓶|罐)|[+×*]|[0-9] *[xX] *[0-9]|[0-9] *(?:盒|瓶|包|袋|罐) *[xX]/u.test(s);
  // Require a currency/price marker. Multiple prices and conditional deals are not resolved.
  const prefix='(?:NT\\s*\\$|NTD|TWD|新台幣|新臺幣|\\$|特價|實付|優惠價|售價|價格|定價|原價|會員價)';
  const money = new RegExp('(?:'+prefix+' *:? *('+decimal+')(?![0-9.,])|(?:^|[^0-9.,+/~-])('+decimal+') *元)','gi');
  const matches = [...s.matchAll(money)];
  const prices = matches.map(m=>value(m[1]||m[2]));
  const range = matches.some(m=>/[~–—至-] *$/u.test(s.slice(0,m.index)) ||
      /^ *(?:[~–—至-]|起)/u.test(s.slice(m.index+m[0].length)));
  if (!blocked && !range && !/US\$|USD|港幣|人民幣|日圓|日幣|HK\$|元起|折扣|折價/i.test(s) &&
      prices.length===1 && prices[0]>0 && prices[0]<1e12) result.price=prices[0];
  // Detach a per-serving declaration before counting package units.
  const doses = [...s.matchAll(new RegExp('每 *(?:一|('+digits+'))? *('+unit+')','gu'))];
  const quantities = [];
  for (const m of s.matchAll(new RegExp('('+digits+') *('+unit+')','gu'))) {
    const left=s.slice(0,m.index);
    if (/(?:(?:每|每日|每次|建議|用量|[~–—+-]) *|[0-9.]|[0-9],)$/u.test(left)) continue;
    quantities.push({qty:value(m[1]),unit:m[2]});
  }
  if (!blocked && quantities.length===1 && quantities[0].qty>0 && quantities[0].qty<1e8 &&
      !new RegExp('[0-9] *(?:~|-|至|–|—) *'+digits+' *'+unit,'u').test(s)) result.qty=quantities[0].qty;
  const weights=[...s.matchAll(new RegExp('('+decimal+') *(?:mg(?![a-z])|毫克)','giu'))];
  if (doses.length===1 && weights.length===1) {
    const dose=doses[0], weight=weights[0];
    const gap=s.slice(dose.index+dose[0].length,weight.index);
    const equivalent = x=>['顆','粒'].includes(x)?'粒':x;
    const n=value(dose[1]||'1');
    const mg=value(weight[1])/n;
    const qtyUnit=quantities.length===1 ? quantities[0].unit : null;
    if (weight.index>=dose.index+dose[0].length && gap.length<=36 && !/(?:[0-9.,]|[~+/–—-] *)$/u.test(gap)
        && !/[／/;。]/u.test(gap) && (!qtyUnit || qtyUnit==='入' || equivalent(qtyUnit)===equivalent(dose[2]))
        && mg>=0.000001 && mg<1e12 && n>0 && (!result.qty || n<=result.qty)) result.mg=mg;
  }
  return result;
}
if(typeof module!=='undefined') module.exports={parseLabel};
