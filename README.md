# 養和醫院建築史　1922–2022

[開啟互動網頁](https://nathan1658.github.io/hksh-history/)　·　[觀看兩分鐘工程延時](https://nathan1658.github.io/hksh-history/#cinema)

從跑馬地馬場望向山村道，沿着一百年的時間軸，看看花園旁的療養院如何發展成今日的院舍。這是獨立製作的歷史重構，並非院方出版物。

![馬場定鏡重構，2007 年李樹培院加建工程](docs/frames/2007.webp)

## 導覽

- 拖動時間軸，或按左右方向鍵切換九個歷史節點。按 **P** 切換寫實重構圖與可旋轉的 3D 模型。
- 按 **T** 觀看固定機位的工程延時。影片長 120 秒，1080p、24 fps，包含八個工程章節。進入播放器才會載入影片。
- 影片內按 **C** 切換工程字幕，**M** 切換配樂，**I** 開啟史料核對。暫停後可以按逗號或句號逐格查看。
- 在主畫面按 **V** 可對照七個街道位置。院方歷史照片和 Google 街景均在原網站開啟。

## 製作與史料

工程時序參考[養和百周年年表](https://www.hksh.com/A100/en/a100.html)、[護士學校歷史](https://www.hksh.com/education-training/hksh-school-of-nursing/history)、[王歐陽工程紀錄](https://www.wongouyang.com/projects/hong-kong-sanatorium-hospital-phase-i-ii-iii-redevelopment/?lang=zh-hant)及其他院史資料。詳見 [history.js](src/history.js) 和 [timeline.js](src/cinema/timeline.js)。

三維模型以 Three.js 顯示。定鏡影片以 Blender Cycles 渲染，結合動態投影、三維建築與 AI 生成材質。機位、舊樓外觀、每層施工時間、人車和光影均有推演成分。影片不能用來量度實際工期或建築尺寸。網頁內的對照圖取自重構影片，另有連結可查閱院方歷史照片。

## Local development

Use Node.js 22 or newer and a local installation of Google Chrome for the tests.

```sh
npm ci
npm run build
npm start
```

Visit http://127.0.0.1:4173/hksh-history/ or run `npm test` to start a separate local test server and check desktop and mobile navigation. Set `SITE_URL=https://nathan1658.github.io/hksh-history/` when running the tests against the live deployment.

The source lives in `src/`. GitHub Pages publishes `docs/` from `main`. Rebuild after editing and commit the updated files in both directories. The model, pre-rendered film, textures, stills and font subset are ready-to-serve assets in `docs/`. The repository contains the web app and its playback assets. It excludes production project files and hospital archive photographs.

## Credits

- Building footprints and elevations adapted from the [Lands Department Buildings dataset](https://portal.csdi.gov.hk/csdi-webpage/metadata/landsd_rcd_1637211194312_35158/html) via the Hong Kong [CSDI Portal](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC). © Government of the Hong Kong SAR and relevant organisations.
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. See [map.json](src/map.json) for the local extract, which also contains terrain data from [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/).
- Selected textures and sky from [Poly Haven](https://polyhaven.com/license), CC0. Third-party software and font licence notices are embedded in the page under 史料來源.
- Linked historical photographs remain the property of their respective rights holders.
