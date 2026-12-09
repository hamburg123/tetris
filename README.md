# TETRIS 8-BIT EDITION（紅白機俄羅斯方塊）

以經典紅白機（NES）美學打造的純前端網頁版俄羅斯方塊。結合原生 HTML5 Canvas 繪圖、現代俄羅斯方塊競技手感（7-Bag、踢牆旋轉、落點影子、暫存交換）、自創「自由落體重力加速」模式，以及零外部音檔的 Web Audio API 8-bit 即時合成音效。

🔗 **線上試玩**：https://hamburg123.github.io/tetris/

---

## 畫面預覽

| 開機主選單 | 遊戲主畫面 | 按鍵自訂視窗 |
| :---: | :---: | :---: |
| ![開機選單](./img/preview-menu.png) | ![遊戲畫面](./img/preview-game.png) | ![按鍵設定](./img/preview-settings.png) |

---

## 核心特色

* **雙遊戲模式**
  * **1P 經典模式（CLASSIC）**：固定節奏等速下落，每消除 10 行升級並縮短下落間隔（500ms 至 100ms）。
  * **進階：自由落體（GRAVITY）**：改用 `requestAnimationFrame` 物理迴圈模擬重力加速度（`v = v0 + g * t`），方塊高空緩降、中低空加速俯衝，隨等級強化重力係數。
  * **區域連線（開發中）**：保留未來擴充雙人對戰之選單入口。
* **現代競技手感**
  * **7-Bag 七袋洗牌制**：使用 Fisher-Yates 洗牌演算法，確保每 7 顆方塊必包含全部 7 種形狀，杜絕長時間缺長條（I）或連出三顆相同方塊。
  * **順／逆時針旋轉與踢牆（Wall Kick）**：實作 10 組偏移備案（含貼牆推擠與 T-Spin 斜下踢）。
  * **落點影子（Ghost Piece）**：以 20% 透明度即時預覽落點位置。
  * **暫存交換（Hold）**：每回合限換一次，換回時自動重置方位、座標與自由落體初速。
* **8-bit 純前端合成音效（零外部 MP3）**
  * 採用 Web Audio API 即時合成方波（Square）、三角波（Triangle）與鋸齒波（Sawtooth），涵蓋選單點擊、移動、旋轉、速降、暫存、消行、升級、暫停與 Game Over 共 9 種音效。
  * 右上角常駐 `SFX: ON / OFF` 開關，全畫面即時切換靜音。
* **完整自訂按鍵與本地存檔（`localStorage`）**
  * 透過 Bootstrap 5.3.8 Modal 介面動態綁定全部 8 項操作鍵，並即時同步更新左側 `KEYS` 提示欄。
  * 自動保存「各模式獨立歷史最高分（BEST）」、「自訂按鍵配置」與「靜音狀態」，重整網頁不遺失。
* **復古視覺與離線支援**
  * 搭配 `Press Start 2P`（英數）與本機開源繁體像素字體 `Cubic 11（俐方體 11 號）`、`DotGothic16` 逐字回退，兼顧 CRT 掃描線與立體方塊高光陰影。
  * 內建本機版 Bootstrap 5.3.8 CSS/JS 與字型檔，離線環境亦可完整操作。

---

## 預設操作按鍵

所有按鍵皆可於開機選單點擊 **「⚙ 操作說明與按鍵設定」** 自由更改：

| 動作 | 預設按鍵 | 備註 |
| :--- | :--- | :--- |
| 向左 / 向右移動 | `←` / `→` | 支援長按移動 |
| 加速緩降 | `↓` | 手動逐格下移 |
| 順時針旋轉 | `↑`（另支援 `X`） | 支援貼牆踢牆與 T 轉；若 `X` 未被綁定至其他動作即自動作為備用鍵 |
| 逆時針旋轉 | `Z` | 支援貼牆踢牆 |
| 瞬間速降（Hard Drop） | `SPACE` | 直接落底並鎖定 |
| 暫存交換（Hold） | `C` | 每回合落地前限用一次 |
| 暫停 / 繼續 | `P` | 顯示畫布內暫停遮罩並停止物理計時 |

### 計分規則

* 單次消除 **1 / 2 / 3 / 4 行**：基礎分數分別為 **100 / 300 / 500 / 800** × 當前等級（Level）。
* 每累計消除 **10 行** 提升 1 級。

---

## 技術架構與目錄結構

* **前端核心**：HTML5 Canvas、CSS3、Vanilla JavaScript（ES6+）
* **UI 框架**：Bootstrap 5.3.8（RWD 三欄排版與 Modal 互動視窗）
* **音效引擎**：Web Audio API（IIFE 閉包封裝）
* **資料持久化**：Web Storage API（`localStorage`）

```text
tetris/
├── index.html                    # 開機選單、三欄遊戲畫面與按鍵設定 Modal
├── css/
│   ├── bootstrap.css             # Bootstrap 5.3.8 本機樣式
│   └── style.css                 # 紅白機主題、字體回退、CRT 掃描線與動畫
├── js/
│   ├── bootstrap.bundle.min.js   # Bootstrap 5.3.8 本機 JS 套件
│   ├── sound.js                  # Web Audio API 8-bit 合成音效模組
│   └── game.js                   # 盤面狀態、碰撞、踢牆、雙模式迴圈與存檔邏輯
├── fonts/
│   └── Cubic_11.woff2            # 俐方體 11 號（繁體中文像素字體）
└── img/
    └── icon.svg                  # 自製紅白機主題分頁圖示
```

---

## 本機執行方式

```bash
git clone [https://github.com/hamburg123/tetris.git](https://github.com/hamburg123/tetris.git)
cd tetris
```

使用 VS Code 的 **Live Server** 擴充套件開啟 `index.html`，或於專案根目錄啟動任一靜態伺服器即可遊玩。

---

## 未來擴充計畫

* [ ] 以 Web Audio API 實作經典 8-bit 背景音樂（Korobeiniki）與獨立開關
* [ ] 行動裝置響應式觸控按鍵（十字鍵＋旋轉／速降鈕）
* [ ] 消行閃白動畫與觸底鎖定延遲（Lock Delay）
* [ ] 實作雙人同機對戰與 WebSocket 區域連線垃圾行互砸機制