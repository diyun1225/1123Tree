# Gesture Tree｜掌心聖誕 🎄✨

結合 **粉紅無名小站網誌風格**、**純 3D ASCII 聖誕樹**、**MediaPipe 鏡像手勢魔法**、**聖誕卡匯出**與**研究生渡劫籤**的純前端互動網站。

## 功能亮點

- **純前端靜態架構**：HTML、CSS、JavaScript ES Modules，所有發布檔案集中於 `docs/`，全面採用相對路徑，無需後端或 API Key，可直接透過 GitHub Pages（`main` / `docs`）上線。
- **固定相容版本依賴**（不使用 `latest`）：
  - `Three.js 0.170.0`
  - `@mediapipe/tasks-vision 0.10.18`（Hand Landmarker，全本機瀏覽器推論、不上傳影像）
- **純 3D ASCII 聖誕樹與四種形態變形**：
  - 3D ASCII 聖誕樹（含螺旋發光燈串、立體頂星、9 位吉伊卡哇聖誕夥伴與飄落奶蛋）
  - 四種平滑變形：**聚攏聖誕樹 / 星河 / 3D ASCII 奶蛋（變換時爆漿碎裂）/ 3D ASCII 粉紅愛心**
  - 三種主題配色：**經典聖誕 / 香檳星光 / 極光雪夜**
  - 支援滑鼠／觸控拖曳旋轉、點燈亮度、下雪開關、自動旋轉與 `prefers-reduced-motion`
- **手勢魔法（本機攝影機辨識）**：
  1. `🖐️＋☝️` 一手張掌＋另一手豎食指轉腕：召喚聖誕樹（召喚後單手 `☝️` 轉腕可連續旋轉）
  2. `✊✊` 雙手握拳：聚攏成聖誕樹
  3. `✊` 單手握拳：變成 3D ASCII 奶蛋（換成別的手勢就碎掉爆漿）
  4. `🫶` 雙手比愛心：變成粉紅 3D ASCII 愛心
  5. `✌️` 比耶派對魔法：切換主題配色＋自動掛上驚喜裝飾＋灑下派對星塵
- **裝飾盤、霓虹願望跑馬燈 & 1200×1500 聖誕卡**：
  - 6 款立體掛飾（點樹身掛上或自動掛上）、60 字願望（支援繁中與 Emoji、`localStorage` 本機保存）與直式 PNG 聖誕卡預覽／下載。
- **研究生渡劫籤**：
  - 位於聖誕初音正上方的可愛無害求籤桶，點擊搖籤後 100% 抽出粉色聖誕風格大凶／極凶／無上大凶神諭籤詩與毒舌解籤。

## 本機啟動與預覽

因為使用 ES Modules 與本機攝影機（需 `localhost` 或 `HTTPS`），請使用本機伺服器啟動：

```bash
python3 -m http.server 8000 --directory docs
```

接著在瀏覽器開啟 `http://localhost:8000/`。

## 執行手勢單元測試

```bash
node --test tests/dialGesture.test.mjs
```

## GitHub Pages 部署方式

1. 進入 GitHub Repository 的 **Settings → Pages**。
2. **Build and deployment → Source** 選擇 **Deploy from a branch**。
3. **Branch** 選擇 `main`，資料夾選擇 `/docs`，按 **Save**。
4. 等待約 1～2 分鐘即可透過 HTTPS 網址開啟（支援本機手勢攝影機）。
