# 藥價透視

[手機或電腦開啟比價](https://baoqi-smart.github.io/pharmacy-compare-tw/) · [供應商出貨核對](https://baoqi-smart.github.io/pharmacy-compare-tw/supply.html) · [取得離線版](https://github.com/baoqi-smart/pharmacy-compare-tw/releases/latest)

v0.3.3 是保健食品與一般零售商品的開源試用版。免帳號、免安裝，所有範例皆為虛構。

## 公開查價與大字模式

[試查沙棘](https://baoqi-smart.github.io/pharmacy-compare-tw/live.html#q=沙棘)。輸入「沙棘」或「sea buckthorn」可查看已收錄的商品，點「沙棘油」「沙棘汁」「沙棘 外用」縮小範圍。標示相同成分只供搜尋，品名和包裝規格必須相符才能放在一起比價。查無結果時，可以帶著關鍵字直接開啟其他網站。

滑動瀏覽時，可見的商品或工程項目會自動向已收錄的來源核價。原站拒絕查詢時會暫停重試，保留上次取得的價格及時間。批次資料以每筆的實際查得時間為準。

從首頁輸入關鍵字或點選常用項目，同時查看多個公開來源的價格與查得時間。「查現在價格」只查官方清單指定頁面，無法即時取得的品項會顯示上次查得時間。搜尋詞保留在瀏覽器，點外部連結才會前往其他網站。網站沒有所有實體店價格、私人報價或即時庫存。促銷、需要另計的費用和施工範圍請看個別條件。

點「大字」後，同瀏覽器可在兩套工具沿用。離線包解壓縮後開啟 index.html，保留 prices/snapshot.js 和 live.js。使用本機 Python 3.11 以上執行 python3 prices/collect.py 可取得新的 feed.json。官方服務每 30 分鐘排程，採集不成功時保留原有時間。自行部署可調整 price-service 的命名空間與 live.js 的服務位址。Node 22 以上可執行 node easy.cjs 更新次頁，node bundle.cjs 更新首頁。

## 先看會用掉多少，再決定要不要談價

1. 從「新比價」輸入實付及數量，可貼上手機辨識的文字。拍攝 EAN 條碼只搜尋本機已存紀錄。逐項核對完整配方、版本與含量，未確認時分列單價。
2. 到「效期與習慣」填寫近 30 天使用量、現有庫存、兩包到期日與開封期限。輸入過往剩餘量並存入紀錄，最近三包中兩包沒用完就提醒。以 A 品名、成分和單位含量對應自己的紀錄。
3. 到「多店議價」填入各店獨立報價，確認後依買足需求的含運總額排序。議價卡只採剛好買足 A 包數量的條件，顯示價差、中位數、可複製詢價文字。有效期與交易條件需親自確認。
4. 試算 A 的毛利需另填可信的成本區間。其他店的零售價格不能證明它的成本。

例子中小包 30 粒 360 元，大包 60 粒 540 元。若每 30 天只用 12 粒，兩包距到期都剩 90 天，沒有庫存，大包預計只用到 36 粒，實際每粒 15 元。小包每粒 12 元。大包降到 432 元才打平。若同條件小包能買到 300 元，大包打平價會降到 360 元。

![虛構試算的手機畫面](preview.png)

## 適用範圍

- 保健食品的用量記錄只為估計浪費。勿為用完而加量。成人維生素 D 上限對照限本人確認適用範圍且輸入全部來源後使用。其他營養素尚無內建三地資料。參閱[台灣國健署](https://health99.hpa.gov.tw/storage/pdf/materials/22384.pdf#page=194)、[美國 NIH](https://ods.od.nih.gov/factsheets/VITAMIND-HealthProfessional/)、[日本厚生勞動省](https://www.mhlw.go.jp/web/t_doc?dataId=78ab4652&dataType=0)。上限不能當成建議攝取量。本工具不處理藥品交易或用藥替代。
- 草稿與歷史資料存在瀏覽器本機，備份為明文。勿在共用裝置輸入敏感資料。可下載 HTML 至自己的電腦離線使用。離線使用請解壓縮後開啟 index.html。
- 供應商可另開 supply.html，在本機貼入代碼化自有帳冊、據點對照及獲授權的觀察資料，核對 GTIN、批號與日期。沒有門市價格、消費者資料或自動處分功能。缺少直送紀錄仍需核實轉供、舊庫存和帳期。此頁不會讀取比價紀錄。
- 未公開的店價不列入索引，未接收據上傳、發券或檢舉服務。

## 比價與議價

先扣除已備妥的需求，按必要數量試算零採購、優惠拆單、最低承作額和滿額綁購。未核實的低價另列為詢價目標，已確認的同條件報價才用作可成交比較。統計中位數不作為讓步目標。名冊快照為 2027-01-01，來源在 switch.html，未連接即時庫存。另可自行填價或透過私人邀請取得報價。

在線上版使用 auction.html，可建立限時兩輪獨立詢價。開案後只複製不同賣方的專用連結給各受邀者，保管好自己的連結，持有人可行使該角色的權限。連結不驗證身分。僅輸入一般商品或工程規格、代號與必要費用，勿填敏感資訊。匿名詢價資料送至寶淇的 Cloudflare Worker，原訂截止後 24 小時清除，也可由買方立即刪除。離線包可本機試算，競標須連網。quotes 是兩套共用的服務原始碼，部署前調整來源網域和前端服務位址，使用 Wrangler 部署一次即可。

[情境測試](REDTEAM.md) · [每週推演](https://github.com/baoqi-smart/pharmacy-compare-tw/actions/workflows/consumer.yml)

## 開發與貢獻

[提案 A](PRODUCT.md) · [第二方案與後續設計](DESIGN.md) · [本機 MCP](MCP.md) · [AI Skill](pharmacy-compare/SKILL.md) · [貢獻指南](CONTRIBUTING.md)

Node.js 22 或更新版本，無需外部套件。網頁使用 shell.html、form.html、兩份 CSS 及 bundle.cjs 列出的 JS。修改後重新產生 index.html。MCP 與 Skill 提供基本包裝、單位價格和毛利計算，進階使用紀錄和議價介面在網頁端。引擎變更時一併更新 Skill 的副本。

```sh
node bundle.cjs
node --test *test.cjs
node pharmacy-compare/scripts/calc.cjs < data/example.json
```

[AGPL-3.0-only](LICENSE) · 寶淇智慧科技
