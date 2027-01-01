# SPDX-License-Identifier: AGPL-3.0-only
"""Reviewed Taiwan food listings. Only exact pack identities can share a price group."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
import html
import json
import re
import time
from typing import NamedTuple
from unicodedata import normalize
from urllib.error import HTTPError
from urllib.parse import quote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

TZ = timezone(timedelta(hours=8))
WEDAR = 'wedar-seabuckthorn-whole-fruit-oil-30x'
JUICE = '沙棘原汁 330mL／瓶'
OIL = '沙棘油、全果油'
SINGLE = 'WEDAR 薇達 超臨界沙棘全果油（30 顆／盒）'


class Listing(NamedTuple):
    store: str
    url: str
    sku: str
    title: str
    name: str
    spec: str
    group: str
    unit: str
    key: str
    parser: str = 'jsonld'


def px(pack):
    extra = '' if pack == 1 else f'，{pack}盒組'
    return Listing(
        '全聯全電商', f'https://pxbox.es.pxmart.com.tw/product/{312753+(pack-1)//2}',
        str(312753+(pack-1)//2), f'【WEDAR 薇達】超臨界沙棘全果油(30顆/盒{extra})',
        SINGLE if pack == 1 else f'WEDAR 薇達 超臨界沙棘全果油（{pack} 盒組）',
        '每盒 30 顆，單盒' if pack == 1 else f'每盒 30 顆，{pack} 盒共 {30*pack} 顆',
        WEDAR+str(pack), '盒' if pack == 1 else '組', OIL,
    )


LISTINGS = (
    Listing('WEDAR 薇達官網', 'https://www.wedar.shop/SalePage/Index/10991337?lang=zh-TW',
            '10991337', 'WEDAR薇達 超臨界沙棘全果油 (30顆/盒) 1盒',
            SINGLE, '每盒 30 顆，單盒', WEDAR+'1', '盒', OIL),
    Listing('活力達康站', 'https://www.holy.com.tw/holy/product.jsp?attr=100020&cat=2&prod=8253',
            'e11408006_01', 'WEDAR 薇達-超臨界沙棘全果油(30粒_30天份)',
            SINGLE, '每盒 30 顆，單盒', WEDAR+'1', '盒', OIL),
    px(1), px(3), px(5),
    Listing('大樹健康購物網', 'https://shop.greattree.com.tw/product?SaleID=2109290232',
            '133764', '【合心康】沙棘果油軟膠囊（60粒/盒）', '合心康 沙棘果油軟膠囊（60 粒／盒）',
            '每盒 60 粒，單盒', 'hexinkang-seabuckthorn-oil-60x1', '盒', '沙棘油、沙棘果油', 'greattree'),
    Listing('大樹健康購物網', 'https://shop.greattree.com.tw/product?SaleID=2508080007',
            '187803', '【愛司盟】沙棘果油軟膠囊(60顆/瓶)', '愛司盟 沙棘果油軟膠囊（60 顆／瓶）',
            '每瓶 60 顆，單瓶', 'esmond-seabuckthorn-oil-60x1', '瓶', '沙棘油、沙棘果油', 'greattree'),
    Listing('優森泰天然沙棘', 'https://www.altaistw.com/products/sea-buckthorn-juice',
            '613c1f47695fa5003e84ea36', '【營養補給】德國100%沙棘原汁 (330ml)｜富含沙棘纖維與沙棘油｜優森泰ALTAIS',
            '優森泰 ALTAIS 沙棘果汁（330 mL）', JUICE, 'altais-seabuckthorn-330', '瓶', '沙棘汁、沙棘原汁、沙棘果原汁'),
    Listing('HS 健康分享', 'https://www.healthshare.com.tw/products/sea-buckthorn-juice',
            '58520fab6ef2d489b70064dc', '生機100% 沙棘原汁 330ml (榮獲德國農業協會金獎果汁)',
            'HS 健康分享 生機 100% 沙棘原汁（330 mL）', JUICE, 'hs-seabuckthorn-330', '瓶', '沙棘汁、沙棘果汁、沙棘果原汁'),
    Listing('慈心有機養生館', 'https://www.organic-lotus.com/products/'+quote('【泰宗】voelkel沙棘果原汁330ml'),
            '5e849437b0c8bb00153a9e56', '【泰宗】Voelkel沙棘果原汁(330ml)',
            '泰宗 Voelkel 沙棘果原汁（330 mL）', JUICE, 'voelkel-seabuckthorn-330', '瓶', '沙棘汁、沙棘原汁、沙棘果汁'),
)


class DirectOnly(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def fetch(url):
    if url not in {item.url for item in LISTINGS}:
        raise ValueError('Not a reviewed listing')
    req = Request(url, headers={'Accept':'text/html', 'User-Agent':'Baoqi-PriceComparison/0.3 (+https://github.com/baoqi-smart/pharmacy-compare-tw)'})
    with build_opener(DirectOnly).open(req, timeout=10) as r:
        if r.status != 200 or r.geturl() != url or r.headers.get_content_type() != 'text/html':
            raise ValueError('Unexpected response')
        body = r.read(3_000_001)
        if len(body) > 3_000_000:
            raise ValueError('Oversized response')
        return body.decode('utf-8')


def canonical(name):
    return re.sub(r'\s+', '', normalize('NFKC', html.unescape(str(name)))).lower()


def amount(x):
    if not re.fullmatch(r'[1-9]\d{0,4}(?:\.0{1,2})?', str(x)):
        return None
    return int(float(x))


def jsonld_price(item, page, today):
    products = []
    for text in re.findall(r'<script\b[^>]*application/ld\+json[^>]*>(.*?)</script>', page, re.I | re.S):
        try:
            data = json.loads(text)
        except ValueError:
            continue
        nodes = data if isinstance(data, list) else [data]
        for node in nodes:
            if not isinstance(node, dict):
                continue
            for product in node.get('@graph', [node]):
                if isinstance(product, dict) and product.get('@type') == 'Product':
                    products.append(product)
    if len(products) != 1:
        return None
    p = products[0]
    if str(p.get('sku')) != item.sku or canonical(p.get('name')) != canonical(item.title):
        return None
    offer = p.get('offers')
    if not isinstance(offer, dict) or offer.get('@type') != 'Offer' or offer.get('priceCurrency') != 'TWD':
        return None
    if offer.get('availability') not in ('https://schema.org/InStock','http://schema.org/InStock','InStock'):
        return None
    if offer.get('priceValidUntil'):
        try:
            if date.fromisoformat(str(offer['priceValidUntil']).replace('/', '-')) < today:
                return None
        except ValueError:
            return None
    return amount(offer.get('price'))


def greattree_price(item, page):
    # Both cart and sold-out controls are present in the template. Verify the
    # single advertised SKU, quantity and displayed price independently.
    head = re.search(r'\bvar\s+pds\s*=\s*(?=\[)', page)
    if not head:
        return None
    try:
        products, _ = json.JSONDecoder().raw_decode(page[head.end():])
        product, = products
        style, = product['StyleList']
        size, = style['SizeList']
        if (product['ProductID'] != item.sku or product['SaleID'] != item.url.split('=')[-1]
            or canonical(product['ProductTitle']) != canonical(item.title)
            or canonical(product['ChildProductTitle']) != canonical(item.title)
            or style['StyleTitle'] != '單一規格' or size['IsNotice'] != 'N'
            or type(size['MaxQuantity']) is not int or size['MaxQuantity'] <= 0
            or size.get('LimitWarningText') or product.get('FixProductList')):
            return None
        value = amount(product['SalePrice'])
        tag = re.search(r'class="js-productPrice js-group">\s*<p class="pdcnt_info_price">\s*<span class="price-sale">\$([\d,]+)</span>', page)
        return value if tag and tag[1] in (str(value), f'{value:,}') else None
    except (KeyError, TypeError, ValueError):
        return None


def extract(item, page, now):
    price = greattree_price(item,page) if item.parser=='greattree' else jsonld_price(item,page,now.astimezone(TZ).date())
    if not price:
        return None
    row = dict(name=item.name, price=price, store=item.store, url=item.url, spec=item.spec,
               group=item.group, unit=item.unit, area='台灣網路商店', key=item.key,
               notes='網路標價，未含運費。另核會員、滿額與多件折扣條件。',
               at=now.astimezone(timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z'))
    if item.parser == 'jsonld':
        row['check'] = 'jsonld'
        row['sku'] = item.sku
    return row


def collect_sea(get=fetch):
    sites = {}
    for item in LISTINGS:
        sites.setdefault(item.store, []).append(item)

    def visit(items):
        rows, failures = [], 0
        for index,item in enumerate(items):
            if index and get is fetch:
                time.sleep(.7)
            try:
                page = get(item.url)
                row = extract(item, page, datetime.now(timezone.utc))
                if row:
                    rows.append(row)
            except Exception as exc:
                failures += 1
                if isinstance(exc, HTTPError):
                    exc.close()
                if getattr(exc, 'code', 0) in (403,429):
                    break
        info = dict(name=items[0].store,url='https://'+urlsplit(items[0].url).netloc+'/',
                    ok=bool(rows),count=len(rows),failures=failures)
        return info, rows

    with ThreadPoolExecutor(max_workers=4) as pool:
        return list(pool.map(visit, sites.values()))
