# 吊掛人生 · Life on the Hook

[用手機或電腦開始試玩](https://ozyu1981.github.io/ozgame_life-on-the-hook/)

手機直向遊玩。選擇本發要用的模擬點數，等鋼梁與塔頂對齊，點工地或按「落梁」。電腦也可以按空白鍵。鋼梁與塔頂重疊至少 1 個遊戲像素就立即計層及派彩，下一根梁沿用實際重疊的寬度。鬆鉤前整根梁寬為 1～5 像素時，接住後有一半機會左右輕晃。成功疊滿十層會收到驗收獎金，落空時畫面在原樓層停留兩秒，再自動下降到 0F。

## 共用排行榜

使用 Python 3.10 或更新版本，在遊戲目錄執行以下指令。

```sh
python server.py
```

開啟 [本機遊戲](http://127.0.0.1:8778/)。連到同一服務的玩家共用前十名，成績儲存在 `.local/ranking.sqlite3`。可用 `--database` 指定持久化磁碟上的資料庫路徑。

分享版使用 GitHub Pages 提供遊戲前端，透過 Cloudflare Worker 和 SQLite Durable Object 保存所有玩家的最高樓層。第一局失敗後會在原樓層停留兩秒，再邀請玩家輸入名稱，提交本局的最終樓層。送出成功或略過後，吊車才會自動下降到 0F。首次邀請只顯示一次，略過後仍可點工地排行榜的「首次登榜」，提交已保存的最高樓層。之後每座塔結束時會自動同步新紀錄。排行榜每五秒更新前十名，已登榜的玩家在榜單下方可看到自己的名次，包括第十一名以後。

若要部署自己的排行榜，先用 Wrangler 登入 Cloudflare，再在此目錄執行 `npx wrangler@4 deploy --config backend/wrangler.jsonc`。將 Worker 網址加上 `/api/ranking` 填入 `index.html` 的 `pages-ranking-api`，並將 `backend/wrangler.jsonc` 的 `GAME_ORIGIN` 設為你的 Pages 網站來源。
