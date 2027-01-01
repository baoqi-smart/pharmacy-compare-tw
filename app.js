// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const appKey='pharmacy-compare-tw-v1-';
const packs=['a','b'];
const opt=id=>str(id)===''?undefined:num(id);
const nameKey=d=>JSON.stringify([d.a.name.trim().normalize('NFKC'),d.ingredient||'',d.a.mg??'']);
let waste=[],page='packs';
$('pair').innerHTML=packs.map(k=>'<div class="pack"><h3 class="tag '+k+'">'+k.toUpperCase()+' 包裝</h3>'+
  [['name','商品名稱','text'],['price','整包實付（元）','number'],['qty','每包粒數','number'],['mg','每粒含量 mg（選填）','number']].map(([id,label,t])=>
    '<label>'+label+'<input id="'+k+id+'" type="'+t+'" '+(t==='text'?'maxlength="200"':'inputmode="decimal" step="any" min="0"')+'></label>').join('')+'</div>').join('');
function blank(){return {a:{name:''},b:{name:''},match:'unknown'}}
function sample(){return {
 a:{name:'甲牌葉黃素',price:360,qty:30,mg:10},b:{name:'甲牌葉黃素',price:540,qty:60,mg:10},ingredient:'葉黃素',match:'same',
 acode:'',bcode:'',note:'',habit:window.habit.example(),waste:[],
 offers:[{alias:'甲店（範例）',price:295,extra:5,qty:30,confirmed:true},{alias:'乙店（範例）',price:310,extra:20,qty:30,confirmed:true},{alias:'丙店（範例）',price:348,extra:0,qty:30,confirmed:true}]
}}
function capture(){
 const p=k=>({name:str(k+'name'),price:opt(k+'price'),qty:opt(k+'qty'),mg:opt(k+'mg')});
 return {a:p('a'),b:p('b'),ingredient:str('ingredient'),match:str('match'),acode:str('acode'),bcode:str('bcode'),note:str('note'),
 habit:window.habit.get(),waste:waste.map(r=>({...r})),offers:window.offers.get(),target:opt('target'),costLow:opt('low'),costHigh:opt('high')}
}
function validateDraft(d){
 const check=(x,max)=>typeof x==='string'&&x.length<=max,number=x=>x===undefined||Number.isFinite(x);
 if(!d||!['unknown','same','similar'].includes(d.match)||!packs.every(k=>check(d[k]?.name,200)&&[d[k].price,d[k].qty,d[k].mg].every(number)&&check(d[k+'code']??'',20))
 ||!check(d.ingredient??'',90)||!check(d.note??'',300)||![d.costLow,d.costHigh,d.target].every(number))throw Error('請核對試算格式。');
 window.offers.validate(d.offers??[]);window.habit.validate(d.habit??{});
 if(!Array.isArray(d.waste??[])||(d.waste??[]).length>200||!(d.waste??[]).every(r=>r&&Number.isSafeInteger(r.ts)&&Number.isSafeInteger(r.qty)&&r.qty>0&&Number.isSafeInteger(r.left)&&r.left>=0&&r.left<=r.qty&&check(r.key,900)))throw Error('請核對使用紀錄。');
}
function validateSave(d){validateDraft(d); retail(d)}
function describe(d){return [d.a.name+' / '+d.b.name, packs.map(k=>[d[k+'code'],d[k].qty+' 粒',cash(d[k].price)].filter(Boolean).join(' ')).join(' ・ ')]}
function fromJSON(raw){return raw?.data??raw}
function switchPage(next){
 page=next;
 for(const button of document.querySelectorAll('[data-page]')){
   const selected=button.dataset.page===page;
   button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));
   $(button.dataset.page).hidden=!selected;
 }
 $('negotiate').hidden=page!=='stores';
}
function loadForm(d){
 validateDraft(d);for(const k of packs)for(const f of ['price','qty','mg','name'])set(k+f,d[k][f]);
 for(const f of ['ingredient','match','acode','bcode','note','target'])set(f,d[f]);
 set('low',d.costLow);set('high',d.costHigh);set('oldQty','');set('oldLeft','');
 window.habit.set(d.habit??{});waste=(d.waste??[]).map(r=>({...r}));
 window.offers.set(d.offers??[]);switchPage('packs');
}
function clearContext(){
 window.habit.set({});window.offers.set([]);set('low','');set('high','');set('target','');set('note','');set('match','unknown')
}
function beforeEdit(e){
 const id=e.target.id;
 if(['aname','bname','amg','bmg','ingredient','acode','bcode'].includes(id)){
   set('match','unknown');
   if(['aname','acode','ingredient','amg'].includes(id))clearContext();
   else window.habit.set({});
 }
 if(id==='aqty'){set('low','');set('high','');set('acode','')}
 if(id==='bqty')set('bcode','');
}
function history(d){
 const key=nameKey(d),all=new Map();
 for(const rows of [waste,...saved.filter(r=>!r.demo&&!isDemo).map(r=>r.data.waste??[])])
   for(const row of rows)if(row.key===key)all.set(row.ts,row);
 const recent=[...all.values()].sort((a,b)=>b.ts-a.ts).slice(0,3),count=recent.filter(r=>r.left>0).length;
 const text=!recent.length?'還沒有這項商品的用完紀錄。':'最近 '+recent.length+' 包，有 '+count+' 包沒用完，共剩 '+recent.reduce((s,r)=>s+r.left,0)+' 粒。'+(count>=2?'先盤點庫存，考慮小包或延後購買。':'');
 $('pastWaste').innerHTML='<p class="hint">'+safe(text)+'</p>'+recent.map(r=>line(new Date(r.ts).toLocaleDateString('zh-TW'),'剩 '+r.left+' / '+r.qty+' 粒')).join('');
 return count>=2?text:'';
}
function parityCap(price,usedA,usedB){
 const cents=Math.round(price*100);
 if(cents/100===price)return Number(BigInt(cents)*BigInt(usedB)/BigInt(usedA))/100;
 return Math.floor(price*usedB*100/usedA)/100;
}
function hero(title,lead,info){
 const html='<div class="hero" aria-live="polite"><small>'+safe(title)+'</small><div class="big">'+safe(lead)+'</div><p>'+safe(info)+'</p></div>';
 $('topResult').innerHTML=$('summary').innerHTML=html;
}
function render(){
 const d=capture(),{a,b}=d;
 const h=window.habit.refresh(d),past=history(d),warning=$('habit').querySelector('.warn')?.textContent||'';
 const spec=[d.acode?'條碼 '+d.acode:'',d.ingredient,a.mg?a.mg+' mg／粒':'',a.qty?a.qty+' 粒／包':''].filter(Boolean).join('，');
 const target=d.target??a.qty;
 window.offers.refresh({title:a.name,spec,qty:target});
 let caution=warning||past;
 if(!caution&&h?.aUsed<a.qty)caution='A 包預估剩下 '+(a.qty-h.aUsed)+' 粒。';
 if(!caution&&d.target!==undefined&&target!==a.qty)caution='此頁議價以 A 整包為準。需求量和 A 不同時，先依左側或上方的整包總額核對數量。';
 $('negotiate').innerHTML='<h2>A 包裝怎麼談？</h2><div id="neg"></div>';
 window.negotiation($('neg'),{base:a.price,qty:a.qty,offers:window.offers.get(),caution});
 $('gross').innerHTML='';let result;
 try{result=retail({...d,costLow:undefined,costHigh:undefined})}catch(e){
   hero('包裝試算',warning?'先核對使用紀錄':'先把兩款資料填好',warning||e.message);
   $('details').innerHTML='<h2>每粒單價</h2>'+packs.map(k=>numberOK(d[k].price)&&Number.isSafeInteger(d[k].qty)&&d[k].qty>0?line(k.toUpperCase(),cash(d[k].price/d[k].qty)):'').join('')+'<p class="hint">'+safe(e.message)+'</p>';return
 }
 if(d.costLow!==undefined||d.costHigh!==undefined){
   try{$('gross').innerHTML=gross(retail(d).scenario)}catch(e){$('gross').textContent=e.message}
 }
 const {comparison:c}=result;
 const scale=Math.max(result.a.unitPrice,result.b.unitPrice);
 let body='<h2>貨架上的每粒單價</h2>'+packs.map(k=>{
  const p=result[k];return line(k.toUpperCase()+' · '+p.qty+' 粒',cash(p.unitPrice))+'<div class="bar '+(k==='b'?'alt':'')+'"><i style="width:'+(p.unitPrice/scale*100)+'%"></i></div>'+(p.perGram===undefined?'':line('換算每克成分',cash(p.perGram)))
 }).join('');
 if(!c){hero('同款尚未確認','先分開看單價','規格有差異時，不直接推算替換後能省多少。')}
 else{
  const diff=c.actualCashDifference;
  if(!warning)body+='<div class="dash"><h2>只看包裝，買足 '+a.qty+' 粒</h2>'+line('A 一包',cash(a.price))+line('B '+c.buyBPacks+' 包，多 '+c.leftover+' 粒',cash(c.buyBTotal))+(c.buyBPacks>1?'<p class="hint">假設 B 每包同價。限用一次的促銷或整單運費，請依購物車總價與總粒數重新填寫。</p>':'')+'<p class="insight">'+(!diff?'兩款結帳金額相同':'選 B 結帳'+(diff<0?'多付':'少付')+' '+cash(Math.abs(diff)))+'</p></div>';
  if(h?.aUsed&&h?.bUsed){
   const cap=parityCap(a.price,h.aUsed,h.bUsed);
   body+='<div class="dash"><h2>到期前真正用得到的成本</h2>'+line('A 用掉 '+h.aUsed+' 粒',cash(h.aEffective)+'／粒')+line('B 用掉 '+h.bUsed+' 粒',cash(h.bEffective)+'／粒');
   if(!warning)body+=line('B 與 A 打平的整包價',cash(cap))+'<p class="insight">'+(b.price>cap+1e-8?'B 至少還要降 '+cash(b.price-cap)+'，每粒使用成本才追得上 A。':'以預計用量計，B 每粒成本不高於 A。')+'</p><p class="hint">打平價 ＝ A 每粒使用成本 × B 預計用掉的粒數，向下取到分。價格門檻與商家願意折讓的金額分開算。</p>';
   const others=window.offers.get().filter(r=>r.confirmed&&r.qty===a.qty).map(r=>Math.round((r.price+r.extra)*100)/100);
   if(!warning&&others.length&&Math.min(...others)<a.price){
     const best=Math.min(...others),limit=parityCap(best,h.aUsed,h.bUsed);
     body+=line('若同包 A 買到 '+cash(best),'B 打平價 '+cash(limit))+'<p class="hint">假設另家 A 包到期日、開封期限及使用條件都一樣。請先核對效期，再拿這個價格談。</p>';
   }
   body+='</div>';
   const same=Math.abs(h.aEffective-h.bEffective)<1e-9;
   hero('計入效期、庫存與近 30 天用量',same?'兩包每粒成本相同':(h.aEffective<h.bEffective?'A':'B')+' 包實際較省','A 每粒 '+cash(h.aEffective)+'，B 每粒 '+cash(h.bEffective)+'。預估 A 剩 '+(a.qty-h.aUsed)+' 粒，B 剩 '+(b.qty-h.bUsed)+' 粒。');
  }else hero('只看標示單價',!c.unitGap?'兩包每粒同價':'B 每粒'+(c.unitGap>0?'便宜 ':'貴 ')+pct(Math.abs(c.savingPct)),'A 每粒 '+cash(result.a.unitPrice)+'，B 每粒 '+cash(result.b.unitPrice)+'。再填效期與用量，看能否用完。');
 }
 if(h?.need===0)hero('本期庫存盤點','先不買 · 支出 $0',warning||h.purchase.detail);
 else if(warning)hero('先暫緩購買',h&&!h.aUsed&&!h.bUsed?'兩包都用不到':'請先核對用量與效期',warning);
 else if(h?.purchase)hero('本期缺口 · 各款限看一包',h.purchase.label,h.purchase.detail);
 if(past)body='<p class="error">'+safe(past)+'</p>'+body;
 $('details').innerHTML=body
}
document.querySelectorAll('[data-page],[data-next]').forEach(b=>b.onclick=()=>{switchPage(b.dataset.page||b.dataset.next);document.querySelector('.tabrow').scrollIntoView()});
$('logWaste').onclick=()=>{
 const d=capture(),qty=num('oldQty'),left=num('oldLeft');
 if(!d.a.name||!Number.isSafeInteger(qty)||qty<1||!Number.isSafeInteger(left)||left<0||left>qty)return notify('請先填 A 品名，並核對購入與剩餘數量。');
 waste.unshift({ts:Date.now(),key:nameKey(d),qty,left});waste=waste.slice(0,200);
 set('oldQty','');set('oldLeft','');change();notify('已記入草稿，存入紀錄後可跨次比對。')
};
function openScan(paste){
 $('pasteArea').hidden=!paste;$('scanArea').hidden=paste;$('scanTitle').textContent=paste?'貼上單款標示':'拍攝商品條碼';
 set('labelText','');set('code','');$('parsed').textContent=$('scanMsg').textContent='';$('scanner').showModal()
}
$('paste').onclick=()=>openScan(true);$('scanBtn').onclick=()=>openScan(false);$('choose').onclick=()=>$('camera').click();
$('camera').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 $('scanMsg').textContent='辨識中…';const code=await window.readEAN(f);set('code',code);
 $('scanMsg').textContent=code?'請核對條碼。':'未讀到條碼，請手動輸入。';e.target.value=''
};
$('labelText').oninput=()=>{
 const p=parseLabel(str('labelText'));
 $('parsed').textContent=[p.price?cash(p.price):'',p.qty?p.qty+' 粒':'',p.mg?p.mg+' mg／粒':''].filter(Boolean).join(' ・ ')||'沒有明確的價格、粒數或含量，請手動輸入。'
};
$('apply').onclick=()=>{
 const k=str('which'),paste=!$('pasteArea').hidden,code=str('code');
 let p={},found=false;
 if(paste){p=parseLabel(str('labelText'));if(!Object.keys(p).length)return notify('未讀到明確資料。')}
 else{
   if(!/^\d{6,20}$/.test(code))return notify('請核對條碼數字。');
   for(const item of saved){if(item.demo)continue;const key=packs.find(x=>item.data[x+'code']===code);if(key){p=item.data[key];found=true;break}}
 }
 if(isDemo){if(!replaceOK())return;reset(blank(),false)}
 if(k==='a')clearContext();else window.habit.set({});
 set('match','unknown');set(k+'code',paste?'':code);
 for(const key of ['name','price','qty','mg'])set(k+key,p[key]);
 $('scanner').close();change();notify(found?'已帶入舊資料，請核對價格與配方。':paste?'已帶入標示，請補上品名並核對。':'查無舊紀錄，已記下條碼。')
};
$('export').onclick=()=>saveFile('藥價透視-試算.json',JSON.stringify(capture(),null,2),'application/json');
if(location.protocol!=='https:')$('supplyLink').href='https://github.com/baoqi-smart/pharmacy-compare-tw/blob/main/supply.html';
window.habit.mount($('habit'),change);window.offers.mount($('offers'),change);boot();
