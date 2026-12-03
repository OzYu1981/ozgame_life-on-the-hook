# 吊掛人生 · Life on the Hook

[用手機或電腦開始試玩](https://ozyu1981.github.io/ozgame_life-on-the-hook/)

手機直向遊玩。選擇本發要用的模擬點數，等鋼梁與塔頂對齊，點工地或按「落梁」。電腦也可以按空白鍵。成功疊滿十層會收到驗收獎金，落空後吊車自動回到 0F。

## 共用排行榜

使用 Python 3.10 或更新版本，在遊戲目錄執行以下指令。

```sh
python server.py
```

開啟 [本機遊戲](http://127.0.0.1:8778/)。連到同一服務的玩家共用前十名，成績儲存在 `.local/ranking.sqlite3`。可用 `--database` 指定持久化磁碟上的資料庫路徑。

分享版使用 GitHub Pages 提供遊戲前端，透過 Cloudflare Worker 和 SQLite Durable Object 保存所有玩家的最高樓層。排行榜每五秒更新。每個 ID 首次登榜後綁定該瀏覽器，之後破紀錄會自動更新。

若要部署自己的排行榜，先用 Wrangler 登入 Cloudflare，再在此目錄執行 `npx wrangler@4 deploy --config backend/wrangler.jsonc`。將 Worker 網址加上 `/api/ranking` 填入 `index.html` 的 `pages-ranking-api`，並將 `backend/wrangler.jsonc` 的 `GAME_ORIGIN` 設為你的 Pages 網站來源。
