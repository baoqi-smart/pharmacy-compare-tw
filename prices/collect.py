"""Public Taiwan non-drug shop listings. No customer data or credentials."""
# SPDX-License-Identifier: AGPL-3.0-only
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib, html, json, re, time, unicodedata, sys, os
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit
from urllib.request import Request, urlopen, build_opener, HTTPRedirectHandler

ROOT=Path(__file__).resolve().parent
SITES={'上好藥局':'www.shds.com.tw','立赫連鎖藥局':'www.hellopharmacy.com.tw','達昌宸曜藥局':'dachangpharmacy.cyberbiz.co','盛加健保藥局':'shengchiapharmacy.com','富康活力藥局':'shop.fu-kang.com'}
def stamp():
    return datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z')
def clean(s):
    return re.sub(r'\s+',' ',html.unescape(s)).strip()
def url_safe(url,host):
    parsed=urlsplit(url)
    if parsed.scheme!='https' or parsed.netloc!=host or not parsed.path.startswith('/') or parsed.fragment:
        raise ValueError('unexpected source')
    return quote(url,safe=':/?&=%+-_.~')
class SameSite(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        url_safe(newurl,urlsplit(req.full_url).netloc)
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def get(url):
    req=Request(url,headers={'User-Agent':'Baoqi-PriceComparison/0.3 (+https://github.com/baoqi-smart/pharmacy-compare-tw)','Accept':'text/html'})
    with build_opener(SameSite).open(req,timeout=10) as r:
        raw=r.read(3_000_001)
        if len(raw)>3_000_000:raise ValueError('large document')
        return raw.decode('utf-8')
def shds(s,url):
    for u,n,p in re.findall(r'href="(https://www\.shds\.com\.tw/products_detail/[^"]+)" class="txt">\s*<div class="name">([^<]+)</div>\s*<div class="offers">[^$]{0,100}\$\s*([\d,]+)\s*</div>',s):
        n=n.split('【上好藥局')[0].strip()
        if '...' not in n and not re.search(r'\d(?:ml|g)(?:[(].+?[)])?[、/]\d',n,re.I):yield n,p,u,'shds','','',''
def sheng(s,url):
    for pid,n,p in re.findall(r'<a href="productDetail\.php\?id=(\d+)">([^<]+)</a></h5>\s*<div class="ps-price"[^>]*>([\d,]+)元</div>',s):
        yield n,p,'https://shengchiapharmacy.com/productDetail.php?id='+pid,'sheng','','',''
def cyber(s,url):
    m=re.search(r'var productData\s*=\s*\[',s)
    if not m:return
    products,_=json.JSONDecoder().raw_decode(s[m.end()-1:])
    for o in products:
        if o.get('currency')!='TWD' or o.get('inventory_quantity_status') not in ('warning','safety'):continue
        props=[i['value'] for i in o.get('properties') or [] if i.get('value')]
        option=' '.join(props)
        if len(products)>1 and not option:continue
        n=o['name'].split('【達昌')[0].strip()
        # Retain the selected option only when the other sizes in the title are unambiguous.
        if re.search(r'\b\d+(?:[.]\d+)?\s*(?:ml|g)(?=/|\s|$)',option,re.I):
            n=re.sub(r'(?:[\s/-]*\d+(?:[.]\d+)?\s*(?:ml|g)(?:/[罐瓶支盒個條])?)+(?:[(]附壓頭[)])?\s*$', '', n,flags=re.I).strip()+' '+option
        elif option and re.fullmatch(r'\d+(?:\.\d+)?\s*(?:ml|g)(?:/.)?',option,re.I):
            n=re.sub(r'(?:[\s/-]*\d+(?:\.\d+)?\s*(?:ml|g)(?:/.)?)+\s*$', '', n,flags=re.I).strip()+' '+option
        elif option and not n.endswith(option):n+=' '+option
        yield n,o['price'],url,'variant',str(o['variant_id']),option,''
def fukang(s,url):
    for card in re.split(r'<li class="pd_list_item\s',s)[1:]:
        card=card.split('</li>')[0]
        name=re.search('data-search="([^"]+)"',card)
        u=re.search('href="(https://shop.fu-kang.com/product_detail[?]product_sn=\\d+)"',card)
        price=re.search(r"""<span class=['"]((?:activity|sale)_price[^'"]*)['"]>\$([0-9,]+)</span>""",card)
        if not (u and name and price) or 'price_up' in price[1] or 'slash' in price[1]:continue
        if re.search(r'\d(?:ml|g)?/\d|款式任選',name[1],re.I):continue
        if re.search('售完|已售罄|補貨中|缺貨|到貨通知',card):continue
        term=re.search('<div class="activity_name[^"]*">([^<]+)</div>',card)
        yield name[1],price[2],u[1],'jsonld','','',('活動標示 '+term[1] if term else '')
def pages(shop):
    if shop=='上好藥局':
        for cat,count in [('38_CeraVe適樂膚',2),('38_施巴',3),('38_理膚寶水',4),('牙周照護',2),('38_AVENE雅漾',1),('38_蔻蘿蘭',1),('130',4),('長照用品_140',1),('長照用品_139',1),('114_166',1),('63',6)]:
            for i in range(1,count+1):yield shds,'/products/%s/%s'%(cat,i)
    elif shop=='盛加健保藥局':
        for k in (7,14,30): yield sheng,'/product.php?type='+str(k)
    elif shop=='富康活力藥局':
        for k in '適樂膚 理膚寶水 施巴 雅漾 牙膏 牙刷 牙線 漱口水 濕紙巾 洗髮 護手霜 蔻蘿蘭 益生菌 奶粉 桂格 亞培 燕麥 蛋白粉 敏感性牙齒'.split():
            yield fukang,'/product_search?product_keyword='+k+'&tags_type=0'
    elif shop=='立赫連鎖藥局':
        for k in (ROOT/'hello.txt').read_text().splitlines():
            yield cyber,'/zh-TW/products/'+k
    elif shop=='達昌宸曜藥局':
        for k in '溫和泡沫潔膚露-236ml473ml 輕柔保濕潔膚露-236ml473ml 長效清爽保濕乳-236ml473ml 溫和洗卸泡沫潔膚乳-100ml236ml 長效潤澤修護霜-177ml340g454g附壓頭 水楊酸換膚淨嫩潔膚露-236ml473ml a醇勻亮修復精華30ml 極速保濕精華乳236ml'.split():
            yield cyber,'/zh-TW/products/適樂膚cerave-'+k
size=r'\d+(?:\.\d+)?\s*(?:ml|g|公克|毫升|公斤|kg|張|片|抽|入|支|條|顆|瓶|包|束|組|m\b)'
def identity(name,store,url,vid):
    n=unicodedata.normalize('NFKC',name).lower()
    amounts=[re.sub(r'\s+','',v) for v in re.findall(size,n)]
    n=re.sub(r'(\d)\s+(?=\d)',r'\1 ',n)
    n=re.sub(r'(?<!\d)\s+|\s+(?!\d)','',n)
    spec='、'.join(amounts) or '頁面規格'
    # Group only brand + identical normalized line + unique amount. Preserve all version qualifiers.
    if len(amounts)==1 and not re.search(r'套組|雙入|買.送|特惠|加量|贈|旅行|體驗|換購|組合|[×*]|(?:ml|g)\+|[xX]\d',n):
        for brand,pattern in [('適樂膚',r'適樂膚|cerave'),('施巴',r'施巴|sebamed'),('理膚寶水',r'理膚寶水|la[ -]?roche[ -]?posay'),('雅漾',r'雅漾|avène|avene'),('亞培',r'亞培|abbott'),('桂格',r'桂格|quaker'),('三多',r'三多|sentosa'),('益富',r'益富|everwell'),('歐樂B',r'歐樂b|oral-b'),('3M',r'3m(?=[^l])'),('蔻蘿蘭',r'蔻蘿蘭|klorane')]:
            if re.search(pattern,n):
                key=re.sub(pattern,'',n).replace('【','').replace('】','').strip('- ')
                key=re.sub(r'/(瓶|罐|支|個|盒|條|塊)$','',key)
                if brand=='施巴':key=re.sub(r'^ph5\.5','',key)
                if len(key)>len(amounts[0])+2:return brand+' '+key,spec
    return '獨立-'+store+'-'+hashlib.sha256((url+'#'+vid).encode()).hexdigest()[:16],spec
def make(shop,row,at):
    name,price,url,check,vid,option,condition=row
    name=clean(name)
    if not (3<=len(name)<=115) or re.search('藥品|藥用|成藥|處方|藥字|藥錠|指示用藥|藥劑|眼用|醫材|指示藥|許可證|醫療器材|衛部|衛署|膠囊|藥膏|眼藥|藥水|內服|療效|錠|退熱|繃帶|藥布|噴劑|消毒|[<>]|售罄|缺貨|試用包|限加購',name):return
    if shop=='上好藥局' and re.search('^【.*?】.*?(粒|顆|膠囊)',name) and not re.search('益生菌|營養品|蛋白粉|配方粉',name):return
    if shop in ('盛加健保藥局','富康活力藥局') and not re.search('亞培|益生菌|奶粉|燕麥|蛋白粉|成人營養|營養品|銀髮營養|洗髮|洗面|潔顏|洗顏|乳液|面膜|洗沐|沐浴|洗手|沐洗|濕巾|紙巾|潔膚|洗髮|沐浴|防曬|嬰兒皂|護手霜|適樂膚|理膚寶水|施巴|蔻蘿蘭|雅漾|牙線|漱口水|牙膏|牙刷|潔牙',name):return
    p=float(str(price).replace(',',''))
    if not p.is_integer() or not 0<p<=100000:return
    url=url_safe(url,SITES[shop])
    group,spec=identity(name,shop,url,vid)
    if option:spec=clean(option)
    result=dict(name=name,group=group,spec=spec,unit='件',price=int(p),store=shop,url=url,area='台灣網路商店',notes=('、'.join(filter(None,[clean(condition),'網路標價，未含運費，庫存及優惠條件以來源頁為準']))),at=at,check=check)
    if vid:result['variantId']=vid
    return result
def collect(shop):
    url='https://'+SITES[shop]
    out={};drops=0
    for seq,(parse,path) in enumerate(pages(shop)):
        if seq:time.sleep(.45)
        dest=url_safe(url+path,SITES[shop])
        try:
            s=get(dest);at=stamp()
            for raw in parse(s,dest):
                record=make(shop,raw,at)
                if record:out[(record['url'],record.get('variantId',''))]=record
        except Exception as exc:
            drops+=1
            print(shop,seq,type(exc).__name__,str(exc)[:90],file=sys.stderr)
            if getattr(exc,'code',0) in (403,429) or (drops>=3 and not out):break
    if shop=='富康活力藥局' and not drops:
        from fukang_more import collect_more
        for item in collect_more():out[(item['url'],'')]=item
    info=dict(name=shop,url=url+'/',ok=bool(out),count=len(out),failures=drops)
    print(info,flush=True)
    return info,list(out.values())
def main():
    from market_prices import collect_market
    from sea_sources import collect_sea
    with ThreadPoolExecutor(max_workers=7) as ex:
        market=ex.submit(collect_market)
        foods=ex.submit(collect_sea)
        results=list(ex.map(collect,SITES))
        for pending in (foods,market):
            try:
                value=pending.result()
                if pending is foods:results.extend(value)
                else:results.append(value)
            except Exception as exc:
                print('Source collection incomplete:',type(exc).__name__,file=sys.stderr)
    rows=[row for _,items in results for row in items]
    if not rows:raise SystemExit('No current results; keeping previous file.')
    feed=dict(updated=stamp(),sources=[src for src,_ in results],rows=rows)
    dest=ROOT/'feed.json';tmp=ROOT/('feed-%d.tmp'%os.getpid())
    tmp.write_text(json.dumps(feed,ensure_ascii=False,separators=(',',':')),encoding='utf-8');tmp.replace(dest)
if __name__=='__main__':main()
