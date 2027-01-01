# 藥價透視

[手機或電腦開啟比價](https://baoqi-smart.github.io/pharmacy-compare-tw/) · [供應商出貨核對](https://baoqi-smart.github.io/pharmacy-compare-tw/supply.html) · [取得離線版](https://github.com/baoqi-smart/pharmacy-compare-tw/releases/latest)

v0.1.0 是保健食品與一般零售商品的開源試用版。免帳號、免安裝，所有範例皆為虛構。

## 先看會用掉多少，再決定要不要談價

1. 從「新比價」輸入實付及數量，可貼上手機辨識的文字。拍攝 EAN 條碼只搜尋本機已存紀錄。逐項核對完整配方、版本與含量，未確認時分列單價。
2. 到「效期與習慣」填寫近 30 天使用量、現有庫存、兩包到期日與開封期限。輸入過往剩餘量並存入紀錄，最近三包中兩包沒用完就提醒。以 A 品名、成分和單位含量對應自己的紀錄。
3. 到「多店議價」填入各店獨立報價，確認後依買足需求的含運總額排序。議價卡只採剛好買足 A 包數量的條件，顯示價差、中位數、可複製詢價文字。有效期與交易條件需親自確認。
4. 試算 A 的毛利需另填可信的成本區間。其他店的零售價格不能證明它的成本。

例子中小包 30 粒 360 元，大包 60 粒 540 元。若每 30 天只用 12 粒，兩包距到期都剩 90 天，沒有庫存，大包預計只用到 36 粒，實際每粒 15 元。小包每粒 12 元。大包降到 432 元才打平。若同條件小包能買到 300 元，大包打平價會降到 360 元。

![虛構試算的手機畫面](preview.png)

## 適用範圍

- 保健食品的用量記錄只為估計浪費。勿為用完而加量。成人維生素 D 上限對照限本人確認適用範圍且輸入全部來源後使用。其他營養素尚無內建三地資料。參閱[台灣國健署](https://health99.hpa.gov.tw/storage/pdf/materials/22384.pdf#page=194)、[美國 NIH](https://ods.od.nih.gov/factsheets/VITAMIND-HealthProfessional/)、[日本厚生勞動省](https://www.mhlw.go.jp/web/t_doc?dataId=78ab4652&dataType=0)。上限不能當成建議攝取量。本工具不處理藥品交易或用藥替代。
- 草稿與歷史資料存在瀏覽器本機，備份為明文。勿在共用裝置輸入敏感資料。可下載 HTML 至自己的電腦離線使用。ES 模組或第三方服務都不需要。
- 供應商可另開 supply.html，在本機貼入代碼化自有帳冊、據點對照及獲授權的觀察資料，核對 GTIN、批號與日期。沒有門市價格、消費者資料或自動處分功能。缺少直送紀錄仍需核實轉供、舊庫存和帳期。此頁不會讀取比價紀錄。
- 尚未連結全台即時價格、收據上傳、店家投標、發券或檢舉服務。

## 開發與貢獻

[提案 A](PRODUCT.md) · [第二方案與後續設計](DESIGN.md) · [本機 MCP](MCP.md) · [AI Skill](pharmacy-compare/SKILL.md) · [貢獻指南](CONTRIBUTING.md)

Node.js 22 或更新版本，無需外部套件。網頁使用 shell.html、form.html、兩份 CSS 及 bundle.cjs 列出的 JS。修改後重新產生 index.html。MCP 與 Skill 提供基本包裝、單位價格和毛利計算，進階使用紀錄和議價介面在網頁端。引擎變更時一併更新 Skill 的副本。

```sh
node bundle.cjs
node --test *test.cjs
node pharmacy-compare/scripts/calc.cjs < data/example.json
```

[AGPL-3.0-only](LICENSE) · 寶淇智慧科技
