// SPDX-License-Identifier: AGPL-3.0-only
(() => {
  'use strict';
  const day = 86400000;
  const fields = [
    ['used30', '近 30 天實際用掉的單位數', 'count', 0],
    ['stock', '備貨期間內可用的庫存（單位）', 'count', 0],
    ['expiryA', 'A 包裝到期日', 'date'],
    ['expiryB', 'B 包裝到期日', 'date'],
    ['openDaysA', 'A 開封後期限（天）', 'count', 1],
    ['openDaysB', 'B 開封後期限（天）', 'count', 1],
    ['daysWanted', '打算備幾天（留白看未來 30 天）', 'count', 0],
    ['activeUnits', '有使用那天的實際單位數', 'count', 0],
    ['unitLimit', '專業確認的每日上限（單位）', 'count', 1],
    ['otherMg', '同日其他來源的該成分（mg）', 'mg', 0],
    ['limitMg', '專業確認的該成分每日上限（mg）', 'mg', 0]
  ];
  // Upper intake levels (µg/day), never recommended intake amounts.
  const references = [
    ['台灣',50,'國健署第八版・維生素 D 表一','https://health99.hpa.gov.tw/storage/files/materials/22384.pdf#page=194'],
    ['美國',100,'NIH ODS・表 4','https://ods.od.nih.gov/factsheets/VITAMIND-HealthProfessional/'],
    ['日本',100,'厚生勞動省・別表第八','https://www.mhlw.go.jp/web/t_doc?dataId=78ab4652&dataType=0']
  ];
  let data = {}, context = {}, output, controls = {}, optional, confirmed, lastScope;
  function today() {
    const now = new Date();
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  }
  function example() {
    const date = new Date(today() + 90 * day).toISOString().slice(0,10);
    return {used30:12, stock:0, expiryA:date, expiryB:date, activeUnits:1};
  }
  function validate(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input) ||
        Object.keys(input).some(k => !fields.some(([id]) => id === k)))
      throw Error('使用紀錄格式有誤。');
    const clean = {};
    for (const [key,label,type,min] of fields) {
      if (!Object.prototype.hasOwnProperty.call(input,key)) continue;
      const v = input[key];
      if (type === 'date') {
        if (typeof v !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(v) ||
            !Number.isFinite(Date.parse(v)) || new Date(v).toISOString().slice(0,10) !== v)
          throw Error(label + '請填完整有效日期。');
      } else if (!Number.isFinite(v) || v < min || v >= 1e8 ||
                 (type === 'count' && !Number.isInteger(v)) || (key === 'limitMg' && v <= 0)) {
        throw Error('請核對「'+label+'」，'+(type === 'count' ? '須為整數且至少為 '+min : key === 'limitMg' ? '須為正數' : '不可為負數')+'，小於一億。');
      }
      clean[key] = v;
    }
    return clean;
  }
  function node(parent,tag,text,cls) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    if (cls) item.className = cls;
    parent.appendChild(item);
    return item;
  }
  function syncFields() {
    if (confirmed) confirmed.checked = false;
    for (const [key,el] of Object.entries(controls)) el.value = data[key] ?? '';
    if (optional) optional.open = fields.slice(7).some(([key]) => data[key] !== undefined);
  }
  function set(next = {}) {
    data = validate(next);
    syncFields();
    refresh(context);
  }
  function mount(el,onChange) {
    const host = document.createElement('div');
    host.setAttribute('data-ignore','');
    controls = {};
    node(host,'h2','先看需要補多少，再算到期成本');
    node(host,'p','限保健食品。沿用上方的計數單位，例如每錠。沒用過或沒有庫存請填 0。','muted');
    let grid;
    fields.forEach(([key,label,type,min], i) => {
      if (i === 7) {
        optional = node(host,'details');
        node(optional,'summary','核對有使用當天的紀錄與上限（選填）');
        node(optional,'p','僅填寫藥師等專業人員已確認適用的上限。成分、計量及涵蓋來源須一致。其他來源沒有時填 0，不清楚請留白。','muted');
      }
      if (i === 0 || i === 7) {
        grid = node(i ? optional : host,'div','','fields');
        grid.style.gridTemplateColumns = 'repeat(auto-fit,minmax(min(100%,max(145px,45%)),1fr))';
      }
      const wrap = node(grid,'label',label);
      const field = controls[key] = node(wrap,'input');
      field.dataset.habit = key;
      field.type = type === 'date' ? 'date' : 'number';
      if (type !== 'date') {
        field.inputMode = type === 'count' ? 'numeric' : 'decimal';
        field.step = type === 'count' ? '1' : 'any';
        field.min = String(min);
        field.placeholder = i >= 4 ? '選填' : '';
      }
      field.addEventListener('input',() => {
        if (field.value === '') delete data[key];
        else data[key] = type === 'date' ? field.value : Number(field.value);
        refresh(context);
        if (typeof onChange === 'function') onChange();
      });
    });
    node(optional,'h3','維生素 D 每日上限比對（選填）');
    node(optional,'p','僅適用 19 歲以上一般健康成人，排除孕期、哺乳期與醫療用途。合計同一天的食品、飲料及補充品，請以 mg 填寫，1 mg ＝ 1,000 μg。不能直接填入 IU。','muted');
    const confirmation = node(optional,'label','','check');
    confirmed = node(confirmation,'input');
    confirmed.type = 'checkbox';
    confirmed.autocomplete = 'off';
    confirmation.appendChild(document.createTextNode('我確認符合上述範圍，填的是維生素 D 且已計入所有攝取來源。'));
    confirmed.addEventListener('change',() => {
      refresh(context);
      if (typeof onChange === 'function') onChange();
    });
    node(optional,'p','僅本次核對，不儲存勾選狀態。上限（UL）用於評估長期攝取風險，不能當作每日目標或個人安全判定。','muted');
    output = node(host,'div','','dash');
    output.setAttribute('aria-live','polite');
    const how = node(host,'details');
    node(how,'summary','試算方式與限制');
    node(how,'p','本期缺口＝近 30 天用量 × 備貨天數 ÷ 30，取整數後扣除可用庫存，最低為零。兩邊分別看一包能否補足，未假設優惠可重複使用。效期前每單位成本另算，期間結束時的剩餘量不一定是浪費。','muted');
    node(how,'p','以近 30 天用量平均推估，從今天算至到期日前一天，先扣現有可用庫存。假設用完庫存才開新包，若填開封期限則取較短的可用期間，未填只看到期日。用量無條件捨去至整單位，整包實付除以預計用掉的單位數即為實際單位成本。','muted');
    node(how,'p','這是購買成本估算。開封期限請依包裝確認，過去用量不代表適合的用量，不要為避免浪費而增加用量。','muted');
    el.replaceChildren(host);
    syncFields();
    refresh(context);
  }
  const number = v => v.toLocaleString('zh-TW',{maximumSignificantDigits:8});
  const money = v => 'NT$'+v.toLocaleString('zh-TW',{maximumFractionDigits: v < .01 ? 6 : 2});
  function refresh(input = {}) {
    context = input || {};
    if (output) output.replaceChildren();
    const {a,b,match,mg} = context;
    const aMg = a?.mg ?? mg, bMg = b?.mg ?? mg;
    // Use identity changes only to revoke confirmation. Never derive a nutrient
    // or consent from a product name, a pasted label or an imported record.
    const scope = [context.ingredient,a?.name,b?.name,aMg,bMg,match,data.activeUnits,data.otherMg];
    if (confirmed && (!lastScope || scope.some((v,i)=>!Object.is(v,lastScope[i]))))
      confirmed.checked = false;
    lastScope = scope;
    const say = (text,cls = 'muted') => { if (output) node(output,'p',text,cls); };
    let d;
    try { d = validate(data); } catch(e) { say(e.message,'warn'); return null; }
    const {used30,stock,activeUnits,unitLimit,otherMg,limitMg} = d;
    const same = match === 'same' && aMg === bMg;
    const reaches = (v,limit) => v >= limit || Math.abs(v-limit) <= Number.EPSILON * limit * 4;
    if (activeUnits !== undefined && unitLimit !== undefined && reaches(activeUnits,unitLimit))
      say('紀錄的當日單位數已達或超過填寫的上限，請與藥師核對。','warn');
    const knownTotal = same && Number.isFinite(aMg) && aMg > 0 &&
      activeUnits !== undefined && otherMg !== undefined;
    if (knownTotal) {
      const total = aMg * activeUnits + otherMg;
      say('依當日紀錄，該成分合計 '+number(total)+' mg。');
      if (limitMg !== undefined && reaches(total,limitMg))
        say('該成分當日合計已達或超過填寫的上限，請與藥師核對。','warn');
    } else if (limitMg !== undefined && otherMg !== undefined && reaches(otherMg,limitMg)) {
      say('其他來源已達或超過填寫的成分上限，請與藥師核對。','warn');
    }
    if (confirmed?.checked) {
      if (!/^(?:維生素|維他命|vitamin)\s*d(?:2|3)?$/i.test(String(context.ingredient||'').normalize('NFKC').trim())) {
        say('成分欄請先明確填寫「維生素 D」，其他成分不適用此表。','warn');
      } else if (!knownTotal) {
        say('維生素 D 總量尚未確認。請核對同款規格、每單位毫克數、當日實際單位數及其他來源，缺值不當作零。','warn');
      } else {
        const mcg = (aMg * activeUnits + otherMg) * 1000;
        say('當日維生素 D 合計 '+number(mcg)+' μg。以下列出三地一般成人每日上限。','kicker');
        const alerted = [];
        for (const [region,limit,source,url] of references) {
          const hit = reaches(mcg,limit);
          if (hit) alerted.push(region);
          const row = node(output,'div','','row');
          node(row,'span',region+' '+limit+' μg／日'+(hit?'（已達或超過）':''),'muted');
          const link = node(row,'a',source,'muted');
          link.href = url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
        if (alerted.length)
          say('當日紀錄已達或超過'+alerted.join('、')+'的維生素 D 上限。請和醫師或藥師核對所有來源，勿以其他地區較高的數值自行調整。','warn');
        say('各地基準不同。單日數字無法判定長期風險或個人安全性。');
      }
    }
    if (fields.slice(7).some(([key])=>d[key]!==undefined)) {
      say(!knownTotal || limitMg === undefined || unitLimit === undefined ?
        '部分用量、含量或上限未知，無法完整核對。此處不判定安全性。' :
        '比對僅涵蓋填寫的項目，不代表使用安全。');
    }
    const period = d.daysWanted ?? 30;
    const need = period === 0 || used30 === 0 ? 0 :
      used30 === undefined || stock === undefined ? null :
      Math.max(0, Number(BigInt(period) * BigInt(used30) / 30n) - stock);
    if (need === 0) say((used30 === 0 ? '近 30 天用量為零。' :
      '按過去用量，現有庫存足夠這 '+period+' 天。')+'先不買，補貨 0 包，支出 NT$0。','warn');
    else if (need !== null) say('按過去用量，未來 '+period+' 天扣掉庫存後，還缺 '+need+' 單位。','kicker');
    if (!same) { say('請確認兩包為同品規後，再用同一筆使用紀錄比較。'); return null; }
    if (![a,b].every(p=>Number.isSafeInteger(p?.qty) && p.qty > 0 &&
        Number.isFinite(p.price) && p.price > 0)) {
      say('請先填兩包的實付金額與單位數。'); return null;
    }
    if (used30 === undefined || stock === undefined || !d.expiryA || !d.expiryB) {
      say('填妥近 30 天用量、庫存及兩包到期日，就能估算剩餘量。'); return null;
    }
    const start = today();
    function forecast(pack,which) {
      const days = Math.round((Date.parse(d['expiry'+which])-start)/day);
      const open = d['openDays'+which];
      const demand = Math.max(0,Math.floor(Math.max(0,days) * used30 / 30) - stock);
      const used = Math.min(pack.qty,demand,open === undefined ? Infinity : Math.floor(open * used30 / 30));
      const effective = used ? pack.price / used : null;
      say(which+' · '+(days <= 0 ? '已到期或今天到期，' : '距到期 '+days+' 天，')+
          '預計用掉 '+used+'／'+pack.qty+'，剩 '+(pack.qty-used)+'。'+
          (used ? '每用掉 1 單位約 '+money(effective)+'。' : '沒有可攤算的用量，先不買。'),used ? '' : 'warn');
      return {used,effective};
    }
    const A = forecast(a,'A'), B = forecast(b,'B');
    let headline;
    if (!A.used && !B.used) headline = '兩包都預計用不到，建議先不買。';
    else if (!A.used || !B.used) headline = (A.used ? 'B' : 'A')+' 包預計用不到，先不買這包。';
    else {
      const sticker = a.price/a.qty - b.price/b.qty;
      const actual = A.effective - B.effective;
      const near = Math.abs(actual) < 1e-12 * Math.max(A.effective,B.effective);
      const reversed = sticker * actual < 0 && Math.abs(sticker) > 1e-12 * Math.max(a.price/a.qty,b.price/b.qty);
      headline = near ? '計入剩餘量後，兩包實際單位成本相同。' :
        (reversed ? (sticker < 0 ? 'A' : 'B')+' 包標示單價較低，計入剩餘量後反而是 ' : '計入剩餘量後，')+
        (actual < 0 ? 'A' : 'B')+' 包的實際單位成本較低。';
    }
    say(headline,'kicker');
    let purchase;
    if (need === 0) purchase = {cost:0, label:'先不買，補貨 0 包', detail:'本期預估無缺口。'};
    else {
      const eligible = [{pack:a,key:'A',used:A.used},{pack:b,key:'B',used:B.used}]
        .filter(r=>r.used>=need).sort((x,y)=>x.pack.price-y.pack.price || x.pack.qty-y.pack.qty);
      if (eligible.length) {
        const {pack,key} = eligible[0];
        const tied = eligible[1]?.pack.price === pack.price;
        purchase = {cost:pack.price, label:(tied ? 'A、B 單包同價' : key+' 一包')+' · '+money(pack.price),
          detail:'未來 '+period+' 天還缺 '+need+' 單位。'+key+' 一包可補足，本期餘 '+(pack.qty-need)+' 單位。'+
            (eligible.length===1 ? '另一款一包不足，請另核對多包實付。' : tied ? '同價先看小包。' : '兩款各買一包比較，這筆支出較低。')};
        say('只看能補足的一包方案，'+purchase.label+'。'+purchase.detail);
      } else {
        purchase = {cost:null,label:'單包都補不足',detail:'本期缺 '+need+' 單位，另查足量總價與效期。單次折扣不能重複計入。'};
        say(purchase.detail,'warn');
      }
    }
    return {aUsed:A.used,bUsed:B.used,aEffective:A.effective,bEffective:B.effective,headline,need,period,purchase};
  }
  window.habit = {mount,set,get:()=>({...data}),refresh,validate,example};
})();
