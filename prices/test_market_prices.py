# SPDX-License-Identifier: AGPL-3.0-only
import json, unittest
from market_prices import parse, WEDAR, ONE
class Market(unittest.TestCase):
    def rows(self,*,title='WEDAR 薇達 超臨界沙棘全果油 1盒(30顆/盒)',url=ONE,detail=False,**kwargs):
        offer=dict(price='350',priceCurrency='TWD',availability='https://schema.org/InStock')
        offer.update(kwargs)
        data=[{'@type':'Product','url':url,'name':title,'offers':{'@type':'Offer',**offer}}]
        return list(parse('<script type="application/ld+json">'+json.dumps(data)+'</script>','沙棘','2027-01-01T11:06:00Z',detail))
    def test_reviewed(self):
        self.assertEqual(self.rows(detail=True)[0]['group'],WEDAR)
        self.assertEqual(self.rows()[0]['unit'],'盒')
    def test_distinct_lines(self):
        for name in ('WEDAR 薇達 超臨界沙棘果油 1盒(30顆/盒)','WEDAR 薇達 超臨界沙棘全果油 1盒(30顆/盒)贈10顆'):
            self.assertFalse(self.rows(title=name))
            self.assertNotEqual(WEDAR,self.rows(title=name,url=ONE[:-1]+'Q')[0]['group'])
    def test_do_not_add(self):
        for x in [dict(title='處方沙棘藥品'),dict(title=' unrelated '),dict(url='https://bad.invalid/'),dict(priceCurrency='USD'),dict(availability='OutOfStock'),dict(priceValidUntil='2026-12-31'),dict(price='0'),dict(price='10~20')]:
            self.assertEqual(self.rows(**x),[])
