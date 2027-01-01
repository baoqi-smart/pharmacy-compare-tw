import unittest
import sys, json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from collect import cyber,make,identity,shds,sheng,fukang,url_safe
class TestPrice(unittest.TestCase):
    def test_same_size(self):
        eq = ['【適樂膚 CeraVe】溫和泡沫潔膚露 473mL/罐','適樂膚Cerave-溫和泡沫潔膚露 473ml', '【CeraVe 適樂膚】溫和泡沫潔膚露 473ml/瓶']
        keys={identity(n,'店','https://shop.test/1','')[0] for n in eq}
        self.assertEqual(len(keys),1)
        for n in ('適樂膚 溫和泡沫潔膚露 236ml','適樂膚 溫和泡沫潔膚露 473ml+88ml','適樂膚 溫和泡沫潔膚露 473ml 2入','適樂膚 溫和泡沫潔膚露 473g','適樂膚 溫和泡沫潔膚露 473ml 贈品','適樂膚 溫和泡沫潔膚露(新版) 473ml'):
            self.assertNotIn(identity(n,'店','https://shop.test/1','')[0],keys)
    def test_sizes_and_options(self):
        key,spec=identity('【適樂膚】日間保濕乳SPF30 52ml/瓶','甲','https://shop.test/','')
        self.assertEqual(spec,'52ml')
        a={'name':'【理膚寶水】全護清爽防曬液 30mL/瓶 (透明色/潤色)','currency':'TWD','price':842,'variant_id':15,'inventory_quantity_status':'safety','properties':[{'value':'透明色'}]}
        b={**a,'variant_id':16,'properties':[{'value':'潤色'}]}
        r=list(cyber('var productData = '+json.dumps([a,b])+';','https://www.hellopharmacy.com.tw/zh-TW/products/example'))
        recs=[make('立赫連鎖藥局',x,'2027-01-01T00:00:00Z') for x in r]
        self.assertNotEqual(recs[0]['group'],recs[1]['group'])
        self.assertEqual([x['variantId'] for x in recs],['15','16'])
    def test_variant(self):
        a={'name':'【適樂膚 CeraVe】溫和泡沫潔膚露 236mL/罐 473mL/罐','currency':'TWD','price':365,'variant_id':123,'inventory_quantity_status':'warning','properties':[{'value':'236mL/罐'}]}
        b={**a,'price':470,'variant_id':124,'properties':[{'value':'473mL/罐'}]}
        r=list(cyber('var productData = '+json.dumps([a,b,{**b,'currency':'USD'},{**a,'inventory_quantity_status':'sold_out'}])+';', 'https://x/'))
        self.assertEqual(len(r),2);self.assertNotIn('236',r[1][0]);self.assertEqual(r[1][1],470);self.assertEqual(r[1][4],'124')
    def test_visible_price(self):
        s='<a href="https://www.shds.com.tw/products_detail/1012" class="txt"><div class="name">適樂膚 洗面露 473ml【上好藥局銀髮照護】</div><div class="offers"><i></i> NT$ 1,234</div></a>'
        self.assertEqual(make('上好藥局',next(shds(s,'')),'2027-01-01T00:00:00Z')['price'],1234)
        f='<li class="pd_list_item x" data-search="施巴 沐浴"><a href="https://shop.fu-kang.com/product_detail?product_sn=11"></a><span class="activity_price z">$200</span><span class="sale_price slash">$300</span></li>'
        self.assertEqual(next(fukang(f,''))[1],'200')
        self.assertFalse(list(fukang(f.replace(' z',' price_up'),'')))
        self.assertFalse(list(fukang(f.replace(' z',' 已售罄'),'')))
        self.assertEqual(next(sheng('<a href="productDetail.php?id=1">潔膚露 500ml</a></h5> <div class="ps-price" style="color:red">200元</div>',''))[1],'200')
    def test_excludes(self):
        for n in ('退熱貼','口服藥品','牙膏處方','藥用洗髮精','<script>'):
            self.assertIsNone(make('上好藥局',(n,1,'https://www.shds.com.tw/products_detail/1','shds','','',''),'now'))
        for u in ('https://example.com/x','http://www.shds.com.tw/x','https://www.shds.com.tw@bad.tw/x','https://www.shds.com.tw.bad.tw/x'):
            with self.assertRaises(ValueError):url_safe(u,'www.shds.com.tw')
if __name__=='__main__':unittest.main()
