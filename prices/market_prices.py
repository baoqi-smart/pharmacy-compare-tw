# SPDX-License-Identifier: AGPL-3.0-only
"""Read public PChome listings. Only exact, reviewed pack identities merge across websites."""
from datetime import datetime, timezone, timedelta
import re, json, time, unicodedata
from urllib.parse import quote
from collect import get, stamp

PC='https://24h.pchome.com.tw'
STORE='PChome 24h購物'
TERMS=['沙棘','沙棘原汁','沙棘油','魚油','葉黃素','益生菌','維生素C','維生素D','維生素B群','膠原蛋白','藻油','葡萄糖胺','蔓越莓','乳清蛋白','芝麻素','亞麻仁油']
ONE=PC+'/prod/DBBBH5-A900JA32D'
WEDAR='wedar-seabuckthorn-whole-fruit-oil-30x1'
OMIT=re.compile('藥品|藥用|處方|成藥|藥字|指示用藥|衛部|衛署|藥膏|滴劑|醫療|醫材|噴劑|療效|治療|獸醫|寵物|貓用|犬用|鼠用|飼料|貓咪|狗狗|貓犬|犬貓|動物用|代購|體驗包|售完|缺貨|加價購|拆售|[<>]')
def packed(s):
    return re.sub(r'\s+','',unicodedata.normalize('NFKC',s)).lower()
def parse(page,term,at,detail=False):
    today=(datetime.fromisoformat(at.replace('Z','+00:00'))+timedelta(hours=8)).date().isoformat()
    for raw in re.findall(r'<script\b[^>]*application/ld\+json[^>]*>(.*?)</script>',page,re.S|re.I):
        try: obj=json.loads(raw)
        except ValueError: continue
        for item in obj if isinstance(obj,list) else [obj]:
            if not isinstance(item,dict) or item.get('@type')!='Product':continue
            name=item.get('name')
            if not isinstance(name,str) or not 3<=len(name)<=160 or OMIT.search(name): continue
            name=' '.join(name.split())
            label=packed(name)
            if packed(term) not in label:continue
            url=ONE if detail else item.get('url')
            if not isinstance(url,str) or not re.fullmatch(r'https://24h\.pchome\.com\.tw/prod/[A-Z0-9]{6}-[A-Z0-9]{9}',url):continue
            offer=item.get('offers')
            if not isinstance(offer,dict) or offer.get('@type')!='Offer' or offer.get('priceCurrency')!='TWD':continue
            if str(offer.get('availability','')).rsplit('/',1)[-1]!='InStock':continue
            if offer.get('priceValidUntil') and str(offer['priceValidUntil'])[:10]<today:continue
            amount=str(offer.get('price',''))
            if not re.fullmatch(r'[1-9][0-9]{0,5}(?:\.0+)?',amount):continue
            unit='件'
            group='pc-'+url.rsplit('/',1)[-1]
            spec='依商品頁標示，請核對包裝數量'
            if url==ONE:
                if label!='wedar薇達超臨界沙棘全果油1盒(30顆/盒)':continue
                group,unit,spec=WEDAR,'盒','30 顆／盒，單盒'
            elif detail:continue
            elif '沙棘' in name:
                if re.search('美妍|精華|面霜|沐浴|護膚|洗髮|護髮|乳液|護唇|化妝|保養|面膜',name):
                    spec='保養類，請核對用途與容量'
                elif re.search('原汁|果汁|酵素液|飲品',name):spec='飲品，請核對容量及瓶數'
                elif re.search('膠囊|粒|顆',name):spec='依品名所列包裝，單盒及多盒分列'
            yield dict(name=name,group=group,spec=spec,unit=unit,price=int(float(amount)),store=STORE,url=url,
                 area='台灣網路商店',notes='本頁整件標價，未含運費。請核對活動條件及庫存。',at=at,check='jsonld',
                 catalogName=name)
def collect_market():
    data={};errors=0
    for step,(url,term) in enumerate([(ONE,'沙棘')]+[(PC+'/search/?q='+quote(k),k) for k in TERMS]):
        if step: time.sleep(.7)
        try:
            html=get(url)
            for row in parse(html,term,stamp(),detail=url==ONE):
                data.setdefault(row['url'],row)
        except Exception as e:
            errors+=1
            if getattr(e,'code',None) in (403,429) or errors>=3:break
    return dict(name=STORE,url=PC+'/',ok=bool(data),count=len(data),failures=errors),list(data.values())
