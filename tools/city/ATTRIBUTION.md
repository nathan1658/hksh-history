# City data: sources and licences

`docs/data/city.bin.gz` is written by `tools/city/build_city.py` and read by `src/world/data.js`.
Everything in it comes from the open data below; nothing was taken from Google, from photographs or from other 3D models.

| Used for | Source | Licence | Credit to show |
| --- | --- | --- | --- |
| Outlines, base and roof levels of 1,150 buildings within 1.24 km (`src: 0`), ground levels | Lands Department "Building" layer `landsd_rcd_1637211194312_35158`, CSDI Portal, as already stored in `tools/city/skyline.json` and `src/blocks.json` | Terms of the CSDI Portal (reuse with acknowledgement of source and ownership), as already applied in this project | © Government of the Hong Kong SAR and relevant organisations. Adapted from Lands Department Building, CSDI Portal |
| All other buildings and building parts, roads, tram, coastline, water, parks, pitches, racecourse, woodland and scrub outlines, summit heights | Overture Maps Foundation, release `2026-12-16.0`, themes buildings, transportation and base; contains OpenStreetMap, and a few TomTom road attributes | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | © OpenStreetMap contributors, Overture Maps Foundation |
| Building footprints that OpenStreetMap lacks (one in four of the Overture footprints in the region) | Shi, Q. et al., building footprints of East Asia, [doi:10.5281/zenodo.8174931](https://doi.org/10.5281/zenodo.8174931), through Overture | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Shi et al., CC BY 4.0 |
| Built-up and vegetated land outside the mapped woodland | ESA WorldCover 2021, through Overture `land_cover` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium |
| Hills | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) by Mapzen / Tilezen (`terrarium`), which is SRTM on land in Hong Kong | Open data; the tile set asks for attribution of its sources | Terrain Tiles by Mapzen; SRTM courtesy of the U.S. Geological Survey, ETOPO1 courtesy of NOAA |
| Density of trees and scrub in the masks, single trees | Canopy Height Map v2, Meta (Data for Good), repackaged by Taylor Geospatial Engine Labs on Source Cooperative (`tge-labs/meta-chm-v2`); Tolan et al. 2024, [arXiv:2304.07213](https://arxiv.org/abs/2304.07213); Brandt et al. 2026, [arXiv:2603.06382](https://arxiv.org/abs/2603.06382) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Canopy height: Meta, Data for Good; Taylor Geospatial Engine Labs, CC BY 4.0 |

**Changes made.** Outlines are simplified to ten corners and rounded to 0.25 m (0.5 m beyond 3.3 km), roof shapes are flattened, bare ground is
reconstructed, deck heights of flyovers and the heights of about 5,000 buildings are estimates (`estimated: true`).

**Licence of the file.** `docs/data/city.bin.gz` is a database derived from ODbL data and is offered under the ODbL 1.0, with the credits above.
A picture or film made with it only needs the credits. `loadCity()` returns them as `credit`, ready for the page's credit line.

## How missing values were filled

* **Height of a building**, in this order: surveyed roof level; `height` tag; `num_floors` x storey height + roof (residential 3.02 n + 5 m, low
  residential 3.2 n + 2 m, office 3.75 n + 6 m, institution 3.7 n + 2 m, industrial 4.1 n + 3 m, fitted to the survey); the 19 values listed under
  `FIXES` in the script, judged from use and storeys; otherwise a random forest trained on the 1,580 footprints inside the surveyed ring, from
  footprint size and shape, heights of the nine nearest known buildings, density, use, and the height of the 2000 surface model above the ground.
  Its cross-validated error is 8 m (median) and 15 m (mean). Caps by use and size keep sheds, houses, schools and podia low.
* **Ground.** The surface model contains towers and trees. In vegetation the canopy is subtracted; in streets the ground is a smooth surface through 957
  surveyed base levels, the tramway (z = -4.1), the waterfront (z = -3.8), the racecourse (z = -2.6) and the lowest surface pixels. Surveyed bases that
  are podium roofs are recognised and left out. Mapped summits get their mapped height.
* **Flyovers.** 6.2 m per level above the ground, footbridges 5.6 m, ramps at 5.5 %.

## Compared with `src/map.json`

`near` covers the same 201 x 201 points as `map.json`'s `heights` and should replace them: that grid is cut to 0 at the bottom and is 0 everywhere
north-west of a straight line from about (-385,-700) to (-110,-240), where Broadwood Road and Leighton Hill rise to 20 to 90 m; it also carries 20 to
40 m of tower noise on built-up slopes. `matchBorder(city, heights)` bends `mid` to the old grid for a scene that still uses it.

## Repeating the build

Overture keeps a release on S3 for about two months. Use `--release` with a current one; row counts and heights will then differ a little.
