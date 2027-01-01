// SPDX-License-Identifier: AGPL-3.0-only
(function () {
  'use strict';
  const c = n=>Math.round(n*100);
  const valid = n=>Number.isFinite(n)&&n>=0&&n<1e12&&c(n)/100===n;
  const money = n=>'NT$'+(n/100).toLocaleString('zh-TW',{maximumFractionDigits:2});
  function element(parent,tag,label,classes) {
    const x=document.createElement(tag);
    if(classes)x.className=classes;
    if(label!==undefined)x.textContent=label;
    parent.appendChild(x);return x;
  }
  function pair(parent,label,value) {
    const row=element(parent,'div','','line row');
    element(row,'span',label);
    element(row,'strong',value);
  }
  function compare(input,qty,confirmed=true) {
    const sources=new Map();
    if(!Array.isArray(input))return [];
    for(const row of input){
      if(!row||row.confirmed!==confirmed||typeof row.alias!=='string'||!row.alias.trim()||
        !valid(row.price)||row.price===0||!valid(row.extra))continue;
      if(!Number.isSafeInteger(row.qty)||row.qty<1||qty%row.qty!==0)continue;
      const total=c(row.price)*(qty/row.qty)+c(row.extra);
      if(!Number.isSafeInteger(total)||total<=0)continue;
      const key=row.alias.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
      if(!sources.has(key)||sources.get(key)>total)sources.set(key,total);
    }
    return Array.from(sources.values()).sort((a,b)=>a-b);
  }
  function script(parent,text) {
    const lab=element(parent,'label','向店家詢問','spaced');
    const box=element(lab,'textarea');box.rows=4;box.value=text;
    const row=element(parent,'div','','actions spaced noprint');
    const copy=element(row,'button','複製文字','compact');
    copy.type='button';
    const status=element(row,'small','');status.setAttribute('role','status');
    box.oninput=()=>{status.textContent='';};
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(box.value);status.textContent='已複製，請核對後自行傳送。';}
      catch{box.focus();box.select();status.textContent='已選取，請手動複製。';}
    };
  }
  window.negotiation=function negotiation(el,ctx={}) {
    if(!el)return;
    const parent=document.createElement('div');parent.setAttribute('data-ignore','');
    el.replaceChildren(parent);
    const caution=typeof ctx.caution==='string'?ctx.caution.trim():'';
    const q=ctx.qty;
    if(Number.isSafeInteger(q)&&q>0&&q<1e8){
      const low=compare(ctx.offers,q,false)[0],sure=compare(ctx.offers,q)[0];
      if(low!==undefined){
        const cap=Math.min(low,sure??Infinity,valid(ctx.base)&&ctx.base>0?c(ctx.base):Infinity);
        const lead=element(parent,'div','','tile');
        element(lead,'strong','待核最低線索 '+money(low));
        element(lead,'p','可拿來開價。規格、費用或有效性未確認，不代表現貨成交價。');
        script(lead,'您好，同規格共 '+q+' 單位，不加購、不綁會員，我的目標是含所有費用 '+money(cap)+' 以內。能否按這個條件報價？超過就先不下單。');
      }
    }
    if(caution){
      const warning=element(parent,'div','','error');
      element(warning,'strong','先暫緩購買，重新確認需要的數量');
      element(warning,'p',caution).style.overflowWrap='anywhere';
      script(parent,'您好，我先不購買，想確認有沒有較小包裝。可以提供品名、每包數量、到期日及不綁多件優惠的實付金額嗎？謝謝。');
      return;
    }
    const qty=ctx.qty;
    if(!valid(ctx.base)||ctx.base===0||!Number.isSafeInteger(qty)||qty<=0||qty>=1e8){
      element(parent,'p','請先填寫 A 的整包實付與數量。金額最多兩位小數。','hint');return;
    }
    const base=c(ctx.base),totals=compare(ctx.offers,qty),n=totals.length;
    element(parent,'p','只採計已確認同品規、整包剛好買足 '+qty+' 單位的含運實付。請核對報價仍有效，每家用不同代稱，同名取最低額。','hint');
    if(!n){
      element(parent,'p','尚無可比的獨立報價，先詢問單包優惠及含運價。','spaced');
      script(parent,'您好，這個品項若只買 '+qty+' 單位，不加購也不綁會員，是否有單包折扣或免運？請提供同規格商品的最後實付及效期，謝謝。');
      return;
    }
    const best=totals[0],gap=base-best;
    const mid=Math.floor(n/2);
    const median=n%2?totals[mid]:totals[mid-1]+Math.round((totals[mid]-totals[mid-1])/2);
    pair(parent,'最低可比總額（'+n+' 家）',money(best));
    if(n>1)pair(parent,'中位數（僅供統計）',money(median));
    let ask;
    if(gap>0){
      const pct=100*gap/base;
      pair(parent,'可爭取的價差',money(gap)+'（'+(pct<0.01?'低於 0.01':pct.toLocaleString('zh-TW',{maximumFractionDigits:2}))+'%）');
      element(parent,'p','請對方比照 '+money(best)+'。已核對的同條件最低價就是上限。不跟價就換店，或者先不買。不要為了折扣多買。','spaced');
      ask='您好，我想買同品規共 '+qty+' 單位，想請問您能否比照含運實付 '+money(best)+'？若有條件限制，麻煩一併說明效期、運費和單次購買的優惠。謝謝。';
    }else{
      element(parent,'p',gap===0?'目前與最低可比價相同。':'目前已比最低可比價低 '+money(-gap)+'。','spaced');
      element(parent,'p','目前沒有更低報價支持進一步折讓，可優先核對效期與供貨條件。','hint');
      ask='您好，請確認這個實付金額是否包含運費、是否需要額外加購，以及商品效期與可取貨時間。謝謝。';
    }
    element(parent,'p','不買也可以。超過預算或不確定是否需要，就先離開。','hint');
    element(parent,'p','價差依輸入的報價試算，無法據此認定業者毛利或保證折讓。','hint');
    script(parent,ask);
  };
})();

