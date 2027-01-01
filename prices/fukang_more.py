# SPDX-License-Identifier: AGPL-3.0-only
"""Small, reviewed supplements and cosmetics subset at an existing retail source."""
import html
import json
import re
import time
import unicodedata
from datetime import datetime, timedelta, timezone
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError

BASE = 'https://shop.fu-kang.com/product_detail?product_sn='
STORE = '富康活力藥局'
# Product number, exact product label including pack, public description match keys.
APPROVED = {
    '959': ('Moraz茉娜姿 全效肌膚修護精華油(專業版) 14ml', '沙棘 沙棘籽油 成分 外用保養'),
    '704': ('自然悅活 挪威85%高濃度魚油 60粒/盒', '魚油'),
    '1152': ('自然悅活 德國純淨EPA魚油 60粒/盒', '魚油'),
    '2323': ('晶速明 葉黃素膠囊 60粒', '葉黃素'),
    '1108': ('善存 游離型葉黃素軟膠囊20mg 60粒', '葉黃素'),
    '104': ('三多 金盞花萃取物(含葉黃素)複方軟膠囊 100粒', '葉黃素'),
    '1082': ('五味子B群複方膜衣錠 70錠/盒', 'B群'),
}

def compact(s):
    return ''.join(unicodedata.normalize('NFKC', html.unescape(s)).split()).lower()


def parse_detail(serial, page, at):
    if serial not in APPROVED:
        return
    label, key = APPROVED[serial]
    url = BASE + serial
    items = []
    for m in re.finditer(r'<script\b[^>]*\btype=["\']application/ld\+json["\'][^>]*>(.*?)</script>', page, re.S | re.I):
        try:
            obj = json.loads(m[1])
        except ValueError:
            continue
        if not isinstance(obj,dict) or obj.get('@type') != 'Product':
            continue
        if compact(str(obj.get('name') or '')) != compact(label):
            continue
        offer = obj.get('offers')
        if not isinstance(offer,dict) or offer.get('url') != url:
            continue
        items.append((obj, offer))
    if len(items) != 1:
        return
    obj, offer = items[0]
    if offer.get('@type') != 'Offer' or offer.get('priceCurrency') != 'TWD':
        return
    if offer.get('availability') not in ('http://schema.org/InStock','https://schema.org/InStock'):
        return
    if offer.get('priceValidUntil'):
        today = datetime.fromisoformat(at.replace('Z','+00:00')).astimezone(timezone(timedelta(hours=8))).date().isoformat()
        end = str(offer['priceValidUntil'])[:10]
        if not re.fullmatch(r'\d{4}-\d{2}-\d{2}',end) or end < today:
            return
    value = str(offer.get('price'))
    if not re.fullmatch(r'[1-9]\d{0,4}(?:\.0+)?',value):
        return
    if serial == '959':
        if '沙棘籽油' not in str(obj.get('description') or ''):
            return
        spec = '外用保養油 14 mL｜含沙棘籽油，非食用'
    else:
        if '營養標示' not in page:
            return
        spec = '營養補充食品｜' + label.split()[-1]
    return dict(name=label,price=int(float(value)),unit='件',group='fukang-reviewed-'+serial,
                url=url,store=STORE,area='台灣網路商店',key=key,spec=spec,at=at,check='jsonld',
                notes='網路標價，未含運費，庫存及優惠條件以來源頁為準')


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None


def fetch(url):
    req = Request(url,headers={'User-Agent':'Baoqi-PriceComparison/0.3 (+https://github.com/baoqi-smart/pharmacy-compare-tw)','Accept':'text/html'})
    with build_opener(NoRedirect).open(req,timeout=8) as response:
        raw = response.read(3000001)
        if len(raw)>3000000 or response.geturl()!=url:
            raise ValueError('invalid product response')
        return raw.decode('utf8')


def collect_more(get=fetch):
    rows = []
    for index, serial in enumerate(APPROVED):
        if index and get is fetch:
            time.sleep(.65)
        try:
            page = get(BASE+serial)
            at = datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z')
            row = parse_detail(serial,page,at)
            if row:
                rows.append(row)
        except HTTPError as exc:
            exc.close()
            if exc.code in (401,403,429):
                break
        except (OSError,ValueError):
            continue
    return rows
