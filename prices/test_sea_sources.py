# SPDX-License-Identifier: AGPL-3.0-only
"""Synthetic offline checks for reviewed Taiwanese sea-buckthorn listings."""
from datetime import datetime, timezone
import json
import unittest
from urllib.error import HTTPError
import sea_sources as sea

NOW = datetime(2027, 1, 1, 17, 0, tzinfo=timezone.utc)
SINGLE, HOLY, PX, THREE, FIVE, GREAT = sea.LISTINGS[:6]


def ld(item=SINGLE, name=None, sku=None, **offer):
    data = dict(**{'@type': 'Product'}, name=name or item.title, sku=sku or item.sku,
                offers={'@type': 'Offer', 'price': '559.00', 'priceCurrency': 'TWD',
                        'availability': 'https://schema.org/InStock', **offer})
    return '<script type="application/ld+json">'+json.dumps(data)+'</script>'


def great(item=GREAT, visible='1,111', count=3, notice='N', **overrides):
    product = dict(ProductID=item.sku, SaleID=item.url.split('=')[-1],
                   ProductTitle=item.title, ChildProductTitle=item.title, SalePrice=1111,
                   StyleList=[dict(StyleTitle='單一規格',
                                   SizeList=[dict(MaxQuantity=count, IsNotice=notice)])])
    product.update(overrides)
    return ('<script>var pds = '+json.dumps([product])+';</script>'
            '<div class="js-productPrice js-group"><p class="pdcnt_info_price">'
            '<span class="price-sale">$'+visible+'</span></p></div>')


class SeaPriceTest(unittest.TestCase):
    def test_identical_single_pack(self):
        rows = [sea.extract(item, ld(item), NOW) for item in (SINGLE, HOLY, PX)]
        self.assertEqual(len({r['store'] for r in rows}), 3)
        for row in rows:
            self.assertEqual(row['group'], 'wedar-seabuckthorn-whole-fruit-oil-30x1')
            self.assertEqual(row['unit'], '盒')
            self.assertEqual(row['check'], 'jsonld')
            self.assertEqual(row['price'], 559)
            self.assertEqual(row['at'], '2027-01-01T17:00:00Z')

    def test_three_and_five_are_not_single_boxes(self):
        self.assertEqual(len({SINGLE.group, THREE.group, FIVE.group}), 3)
        self.assertEqual(THREE.unit, '組')
        self.assertNotEqual(THREE.unit, SINGLE.unit)
        self.assertIsNone(sea.extract(PX, ld(PX, name=THREE.title), NOW))
        self.assertIsNone(sea.extract(SINGLE, ld(name=SINGLE.title+' 加贈一盒'), NOW))

    def test_exclude_unrelated_or_duplicate_product(self):
        for source in [ld(sku='other'), ld()+ld(), 'unknown', ld(name='沙棘軟膠囊 60顆')]:
            self.assertIsNone(sea.extract(SINGLE, source, NOW))

    def test_reject_missing_or_invalid_price(self):
        for price in [0, -2, False, '555.59', '590~790', '1e3', None]:
            self.assertIsNone(sea.extract(SINGLE, ld(price=price), NOW))

    def test_stock_currency_and_expiry_in_local_time(self):
        for override in [dict(availability='OutOfStock'), dict(availability='PreOrder'),
                         dict(priceCurrency='USD'), dict(priceValidUntil='2027-01-01'),
                         dict(priceValidUntil='invalid')]:
            self.assertIsNone(sea.extract(SINGLE, ld(**override), NOW))
        row = sea.extract(SINGLE, ld(priceValidUntil='2027/01/02'), NOW)
        self.assertEqual(row['price'], 559)

    def test_greattree_exact_listing_amount_and_quantity(self):
        row = sea.extract(GREAT, great(), NOW)
        self.assertEqual(row['price'], 1111)
        self.assertNotIn('check', row)
        for page in [great(count=0), great(notice='Y'), great(visible='1,121'),
                     great(SaleID='12'), great(ProductID='111'), great(ChildProductTitle='其他規格'),
                     great(StyleList=[]), great(FixProductList=['其他']), 'var pds = [invalid];']:
            self.assertIsNone(sea.extract(GREAT, page, NOW))

    def test_all_catalog_entries(self):
        html = {i.url:great(i) if i.parser=='greattree' else ld(i) for i in sea.LISTINGS}
        result = sea.collect_sea(html.__getitem__)
        self.assertEqual(len(result), 7)
        self.assertTrue(all(s['ok'] and s['count']==len(rows) for s,rows in result))
        self.assertEqual(sum(len(rows) for _,rows in result), len(sea.LISTINGS))
        juices = [r for _,items in result for r in items if r['spec']==sea.JUICE]
        self.assertEqual(len({r['group'] for r in juices}), 3)

    def test_stop_on_denial(self):
        calls = []
        def denied(url):
            calls.append(url)
            raise HTTPError(url, 403, 'forbidden', None, None)
        result = sea.collect_sea(denied)
        self.assertEqual(len(calls), len(result))
        self.assertTrue(all(not s['ok'] and s['failures']==1 and not r for s,r in result))

    def test_only_reviewed_urls(self):
        with self.assertRaises(ValueError):
            sea.fetch('https://example.invalid/unknown')

if __name__ == '__main__':
    unittest.main()
