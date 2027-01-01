# 藥局商品比價｜本機 MCP

在支援 stdio 的 AI 用戶端使用 `prism_retail`。它讀取已整理的數字，不查外部行情、不辨識照片，也不判斷藥物能否互換。伺服器本身不連網、不保存輸入。交給 AI 的內容仍依該用戶端設定處理，請省略病歷、處方和聯絡資料。

## 設定

1. 準備 Node.js 22 或 24。將 `engine.js`、`server.cjs` 和 `mcp-test.cjs` 放在同一個資料夾，不需安裝 npm 套件。
2. 在該資料夾開啟終端機，執行 `node mcp-test.cjs`。應看到四行 PASS。
3. 讓用戶端執行 `node`，引數是 `server.cjs` 的絕對路徑。以下以接受 mcpServers 設定的用戶端為例，請改成實際路徑，保留原有伺服器設定。

```json
{"mcpServers":{"prism-retail":{"command":"node","args":["C:/Tools/Pharmacy/server.cjs"]}}}
```

若用戶端找不到 node，請將 command 改為 `node -p "process.execPath"` 所顯示的完整路徑。Windows 的 JSON 路徑可將反斜線換成正斜線。macOS 可用 `/Users/你的帳號/Pharmacy/server.cjs`。

## 試用

模擬例子。請 AI 用 prism_retail 比較兩款經確認內容相同的包裝，分開呈現每顆單價、買足 A 的數量需要幾包 B、實付差額及多買顆數。

```json
{
  "a":{"name":"A 小包","price":1680,"qty":60,"mg":600},
  "b":{"name":"B 大包","price":1280,"qty":120,"mg":600},
  "match":"same"
}
```

A 每顆 28 元，B 約 10.67 元。買一包 B 當下少付 400 元，多得 60 顆。折算相同數量的比例差額約 61.9%，不能用這個比例代替結帳差額。

- `price` 是每包折扣後含分攤運費的實付新台幣，`qty` 是同單位的實得整數數量。若要算每克指定成分成本，兩款都在 `mg` 填每單位同一成分的毫克數，否則兩款都省略。
- `match` 由使用者核對。同品有依據填 `same`，成分相近填 `similar`，無法確定填 `unknown`。後兩者不產生可省金額。
- 另有同稅基的 A 整包銷貨成本估計時，可同時加上 `costLow` 與 `costHigh`。沒有成本資料時省略兩欄，`scenario` 會是 null。其他通路售價不等於店家進價。估計毛利率的分母為 A 售價。
