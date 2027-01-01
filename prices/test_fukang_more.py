# SPDX-License-Identifier: AGPL-3.0-only
from pathlib import Path
import json
import sys
import unittest
from urllib.error import HTTPError

sys.path.insert(0,str(Path(__file__).resolve().parent))
import fukang_more as f

STAMP='2027-01-01T08:00:00Z'


def page(serial='959', name=None, description='含荷荷芭油與沙棘籽油', nutrition=True, **kw):
    offer={'@type':'Offer','price':'1121','availability':'https://schema.org/InStock','priceCurrency':'TWD','url':f.BASE+serial,**kw}
    data={'@type':'Product','name':name or f.APPROVED[serial][0],'description':description,'offers':offer}
    return '<script type="application/ld+json">'+json.dumps(data)+'</script>'+('營養標示' if nutrition else '')


class ExtraFukang(unittest.TestCase):
    def test_ingredient_must_appear(self):
        row=f.parse_detail('959',page(),STAMP)
        self.assertIn('沙棘籽油',row['key'])
        self.assertIn('外用',row['spec'])
        self.assertEqual(row['price'],1121)
        self.assertIsNone(f.parse_detail('959',page(description='僅含荷荷芭油')+'沙棘籽油',STAMP))
        self.assertIsNone(f.parse_detail('959',page(name='精華油 28mL'),STAMP))

    def test_only_reviewed_foods(self):
        self.assertIsNone(f.parse_detail('704',page('704',nutrition=False),STAMP))
        self.assertIsNone(f.parse_detail('704',page('704',name='藥用魚油'),STAMP))
        self.assertIsNone(f.parse_detail('2189',page(),STAMP))
        self.assertNotEqual(f.parse_detail('704',page('704'),STAMP)['group'],f.parse_detail('1152',page('1152'),STAMP)['group'])

    def test_no_unavailable_or_mislabeled_prices(self):
        for change in ({'priceCurrency':'USD'},{'availability':'http://schema.org/PreOrder'},{'price':0},{'price':'待詢'},{'url':'https://other.invalid/'},{'priceValidUntil':'2026-12-31'}):
            with self.subTest(change=change):
                self.assertIsNone(f.parse_detail('959',page(**change),STAMP))
        self.assertIsNone(f.parse_detail('959',page()+page(),STAMP))

    def test_rate_limit(self):
        requests=[]
        def get(url):
            requests.append(url)
            if len(requests)>1:
                raise HTTPError(url,429,'rate limit',None,None)
            return page()
        self.assertEqual(len(f.collect_more(get)),1)
        self.assertEqual(len(requests),2)
