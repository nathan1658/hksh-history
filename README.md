# 養和醫院建築史　1922–2022

[開啟互動網頁](https://nathan1658.github.io/hksh-history/)　·　[觀看紀錄片《山村道二號》](https://nathan1658.github.io/hksh-history/#documentary)

從跑馬地馬場望向山村道，沿着一百年的時間軸，看花園旁的療養院如何一步步長成今日的院舍。整個跑馬地是一個即時運算的三維場景：1922 年的拱廊大宅、1932 年的中院、五十年代的李樹芬院，直到 2008 年的玻璃高樓，都按舊照片和街景逐幢量度重建。這是獨立製作的歷史重構，並非院方出版物。

2022 年之後另有一段[未來構想](https://nathan1658.github.io/hksh-history/#future)，分五個階段推想到 2100 年。這是本頁的想像，並非院方規劃。

![2007 年，李樹培院加建工程](docs/frames/2007.webp)

## 導覽

| 按鍵 | 作用 |
| --- | --- |
| 左右方向鍵、空白鍵 | 切換九個歷史節點、播放院史 |
| **G** | 自由飛行：**W A S D** 移動，**空白鍵**上升，**Ctrl** 或 **C** 下降，**Shift** 加速，滑鼠環視 |
| **H** | 第一身步行：**W A S D** 步行，**Shift** 奔跑，**空白鍵**跳躍，滑鼠環視；**Esc** 釋放滑鼠，再按一次離開 |
| **T** | 紀錄片《山村道二號》，片長 4 分 40 秒 |
| **U** | 未來構想：2022 至 2100 年，再按一次返回院史 |
| **L** | 清晨、日間、黃昏、入夜、雨天 |
| **V** | 街景對照：站在七個 Google 街景位置，朝同一方向看模型 |
| **C** | 今昔對照：同一機位的兩個年代 |
| **Q** | 精細或流暢模式 |
| **F** | 全螢幕 |
| **I** | 收起說明，三維畫面佔滿視窗；手機上按「收起說明」，會同時進入全螢幕，按「顯示說明」返回 |
| **P** | 早前製作的 AI 重構圖冊，與三維模型分開存放 |

在手機瀏覽器的選單把網頁加到主畫面，便可像應用程式一樣開啟。開啟時仍要連接網絡。

## 紀錄片

影片並非預先輸出。畫面、光線、天氣、施工過程和鏡頭都在瀏覽器即時運算，所以任何一刻都可以停下來，拖動畫面環視四周。鏡頭以航拍、吊臂、軌道和手持四種方式運動，每一段歷史佔一日裏的一個時份，一百年由破曉走到入夜。配樂和環境聲為影片而作。

空白鍵播放或暫停，左右鍵跳章，加按 Shift 移動四秒，**C** 切換字幕，**M** 開關聲音，**F** 全螢幕，**Esc** 離開。

## 模型根據甚麼重建

- **位置與高度**：地政總署的建築物輪廓及標高，加上 OpenStreetMap 和 Overture Maps 的街道資料。
- **立面**：已拆卸的部分，先由舊照片反算相機位置，再把模型和照片重疊校正。現存的部分以 Google 街景核對，背面和天台以 Google 地球核對。
- **施工次序**：參考百周年年表、工務司署年報、王歐陽工程紀錄和施工期間的照片。
- **推算的部分**：沒有照片的背面、室內、用色、每層的施工時間、人車和天氣，都是按年代合理推測。詳見 [MODEL.md](MODEL.md)。

模型不能用來量度實際工期或建築尺寸。舊照片和 Google 的影像只提供連結，沒有收入本倉庫。各項史料的出處見 [history.js](src/history.js) 和網頁內的「史料來源」。

## 未來構想（2022–2100）

時間軸旁的「未來構想」接着 2022 年的模型，推想院址可以怎樣慢慢改變。五個站是 2035、2050、2065、2080 和 2100 年，網址可以直接寫 `#2065` 這樣的年份。院史的時間軸和紀錄片仍以 2022 年作結。

- 全部屬獨立構想，**並非院方規劃**，未經院方認可。每個畫面都標明「未來構想 · 非院方規劃」，收起說明、今昔對照和靜態圖片也一樣。
- 構想從現有模型出發：1932 年的中院、1956 年南翼的立面、沿街石牆和大樓的輪廓都保留。
- 高度上限和後退距離取自公開的城市規劃文件，氣候數字取自香港天文台。結構、斜坡、成本和審批都沒有計算。詳見 [MODEL.md](MODEL.md#2022-年以後)。

## Local development

Node.js 22 or newer.

```sh
npm ci
npm run build
npm start
```

Visit http://127.0.0.1:4173/hksh-history/. The source is in `src/`; GitHub Pages publishes `docs/` from `main`, so rebuild after editing and commit both.

```sh
npm test
```

first checks flying and walking against a small made-up street, then runs the page in the installed Google Chrome: a desktop, a street comparison, the film, a phone, the years after 2022, and the picture fallback for browsers without WebGL 2. `CHROME=/path/to/chrome` picks another browser, `SITE_URL=https://nathan1658.github.io/hksh-history/` checks the published copy, and `npm test phone` runs one visit only (`desktop`, `phone`, `future`, `stills`, `legacy`, `kept`, `gone`, `early`, `alone`, `plain`, `address`; the film is part of the first two).

### Publishing

GitHub Pages lets browsers keep every file for ten minutes, the page included. The build therefore names scripts and style after their contents (`site.1a2b3c4d.js`), and a page only ever asks for the files it was made with; if they are gone it fetches today's page once by itself. Whatever else changes its contents (models, textures, sounds, pictures) needs a new name as well. The page can be installed (`src/manifest.webmanifest`, icons from `tools/icons/build.mjs`); there is no service worker on purpose, so nothing else keeps old files.

`docs/site.js` and `docs/site.css` are the names from before. `src/bridge.js` gives pages from that time the present files; it may go once the first release with marked names has been out for a day.

### Where things are

| | |
| --- | --- |
| `src/app.js`, `src/set.js` | The page itself, published as `site.js`, and everything that draws, published as `set.js` and fetched by the page once its texts stand |
| `src/future.js`, `src/ideas.js`, `src/campus/future.js` | The ideas for the years after 2022: texts with their grounds, the page about them, and the shapes. The shapes are published as `later.js`, which nobody fetches before asking for those years |
| `src/engine/` | Renderer on three.js: sky, volumetric clouds, sun shadows, light probe, haze, lens and film stock, façade shaders, walls that weather with the years, a small modelling kit |
| `src/campus/` | The hospital, one file per building, in site metres. `site.js` holds the plan, the levels and the dates; `fittings.js`, `furnish.js` and `rooftop.js` the pipes, lamps, windows, furniture and roof plant that the buildings share |
| `src/world/` | Terrain, streets, racecourse, city, neighbours, plants, vehicles and people, each for any year from 1922 to 2022 |
| `src/stage.js` | Puts all parts at one moment in time and turns an hour, a date and a weather into light |
| `src/film/` | The documentary: `shots.js` is the whole film as data (cameras, lenses, light, words) |
| `tools/render/` | `film.mjs` draws stills of any second, `stills.mjs` the pictures of the page, `flight.mjs` checks that no camera path touches anything, `parts.mjs` walks every part through all the years and looks for faults |
| `tools/city/`, `tools/textures/`, `tools/score/`, `tools/fonts/`, `tools/icons/` | How the map data, the surfaces, the music, the fonts and the icons were made |

A quality tier is chosen by timing the graphics card. Add `?tier=low`, `medium`, `high` or `ultra` to the address to set it by hand. The scene may be computed at fewer pixels than the screen has; its samples are gathered over several pictures at the full size of the screen, so walls, windows and lettering stay sharp on high-density displays.

## Credits

- Building outlines and levels adapted from the [Lands Department Buildings dataset](https://portal.csdi.gov.hk/csdi-webpage/metadata/landsd_rcd_1637211194312_35158/html) via the Hong Kong [CSDI Portal](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC). © Government of the Hong Kong SAR and relevant organisations.
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and [Overture Maps Foundation](https://overturemaps.org/), ODbL. The files `docs/data/city.bin.gz` and `src/map.json` are derived databases under the same licence.
- Further footprints by Shi et al. ([doi:10.5281/zenodo.8174931](https://doi.org/10.5281/zenodo.8174931)), land cover © ESA WorldCover project 2021, canopy height by Meta and Taylor Geospatial, all CC BY 4.0. Terrain from [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), SRTM courtesy of the U.S. Geological Survey. Details in [tools/city/ATTRIBUTION.md](tools/city/ATTRIBUTION.md).
- The surfaces of walls, ground, roofs and bark, the rooms behind the windows, and the faces, worn cloth and hair of the people are photographs generated with OpenAI's image model through Codex; the prompts are in `tools/textures/photo/`. The faces belong to nobody. Weathering, leaves and clouds are drawn by `tools/textures/`. The materials of an earlier model in `docs/materials/` are from [Poly Haven](https://polyhaven.com/license), CC0.
- The hospital's emblem and name belong to their owner and appear here only to identify its buildings. This is an independent project.
- Score and sound written for this film. Piano: Salamander Grand Piano by Alexander Holm, CC BY 3.0. Other instruments are listed in [tools/score/README.md](tools/score/README.md).
- Fonts: Noto Serif and Sans CJK, Newsreader, Manrope, Libre Baskerville, SIL Open Font License. Software and font notices are embedded in the page.
- Historic photographs belong to their respective owners and are only linked.
