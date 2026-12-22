#!/usr/bin/env python3
"""Builds docs/data/city.bin.gz: the real terrain, coast, buildings, roads and racecourse around the hospital.

    python3 -m venv /tmp/cityenv && /tmp/cityenv/bin/pip install numpy scipy shapely pillow pyarrow rasterio scikit-learn zopfli
    /tmp/cityenv/bin/python -I tools/city/build_city.py --cache /tmp/citycache            # everything
    ... build_city.py --cache /tmp/citycache --only fetch|ground|mask|buildings|lines|pack   # one stage

Every stage leaves its result in the cache folder, so a stage can be repeated on its own.

Sources (licences and credits: tools/city/ATTRIBUTION.md)
  * tools/city/skyline.json, src/blocks.json   Lands Department building survey (CSDI): outline, base and roof level
  * Overture Maps                       buildings, building parts, roads, coast, land use, vegetation
  * Mapzen terrarium tiles              surface model (SRTM in Hong Kong, so it contains towers and tree tops)
  * Meta canopy height map v2           1.2 m canopy heights, used for the vegetation masks and the tree list

Site frame: E=(lon-114.18294)*103069, N=(lat-22.26931)*110740, x=-.74968E+.6618N, y=-.6618E-.74968N, metres.
Heights are z = mPD - 8.1. Mean sea level (about 1.3 mPD) is z = -6.8. Rings run counter-clockwise in (x, y).
"""
import argparse, collections, gzip, json, math, os, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage as nd, sparse as sp
from scipy.sparse.linalg import cg
from scipy.spatial import cKDTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
RELEASE = '2026-12-16.0'
LON0, LAT0, KE, KN, CA, CB = 114.18294, 22.26931, 103069., 110740., .74968, .6618
DATUM, SEA_Z = 8.1, -6.8
MSL = 1.2                      # the surface model is relative to mean sea level, 0 mPD lies about 1.2 m below it
COURSE_Z = -2.6                # racecourse level: surveyed base of the stands and the track-side huts (5.4 to 5.9 mPD)
# nested height grids: every border node of a finer grid lies on a grid line of the next one
NEAR, MID, FAR = (201, -700., 7.), (221, -1540., 14.), (373, -13020., 70.)
MASK, SEAMASK = (800, -1598., 4.), (700, -6990., 20.)
MAX_RING = 10
T0 = time.time()
CACHE = None


def say(*a):
    print(f'[{time.time() - T0:5.1f}s]', *a, flush=True)


def to_site(ll):
    e, n = (ll[:, 0] - LON0) * KE, (ll[:, 1] - LAT0) * KN
    return np.column_stack([-CA * e + CB * n, -CB * e - CA * n])


def to_lonlat(x, y):
    k = CA * CA + CB * CB
    return LON0 + (-CA * x - CB * y) / k / KE, LAT0 + (CB * x - CA * y) / k / KN


def cached(name):
    return os.path.join(CACHE, name)


# ------------------------------------------------------------------ download
OVERTURE = {'building': ('buildings', 10.4), 'building_part': ('buildings', 10.4), 'water': ('base', 19.5), 'land': ('base', 19.5),
            'land_cover': ('base', 19.5), 'land_use': ('base', 10.4), 'infrastructure': ('base', 10.4), 'segment': ('transportation', 5.)}


def fetch_overture(release):
    """Reads only the parquet row groups whose bbox statistics touch Hong Kong."""
    import pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq
    pa.set_io_thread_count(12)
    ca = next((os.environ[k] for k in ('AWS_CA_BUNDLE', 'SSL_CERT_FILE', 'CURL_CA_BUNDLE') if os.environ.get(k)), None)
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy'),
                         tls_ca_file_path=ca, request_timeout=40, connect_timeout=15)

    def groups(path, box):
        md = pq.ParquetFile(s3.open_input_file(path)).metadata
        names = [md.row_group(0).column(i).path_in_schema for i in range(md.num_columns)]
        ix = [names.index('bbox.' + k) for k in ('xmin', 'xmax', 'ymin', 'ymax')]
        out = []
        for r in range(md.num_row_groups):
            s = [md.row_group(r).column(i).statistics for i in ix]
            if s[0].min <= box[1] and s[1].max >= box[0] and s[2].min <= box[3] and s[3].max >= box[2]:
                out.append(r)
        return path, out

    for kind, (theme, km) in OVERTURE.items():
        dst = cached(kind + '.parquet')
        if os.path.exists(dst):
            continue
        box = (LON0 - km * 1e3 / KE, LON0 + km * 1e3 / KE, LAT0 - km * 1e3 / KN, LAT0 + km * 1e3 / KN)
        sel = fs.FileSelector(f'overturemaps-us-west-2/release/{release}/theme={theme}/type={kind}')
        files = [f.path for f in s3.get_file_info(sel) if f.path.endswith('.parquet')]
        with ThreadPoolExecutor(10) as ex:
            hits = [h for h in ex.map(lambda p: groups(p, box), files) if h[1]]
        parts = []
        for path, rows in hits:
            t = pq.ParquetFile(s3.open_input_file(path), pre_buffer=True).read_row_groups(rows)
            b = t['bbox'].combine_chunks()
            keep = pc.and_(pc.and_(pc.less_equal(b.field('xmin'), box[1]), pc.greater_equal(b.field('xmax'), box[0])),
                           pc.and_(pc.less_equal(b.field('ymin'), box[3]), pc.greater_equal(b.field('ymax'), box[2])))
            parts.append(t.filter(keep))
        t = pa.concat_tables(parts, promote_options='default')
        pq.write_table(t, dst + '.part', compression='zstd')
        os.replace(dst + '.part', dst)
        say('overture', kind, t.num_rows)


def tile_xy(lon, lat, z):
    n = 2. ** z
    return (np.asarray(lon) + 180) / 360 * n, (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n


def dem_tiles(z, half):
    x0, y1 = tile_xy(LON0 - half / KE, LAT0 - half / KN, z)
    x1, y0 = tile_xy(LON0 + half / KE, LAT0 + half / KN, z)
    return int(x0), int(x1), int(y0), int(y1)


DEMS = {13: 19500, 14: 7000, 15: 2600}


def fetch_dem():
    os.makedirs(cached('dem'), exist_ok=True)

    def get(job):
        dst = cached('dem/%d_%d_%d.png' % job)
        for attempt in range(4):
            if os.path.exists(dst):
                return
            try:
                data = urllib.request.urlopen('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/%d/%d/%d.png' % job, timeout=40).read()
                open(dst + '.part', 'wb').write(data)
                os.replace(dst + '.part', dst)
            except OSError:                                        # a dropped connection: wait and ask again
                if attempt == 3:
                    raise
                time.sleep(1 + attempt)
    jobs = []
    for z, half in DEMS.items():
        x0, x1, y0, y1 = dem_tiles(z, half)
        jobs += [(z, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
    with ThreadPoolExecutor(6) as ex:
        list(ex.map(get, jobs))
    say('terrain tiles', len(jobs))


MERC = 6378137.


def fetch_canopy(name, half, overview=None):
    if os.path.exists(cached(name)):
        return
    os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR')
    import rasterio
    from rasterio.windows import from_bounds
    c = [to_lonlat(x, y) for x in (-half, half) for y in (-half, half)]
    lon, lat = [p[0] for p in c], [p[1] for p in c]
    mx = lambda v: math.radians(v) * MERC
    my = lambda v: math.asinh(math.tan(math.radians(v))) * MERC
    quads = []
    for la in (max(lat), min(lat)):              # the window straddles two zoom-10 tiles, north then south
        x, y = (int(v) for v in tile_xy(LON0, la, 10))
        q = ''.join(str((x >> i & 1) + 2 * (y >> i & 1)) for i in range(9, -1, -1))
        if q not in quads:
            quads.append(q)
    rows = []
    for q in quads:
        url = '/vsicurl/https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/tge-labs/meta-chm-v2/chm/' + q + '.tif'
        with rasterio.open(url, **({} if overview is None else dict(overview_level=overview))) as r:
            w = from_bounds(mx(min(lon)), my(min(lat)), mx(max(lon)), my(max(lat)), r.transform).round_offsets().round_lengths()
            w = w.intersection(rasterio.windows.Window(0, 0, r.width, r.height))
            rows.append((r.read(1, window=w), r.window_transform(w)))
    np.savez_compressed(cached(name), a=np.vstack([a for a, _ in rows]), t=np.array(rows[0][1])[:6])
    say('canopy', name, [a.shape for a, _ in rows])


def fetch(release):
    fetch_overture(release)
    fetch_dem()
    fetch_canopy('canopy.npz', 1720.)              # 1.2 m pixels
    fetch_canopy('canopy_wide.npz', 7200., 2)      # every eighth pixel


# ------------------------------------------------------------------ readers
class Layer:
    """One Overture type in site coordinates."""
    memo = {}

    def __new__(cls, kind):
        if kind not in cls.memo:
            cls.memo[kind] = object.__new__(cls)
        return cls.memo[kind]

    def __init__(self, kind):
        if hasattr(self, 'g'):
            return
        import pyarrow.parquet as pq
        self.t = t = pq.read_table(cached(kind + '.parquet'))
        cols, n = t.schema.names, t.num_rows
        g = shapely.transform(shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False)), to_site)
        poly = shapely.get_dimensions(g) == 2
        g[poly] = shapely.make_valid(g[poly])
        self.g, self.n = g, n
        col = lambda k: np.array(t[k].to_pylist(), object) if k in cols else np.full(n, None, object)
        self.name = np.array([(v or {}).get('primary') or '' for v in t['names'].to_pylist()], object) if 'names' in cols else np.full(n, '', object)
        self.st, self.cl = col('subtype'), col('class')
        self.level = np.array([v or 0 for v in col('level')])
        num = lambda k: np.array([np.nan if v is None else float(v) for v in col(k)])
        if kind.startswith('building'):
            self.height, self.floors, self.min_height, self.min_floor, self.roof_height = (num(k) for k in ('height', 'num_floors', 'min_height', 'min_floor', 'roof_height'))
            self.under = np.array([bool(v) for v in col('is_underground')])
            self.osm = np.array([v[0]['dataset'] == 'OpenStreetMap' for v in t['sources'].to_pylist()])

    def pick(self, *classes):
        return self.g[np.isin(self.cl.astype(str), classes)]


def read_survey():
    """Lands Department outlines: [id, ring, base z, top z, floors]. 'blocks' are drawn by the near scene and only used as evidence here."""
    sky = [(q[0], q[4], q[1], q[2], q[3]) for q in json.load(open(os.path.join(ROOT, 'tools/city/skyline.json')))['polys']]
    blocks = [(k, v[4], v[1], v[2], v[3], v[0]) for k, v in json.load(open(os.path.join(ROOT, 'src/blocks.json')))['blocks'].items()]
    return sky, blocks


def valid_ring(ring):
    return shapely.make_valid(shapely.Polygon(ring))


def perched(xy, base):
    """Towers in the flat districts whose surveyed base is a podium roof that the extract does not contain: their base lies well
    above a robust plane through the bases of their neighbours, or above several neighbours that stand on the reclaimed level
    (under z = -1). Hillsides and the hospital's own slope are left alone, there the ground itself jumps."""
    tree, high = cKDTree(xy), np.zeros(len(xy), bool)
    for i, p in enumerate(xy):
        j = np.array([k for k in tree.query_ball_point(p, 110) if base[k] < -1], int)
        d = np.hypot(*(xy[j] - p).T)
        if len(j) > 2 and d.min() < 75 and np.hypot(*p) > 330:
            high[i] = base[i] - np.average(base[j], weights=1 / (d + 20)) > 3.2 + .03 * d.min()
    near = tree.query_ball_point(xy, 150)
    for _ in range(4):
        now = high.copy()
        for i, p in enumerate(xy):
            j = np.array([k for k in near[i] if k != i and not high[k]], int)
            if len(j) < 6:
                continue
            w0 = 1 / (1 + (np.hypot(*(xy[j] - p).T) / 60) ** 2)
            A, z, w = np.column_stack([np.ones(len(j)), (xy[j] - p) / 100]), base[j], w0
            for _ in range(10):
                c = np.linalg.solve(A.T @ (w[:, None] * A) + np.diag([0, .05, .05]) * w.sum() / 10, A.T @ (w * z))
                r = z - A @ c
                spread = max(1.2, 1.48 * np.median(abs(r)))
                w = w0 / (1 + (r / 1.5 / spread) ** 2) ** 2
            now[i] = high[i] or np.hypot(*p) > 330 and c[0] < 11 and np.hypot(c[1], c[2]) < 7 and spread < 4.8 and base[i] - c[0] > 3.2
        if np.array_equal(now, high):
            break
        high = now
    return high


def survey_ground(everything=False):
    """Surveyed base levels that really are ground: outlines standing on another outline (towers on podia) are left out."""
    sky, blocks = read_survey()
    items = [(valid_ring(r), b, t) for _, r, b, t, _ in sky] + [(valid_ring(q[1]), q[2] - DATUM, q[3] - DATUM) for q in blocks if q[2] is not None and q[3]]
    P, base, top = np.array([q[0] for q in items], object), np.array([q[1] for q in items]), np.array([q[2] for q in items])
    ok = np.ones(len(P), bool)
    for u, v in zip(*shapely.STRtree(P).query(P, predicate='intersects')):
        if u != v and base[v] < base[u] - 2.5 and top[v] >= base[u] - 3 and P[u].intersection(P[v]).area > .05 * P[u].area:
            ok[u] = False
    c = shapely.centroid(P)
    xy = np.column_stack([shapely.get_x(c), shapely.get_y(c)])
    ok[np.where(ok)[0][perched(xy[ok], base[ok])]] = False
    return ok if everything else (xy[ok], base[ok])


def tram_ground():
    """The tramway follows the old waterfront: 141 surveyed buildings within 60 m of it have a median base of z = -4.3 (3.8 mPD) and
    nine in ten lie between -4.7 and -3.3. The Happy Valley loop, which climbs a little, is left out."""
    s, out = Layer('segment'), []
    for g in s.g[(s.st == 'rail') & (s.cl == 'tram')]:
        out += [shapely.get_coordinates(shapely.line_interpolate_point(g, np.arange(8, g.length, 45)))]
    p = np.vstack(out)
    p = p[~((p[:, 0] > -120) & (p[:, 0] < 760) & (p[:, 1] > -700))]
    return p, np.full(len(p), -4.1)


class Dem:
    """Mosaic of terrarium tiles, sampled in the site frame as z (mPD - 8.1)."""

    def __init__(self, z):
        x0, x1, y0, y1 = dem_tiles(z, DEMS[z])
        self.z, self.x0, self.y0 = z, x0, y0
        self.a = np.vstack([np.hstack([self.tile(z, x, y) for x in range(x0, x1 + 1)]) for y in range(y0, y1 + 1)])

    @staticmethod
    def tile(z, x, y):
        p = np.asarray(Image.open(cached(f'dem/{z}_{x}_{y}.png')).convert('RGB')).astype(np.float64)
        return p[..., 0] * 256 + p[..., 1] + p[..., 2] / 256 - 32768

    def __call__(self, x, y):
        u, v = tile_xy(*to_lonlat(x, y), self.z)
        c = [((v - self.y0) * 256 - .5).ravel(), ((u - self.x0) * 256 - .5).ravel()]
        return nd.map_coordinates(self.a, c, order=1, mode='nearest').reshape(np.shape(x)) + MSL - DATUM


class Canopy:
    def __init__(self, box=1, name='canopy.npz'):
        q = np.load(cached(name))
        self.raw, self.t = q['a'], q['t']
        self.a = nd.uniform_filter(self.raw.astype(np.float32), box) if box > 1 else self.raw.astype(np.float32)

    def __call__(self, x, y, fill=0.):
        lon, lat = to_lonlat(x, y)
        u, v = np.radians(lon) * MERC, np.arcsinh(np.tan(np.radians(lat))) * MERC
        c = [((v - self.t[5]) / self.t[4] - .5).ravel(), ((u - self.t[2]) / self.t[0] - .5).ravel()]
        return nd.map_coordinates(self.a, c, order=1, mode='constant', cval=fill).reshape(np.shape(x))


# ------------------------------------------------------------------ rasters and grids
def axes(grid):
    n, x0, st = grid
    g = x0 + st * np.arange(n)
    return np.meshgrid(g, g)


def bilinear(h, grid, x, y):
    n, x0, st = grid
    return nd.map_coordinates(h, [np.ravel((np.asarray(y, float) - x0) / st), np.ravel((np.asarray(x, float) - x0) / st)], order=1, mode='nearest').reshape(np.shape(x))


def cover(geoms, grid, ss=4, width=None):
    """Share (0..1) of each cell covered by polygons, or by lines of the given width. Cell centres are x0 + i*step."""
    n, x0, st = grid
    k, o = ss / st, x0 - st / 2
    im = Image.new('L', (n * ss, n * ss), 0)
    d = ImageDraw.Draw(im)
    f = lambda c: [((x - o) * k - .5, (y - o) * k - .5) for x, y in c]
    geoms = np.atleast_1d(np.asarray(geoms, object))
    geoms = geoms[shapely.intersects(geoms, shapely.box(o, o, o + n * st, o + n * st))] if len(geoms) else geoms
    for i, g in enumerate(geoms):
        for q in shapely.get_parts(shapely.get_parts(g)):
            if width is not None and q.geom_type == 'LineString':
                w = width[i] if np.ndim(width) else width
                d.line(f(q.coords), fill=255, width=max(1, round(w * k)), joint='curve')
            elif width is None and q.geom_type == 'Polygon':
                if q.interiors:
                    m = Image.new('L', im.size, 0)
                    e = ImageDraw.Draw(m)
                    e.polygon(f(q.exterior.coords), fill=255)
                    for r in q.interiors:
                        e.polygon(f(r.coords), fill=0)
                    im.paste(255, (0, 0), m)
                else:
                    d.polygon(f(q.exterior.coords), fill=255)
    return np.asarray(im, np.float32).reshape(n, ss, n, ss).mean((1, 3)) / 255


def ocean(half):
    w = Layer('water')
    return [shapely.intersection(g, shapely.box(-half, -half, half, half)) for g in w.g[w.cl == 'ocean']]


class Membrane:
    """Smooth surface through weighted evidence: minimises sum w (h-z)^2 + l1 |grad h|^2 + l2 |lap h|^2 on an n x n grid."""

    def __init__(self, n, l1, l2):
        e = np.ones(n)
        d1 = sp.diags([-e[1:], e[1:]], [0, 1], shape=(n - 1, n))
        d2 = sp.diags([e[1:], -2 * e, e[1:]], [-1, 0, 1]).tolil()
        d2[0, :] = 0
        d2[-1, :] = 0
        I = sp.eye(n)
        G = sp.vstack([sp.kron(I, d1), sp.kron(d1, I)]).tocsr()
        L = (sp.kron(I, d2) + sp.kron(d2, I)).tocsr()
        self.n, self.R = n, (l1 * (G.T @ G) + l2 * (L.T @ L)).tocsr()

    def __call__(self, w, z, points=None, start=None):
        M, b = self.R + sp.diags(w.ravel()), (w * z).ravel()
        if points is not None:
            A, pw, pz = points
            M, b = M + A.T @ sp.diags(pw) @ A, b + A.T @ (pw * pz)
        h, info = cg(M, b, x0=None if start is None else start.ravel(), rtol=2e-5, maxiter=2500, M=sp.diags(1 / np.maximum(M.diagonal(), 1e-9)))
        return h.reshape(self.n, self.n)


def stencil(xy, grid):
    n, x0, st = grid
    u, v = (xy[:, 0] - x0) / st, (xy[:, 1] - x0) / st
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    ok = (i >= 0) & (j >= 0) & (i < n - 1) & (j < n - 1)
    i, j, u, v = i[ok], j[ok], (u - i)[ok], (v - j)[ok]
    k = np.arange(ok.sum())
    return sp.csr_matrix((np.concatenate([(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]),
                          (np.tile(k, 4), np.concatenate([j * n + i, j * n + i + 1, (j + 1) * n + i, (j + 1) * n + i + 1]))), shape=(len(k), n * n)), ok


# ------------------------------------------------------------------ bare ground
def summits():
    """Mapped peaks whose height the surface model does not contradict: [x, y, z]."""
    ld, dem, out = Layer('land'), Dem(13), []
    g = np.linspace(-120, 120, 7)
    for i in np.where(ld.cl == 'peak')[0]:
        e, p = ld.t['elevation'][int(i)].as_py(), ld.g[i]
        if e and p.geom_type == 'Point' and max(abs(p.x), abs(p.y)) < -FAR[1]:
            lack = e - DATUM - dem(*np.meshgrid(p.x + g, p.y + g)).max()
            if -14 < lack < 36:
                out.append((p.x, p.y, e - DATUM))
    return out


def lift_peaks(z, X, Y):
    """The 30 m surface model and the smoothing flatten sharp summits by 10 to 30 m; this restores the mapped height."""
    lift_peaks.tops = tops = getattr(lift_peaks, 'tops', None) or summits()
    z, cell = z.copy(), X[0, 1] - X[0, 0]
    for x, y, top in tops:
        if max(abs(x), abs(y)) > X.max():
            continue
        d = np.hypot(X - x, Y - y)
        for reach, width in ((150, 105.), (max(20, .75 * cell), 60.)):         # first the massif, then the summit itself
            z += max(0, top - z[d < reach].max()) * np.exp(-(d / width) ** 2)
    return z


def ground_far(ctrl, tram, use_survey=True):
    n, x0, st = FAR
    X, Y = axes(FAR)
    dem, ld, lc = Dem(13), Layer('land'), Layer('land_cover')
    fine = axes(((n - 1) * 3 + 1, x0, st / 3))
    F = dem(*fine)
    sea = cover(ocean(13300), FAR, 8)
    detailed = np.array([(v or {}).get('max_zoom') == 15 for v in lc.t['cartography'].to_pylist()])
    urb = cover(lc.g[detailed & (lc.st == 'urban')], FAR, 6)
    wood = cover(ld.pick('wood', 'forest'), FAR, 6)
    open_ = np.minimum(cover(ld.pick('scrub', 'heath', 'grassland', 'grass', 'bare_rock', 'shrubbery'), FAR, 6), 1 - wood)
    built = cover(Layer('building').g, FAR, 16)
    land = sea < .5
    town = nd.gaussian_filter(np.clip(np.maximum(urb, built * 2.2), 0, 1), .7)
    town = np.where(wood + open_ > .6, np.minimum(town, .25), town)
    urban = (town > .3) & land
    Z = nd.uniform_filter(F, 3)[::3, ::3]
    # lower envelope of the surface model: in a street grid only the lowest pixels see the ground
    jj = np.minimum((np.arange(F.shape[0]) + 1) // 3, n - 1)
    F = np.where(sea[np.ix_(jj, jj)] > .3, 999, F)

    def envelope(r, pct):
        k = int(round(r / (st / 3)))
        yy, xx = np.mgrid[-k:k + 1, -k:k + 1]
        fp = xx * xx + yy * yy <= k * k
        return nd.rank_filter(F, int(pct / 100 * fp.sum()), footprint=fp)[::3, ::3]
    e1, e2, e3 = envelope(110, 8), envelope(200, 5), envelope(320, 3)
    top = e1 + 1
    top = np.where(e2 < 6, np.minimum(top, e2 + 2.5), top)
    top = np.minimum(np.where(e3 < 1, np.minimum(top, e3 + 3.5), top), Z)
    z = lift_peaks(Z - (8 * wood + 3 * open_ + 1.5), X, Y)       # canopy
    w = np.where(land & ~urban, 1 / 3. ** 2, 0.)
    shore = nd.distance_transform_edt(land) * st
    d, i = cKDTree(tram[0]).query(np.column_stack([X.ravel(), Y.ravel()]))
    d, i = d.reshape(n, n), i.reshape(n, n)
    seaward = (d < 900) & (shore < bilinear(shore, FAR, *tram[0].T)[i] - .35 * d)     # everything between the tramway and the harbour is reclaimed
    quay = urban & ((shore <= 130) | seaward)
    w[quay], z[quay] = 1 / 1.5 ** 2, -3.8                          # reclaimed waterfront, about 4.3 mPD
    w[~land], z[~land] = 1 / 2. ** 2, -4.6
    A, ok = stencil(ctrl[0], FAR)
    B, _ = stencil(tram[0], FAR)
    pts = (sp.vstack([A, B]), np.r_[np.full(A.shape[0], (1 / 3. ** 2) * use_survey), np.full(B.shape[0], 1 / 1.5 ** 2)], np.r_[ctrl[1][ok], tram[1]])
    solve = Membrane(n, .0015, .02)
    h = solve(w, z, pts)
    pinned = np.zeros_like(land)
    for _ in range(6):                                             # ground may not rise above the envelope nor sink below the quay
        pinned = urban & ~quay & ((h > top + .5) | pinned)
        low = land & (h < -4.4) & ~pinned
        ww, zz = np.where(pinned, 1 / 5. ** 2, w), np.where(pinned, top, z)
        h = solve(np.where(low, 1 / 2. ** 2, ww), np.where(low, -4., zz), pts, h)
    h = lift_peaks(h, X, Y)
    e = A @ h.ravel() - ctrl[1][ok]
    say('far ground', 'survey used' if use_survey else 'survey held out', 'error pct 5/25/50/75/95', np.percentile(e, [5, 25, 50, 75, 95]).round(1),
        '| raw surface model', np.percentile(A @ Z.ravel() - ctrl[1][ok], [5, 50, 95]).round(1))
    veg = np.clip(.9 * wood + .5 * open_, 0, 1)
    wc = cover(lc.g[detailed & (lc.st == 'forest')], FAR, 4) * .8 + cover(lc.g[detailed & (lc.st == 'shrub')], FAR, 4) * .45
    known = np.clip(wood + open_, 0, 1)
    veg = np.clip(veg + (1 - known) * wc * (1 - town), 0, 1) * land
    return h, sea, veg, town * land


def course_shapes():
    """Rails of the racecourse from the mapped turf track (its hole is the inner rail; the turf is 30.5 m wide)."""
    lu = Layer('land_use')
    i = next(i for i in np.where(lu.cl == 'track')[0] if lu.g[i].geom_type == 'Polygon' and lu.g[i].interiors and lu.g[i].distance(shapely.Point(300, -250)) < 200)
    turf = lu.g[i]
    bounds = shapely.Polygon(turf.exterior)

    def smooth(p, sigma=9.):
        p = shapely.Polygon(p.exterior).buffer(26, quad_segs=24).buffer(-52, quad_segs=24).buffer(26, quad_segs=24)
        r = p.exterior
        k = int(r.length)
        c = shapely.get_coordinates(shapely.line_interpolate_point(r, np.arange(k) * r.length / k))
        return shapely.Polygon(nd.gaussian_filter1d(c, sigma, axis=0, mode='wrap'))
    inner = smooth(shapely.Polygon(turf.interiors[0]))
    outer = smooth(inner.buffer(30.5, quad_segs=24).intersection(bounds.buffer(-.4)), 5.)
    return dict(bounds=bounds, inner=inner, outer=outer, sand_outer=inner.buffer(-.6), sand_inner=inner.buffer(-5.4), hole=shapely.Polygon(turf.interiors[0]))


def ground_mid(grid, prior, ctrl, dem, sigma_prior, l1, l2, border=None):
    """Bare ground from surveyed base levels; the surface model only counts in vegetation away from buildings."""
    n, x0, st = grid
    X, Y = axes(grid)
    ld = Layer('land')
    sea = cover(ocean(3000), grid, 6)
    land = sea < .5
    wood = cover(ld.pick('wood', 'forest', 'scrub', 'grassland', 'heath', 'bare_rock'), grid, 4)
    built = cover(Layer('building').g, grid, 5)
    k = int(35 / st) * 2 + 1
    w, z = np.full((n, n), 1 / sigma_prior ** 2), prior.copy()
    canopy = Canopy(13)(X, Y, 7.)
    natural = (wood > .65) & (nd.maximum_filter(built, k) < .12) & land
    zz = lift_peaks(dem(X, Y) - .6 * canopy - 2, X, Y)
    w[natural], z[natural] = 1 / 4. ** 2 * (st / 14) ** 2, zz[natural]
    quay = land & (nd.distance_transform_edt(land) * st < 90) & (wood < .3)
    w[quay], z[quay] = 1 / 1.5 ** 2, -3.8
    w[~land], z[~land] = 1 / 2. ** 2, -4.6
    flat = cover([course_shapes()['bounds'].buffer(-5)], grid, 5) > .8
    w[flat], z[flat] = 1 / .35 ** 2, COURSE_Z
    if border is not None:
        d = np.minimum.reduce([X - x0, Y - x0, -x0 - X, -x0 - Y])
        w[d < 3 * st], z[d < 3 * st] = 4., border[d < 3 * st]
    # Wong Nai Chung Road around the course follows the tram loop: level with the hospital frontage, a little lower by the stands
    route = shapely.LineString(json.load(open(os.path.join(ROOT, 'src/map.json')))['route'])
    p = shapely.get_coordinates(shapely.line_interpolate_point(route, np.arange(0, route.length, 18)))
    xy, pz = np.vstack([ctrl[0], p]), np.concatenate([ctrl[1], np.interp(p[:, 0], [100, 250], [0, -1.])])
    A, ok = stencil(xy, grid)
    solve, h, pw = Membrane(n, l1, l2), prior, np.full(A.shape[0], 1 / 1.2 ** 2)
    for _ in range(4):                                             # platforms far off everything around them lose weight
        h = solve(w, z, (A, pw, pz[ok]), h)
        pw = 1 / 1.2 ** 2 / (1 + ((A @ h.ravel() - pz[ok]) / np.where(pz[ok] > 150, 1e3, 8.)) ** 2)   # but the radio station on Mount Nicholson is right
    return h, sea


def seam(h, grid, outer, outer_grid, band):
    """Makes the border of a grid lie exactly on the next coarser one and fades the difference out inside the band."""
    X, Y = axes(grid)
    n, x0, st = grid
    d = np.minimum.reduce([X - x0, Y - x0, -x0 - X, -x0 - Y]) / band
    t = np.clip(1 - d, 0, 1)
    t = t * t * (3 - 2 * t)
    return h + (bilinear(outer, outer_grid, X, Y) - h) * t


def drop_sea(h, sea):
    """Open water lies 1.2 m under the sea surface; the first cell off the shore stays at quay level so that a crisp mask can cut it."""
    land = sea < .5
    off = ~land & ~nd.binary_dilation(land, np.ones((3, 3), bool))
    h = np.where(land, np.maximum(h, -4.6), np.where(off, SEA_Z - 1.2, -4.4))
    return h


def stage_ground(check=False):
    ctrl, tram = survey_ground(), tram_ground()
    say('survey ground points', len(ctrl[1]), 'tramway points', len(tram[1]))
    if check:
        ground_far(ctrl, tram, False)
    far, fsea, veg, town = ground_far(ctrl, tram)
    wide = (301, -2100., 14.)
    X, Y = axes(wide)
    ctrl = np.vstack([ctrl[0], tram[0]]), np.r_[ctrl[1], tram[1]]
    mid, msea = ground_mid(wide, bilinear(far, FAR, X, Y), ctrl, Dem(14), 14., .004, .3)
    far, wide_mid = drop_sea(far, fsea), drop_sea(lift_peaks(mid, X, Y), msea)
    q = lambda h, s: np.round(h / s) * s
    far = q(far, .25)
    c = (wide[0] - MID[0]) // 2
    mid = q(seam(wide_mid[c:-c, c:-c], MID, far, FAR, 170.), .125)
    patch = (241, -840., 7.)
    X, Y = axes(patch)
    prior = bilinear(wide_mid, wide, X, Y)
    near, _ = ground_mid(patch, prior, ctrl, Dem(15), 8., .008, .5, prior)
    near = q(seam(near[20:-20, 20:-20], NEAR, mid, MID, 60.), .125)
    # the middle grid repeats the finer ground inside, away from the shared border
    X, Y = axes(MID)
    t = np.clip((700 - np.maximum(abs(X), abs(Y))) / 60, 0, 1)
    mid = q(mid + (bilinear(near, NEAR, X, Y) - mid) * t, .125)
    np.savez_compressed(cached('ground.npz'), far=far, sea=fsea > .5, veg=veg, town=town, mid=mid, near=near)
    for nm, h, g in (('near', near, NEAR), ('mid', mid, MID)):
        s = np.maximum(abs(ctrl[0][:, 0]), abs(ctrl[0][:, 1])) < -g[1] - 80
        e = bilinear(h, g, *ctrl[0][s].T) - ctrl[1][s]
        say(nm, 'n', s.sum(), 'ground minus survey pct', np.percentile(e, [5, 25, 50, 75, 95]).round(2), 'range', h.min(), h.max())
    m = np.array(json.load(open(os.path.join(ROOT, 'src/map.json')))['heights'], float)
    for side, a, b in (('y=-700', near[0], m[0]), ('y=+700', near[-1], m[-1]), ('x=-700', near[:, 0], m[:, 0]), ('x=+700', near[:, -1], m[:, -1])):
        say('map.json minus ground on', side, 'pct 5/50/95', np.percentile(b - a, [5, 50, 95]).round(1), 'rms', np.sqrt(np.mean((b - a) ** 2)).round(1))


def ground_at(q, x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    r = np.maximum(abs(x), abs(y))
    return np.where(r <= 700, bilinear(q['near'], NEAR, x, y), np.where(r <= 1540, bilinear(q['mid'], MID, x, y), bilinear(q['far'], FAR, x, y)))


# ------------------------------------------------------------------ masks
ROAD_W = {'motorway': 11, 'trunk': 10.5, 'primary': 9, 'secondary': 7.2, 'tertiary': 6.8, 'residential': 6.4, 'unclassified': 6.2, 'living_street': 5,
          'service': 4.2, 'unknown': 4, 'pedestrian': 5, 'footway': 2.2, 'steps': 2, 'path': 1.6, 'track': 3, 'cycleway': 2.4, 'bridleway': 2.5}


def stage_mask():
    ld, lu, wa, rd, inf = Layer('land'), Layer('land_use'), Layer('water'), Layer('segment'), Layer('infrastructure')
    X, Y = axes(MASK)
    water_classes = np.isin(wa.st.astype(str), ['water', 'reservoir', 'lake', 'pond', 'river', 'canal', 'human_made']) & (shapely.get_dimensions(wa.g) == 2)
    water = np.maximum(cover(ocean(1800), MASK, 3), cover(wa.g[water_classes], MASK, 3))
    built = cover(Layer('building').g, MASK, 3)
    r = 1 - np.exp(-Canopy(3)(X, Y) / 5.)
    c = course_shapes()
    grass = np.zeros_like(r)

    def paint(geoms, v, **k):
        nonlocal grass
        a = cover(geoms, MASK, 3, **k)
        grass = grass * (1 - a) + v * a
        return a
    surface = np.array([dict(v or []).get('surface', '') for v in lu.t['source_tags'].to_pylist()], object)
    sport = np.array([dict(v or []).get('sport', '') for v in lu.t['source_tags'].to_pylist()], object)
    is_pitch = lu.cl == 'pitch'
    hard = is_pitch & np.array([bool(re.search('tennis|basketball|badminton|volleyball|bowls|roller|skate|squash|handball', s)) for s in sport]) & ~np.array(['grass' in s or 'turf' in s for s in surface])
    paint(lu.pick('park', 'garden', 'recreation_ground', 'dog_park', 'nature_reserve'), .6)
    wood = paint(ld.pick('wood', 'forest'), .55)
    scrub = paint(ld.pick('scrub', 'heath', 'shrubbery'), .75)
    paint(ld.pick('grassland', 'grass', 'fell'), 1.)
    paint(lu.pick('grass', 'golf_course', 'fairway', 'green', 'rough', 'meadow', 'flowerbed'), 1.)
    paint(ld.pick('bare_rock', 'sand', 'beach', 'scree'), .2)
    paint(lu.pick('cemetery', 'grave_yard'), .45)
    paint(lu.pick('playground'), .15)
    paint(lu.g[is_pitch & ~hard], 1.)
    paint(lu.g[hard], .3)
    paint([c['bounds']], .8)
    paint([c['outer'].difference(c['inner'])], 1.)
    paint([c['sand_outer'].difference(c['sand_inner'])], 0.)
    r = np.where((c_in := cover([c['outer']], MASK, 3)) > .5, r * .35, r)      # no trees on the course
    r = np.maximum(r, .3 * scrub + .22 * wood)                                 # low scrub on the ridges, below the canopy model's threshold
    flags = rd.t['road_flags'].to_pylist()
    open_road = np.array([s == 'road' and not any('is_tunnel' in (f['values'] or []) or 'is_indoor' in (f['values'] or []) for f in (v or [])) for s, v in zip(rd.st, flags)])
    for lo, hi, keep in ((3.5, 20, .45), (1.2, 3.5, .8)):
        wd = np.array([ROAD_W.get(k, 0) for k in rd.cl])
        s = open_road & (wd >= lo) & (wd < hi) & shapely.intersects(rd.g, shapely.box(-1620, -1620, 1620, 1620))
        a = np.zeros_like(r)
        for v in np.unique(wd[s]):
            a = np.maximum(a, cover(rd.g[s & (wd == v)], MASK, 3, width=v))
        r, grass = r * (1 - (1 - keep) * a), grass * (1 - a * (1 if lo > 3 else .6))
    r, grass = r * (1 - built), grass * (1 - built)
    a = np.clip(water, 0, 1)
    R, G = (1 - a) * r, (1 - a) * (1 - r) * grass
    sea = cover(ocean(7200), SEAMASK, 6)
    pier = inf.g[np.isin(inf.cl.astype(str), ['pier', 'quay']) & (shapely.get_dimensions(inf.g) == 2)]
    sea = np.clip(sea - cover(pier, SEAMASK, 6), 0, 1)
    wide = wide_mask(sea, water_classes, R, G, a)
    np.savez_compressed(cached('mask.npz'), R=R, G=G, A=a, sea=sea, wide=wide)
    say('mask means R G B A', [round(float(v.mean()), 3) for v in (R, G, 1 - a - R - G, a)], 'sea share', round(float(sea.mean()), 3), 'wide', wide.mean((1, 2)).round(3))


def wide_mask(sea, water_classes, R, G, A):
    """The same three covers for the hills and districts around: 20 m cells on the sea mask's grid."""
    ld, lu, lc, wa = Layer('land'), Layer('land_use'), Layer('land_cover'), Layer('water')
    X, Y = axes(SEAMASK)
    c = Canopy(1, 'canopy_wide.npz')
    o = (np.arange(4) - 1.5) * 5
    r = np.mean([1 - np.exp(-c(X + u, Y + v) / 5.) for u in o for v in o], 0)
    built = cover(Layer('building').g, SEAMASK, 8)
    natural = cover(ld.pick('wood', 'forest', 'scrub', 'heath', 'shrubbery', 'grassland', 'grass', 'fell'), SEAMASK, 4)
    detailed = np.array([(v or {}).get('max_zoom') == 15 for v in lc.t['cartography'].to_pylist()])
    green = cover(lc.g[detailed & np.isin(lc.st.astype(str), ['forest', 'shrub', 'grass'])], SEAMASK, 3)
    lawn = cover(lu.pick('park', 'garden', 'golf_course', 'recreation_ground', 'pitch', 'cemetery', 'nature_reserve'), SEAMASK, 4)
    urban = cover(lu.pick('residential', 'commercial', 'industrial', 'retail'), SEAMASK, 3)
    g = np.maximum.reduce([.95 * natural, .8 * lawn, .75 * green * (1 - urban)])
    lake = cover(wa.g[water_classes], SEAMASK, 6)
    r = np.maximum(r, .18 * natural)
    a = np.clip(np.maximum(sea, lake), 0, 1)
    out = np.stack([(1 - a) * r * (1 - built), (1 - a) * (1 - r) * g * (1 - built), a])
    # inside the detailed mask use its average, faded over the outer 200 m
    k, n = int(SEAMASK[2] / MASK[2]), int(MASK[0] * MASK[2] / SEAMASK[2])
    i = int(round((MASK[1] - MASK[2] / 2 - SEAMASK[1] + SEAMASK[2] / 2) / SEAMASK[2]))
    fine = np.stack([v.reshape(n, k, n, k).mean((1, 3)) for v in (R, G, A)])
    d = np.minimum(np.arange(n), np.arange(n)[::-1])
    t = np.clip(np.minimum(*np.meshgrid(d, d)) / 10, 0, 1)
    out[:, i:i + n, i:i + n] = out[:, i:i + n, i:i + n] * (1 - t) + fine * t
    return out


# ------------------------------------------------------------------ buildings
RESID = {'apartments', 'residential', 'dormitory', 'house', 'detached', 'terrace', 'semidetached_house', 'bungalow'}
OFFICE = {'commercial', 'office', 'retail', 'hotel', 'parking', 'kiosk', 'supermarket'}
CIVIC = {'school', 'college', 'university', 'kindergarten', 'hospital', 'church', 'temple', 'mosque', 'synagogue', 'chapel', 'religious', 'civic', 'government', 'public',
         'library', 'fire_station', 'post_office', 'museum', 'train_station', 'transportation'}
WORKS = {'industrial', 'warehouse', 'storage_tank', 'service', 'hangar', 'factory'}
SPORT = {'stadium', 'grandstand', 'sports_centre', 'sports_hall', 'pavilion'}
MINOR = {'roof', 'shelter', 'garage', 'garages', 'carport', 'toilets', 'shed', 'hut', 'guardhouse', 'bunker', 'greenhouse', 'boathouse'}
NAMES = [(4, r'工業|工廠|Industrial|Factory|Godown|Substation|變壓站|變電站|Pumping|抽水站'),
         (3, r'學校|書院|中學|小學|學院|大學|幼稚園|醫院|教堂|廟|寺|警署|消防局|政府|法院|市政|圖書館|School|College|University|Hospital|Church|Temple|Mosque|Police|Fire Station|Government|Municipal|Library|Court of|Consulate'),
         (2, r'商業|寫字樓|銀行|酒店|賓館|商場|廣場|中心|Commercial|Office|Bank|Hotel|Plaza|Centre|Center|Mall|Exchange'),
         (0, r'大廈|閣|苑|花園|臺|台|軒|樓|邨|座|Mansion|Court|Garden|Terrace|Heights|House|Building|Villa|Block|Tower|Lodge')]


def kind_of(cl, st, name, zone, H):
    k = None
    if cl in RESID or (cl is None and st == 'residential'):
        k = 0
    elif cl in OFFICE or (cl is None and st == 'commercial'):
        k = 2
    elif cl in CIVIC or st in ('education', 'medical', 'religious', 'civic'):
        k = 3
    elif cl in WORKS:
        k = 4
    elif cl in SPORT:
        k = 5
    elif cl in MINOR:
        k = 6
    if k is None and name:
        k = next((v for v, p in NAMES if re.search(p, name, re.I)), None)
    if k is None:
        k = {'residential': 0, 'commercial': 2, 'retail': 2, 'industrial': 4, 'school': 3, 'university': 3, 'college': 3, 'hospital': 3, 'kindergarten': 3, 'religious': 3,
             'institutional': 3, 'stadium': 5, 'recreation_ground': 5, 'pitch': 5}.get(zone)
    if k is None:
        k = 0 if H >= 14 else 6
    if k == 0 and H < 38:
        k = 1
    return k


def turn_ccw(c):
    a = np.sum(c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1])
    return c if a > 0 else c[::-1]


def thin_out(c, limit, careful):
    """Drops the corners that enclose the least area (Visvalingam). `careful` tests every step for self-crossings."""
    while len(c) > 3:
        a, b = np.concatenate([c[-1:], c[:-1]]), np.concatenate([c[1:], c[:1]])
        s = abs((c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]) - (c[:, 1] - a[:, 1]) * (b[:, 0] - a[:, 0])) / 2
        i = int(np.argmin(s))
        if len(c) <= limit and s[i] > .6:
            break
        if careful:
            i = next((j for j in np.argsort(s) if shapely.Polygon(np.delete(c, j, 0)).is_valid), i)
        c = np.concatenate([c[:i], c[i + 1:]])
    return c


def simple_ring(p, limit=MAX_RING, tol=.35):
    """At most `limit` corners, with the footprint area restored."""
    p = shapely.Polygon(p.exterior)
    q = p.simplify(tol)
    full = np.array((q if q.is_valid and q.area > .5 * p.area else p).exterior.coords)[:-1]
    full = full[np.r_[True, np.hypot(*(full[1:] - full[:-1]).T) > .05]]
    c = thin_out(full, limit, False)
    if not shapely.Polygon(c).is_valid:
        c = thin_out(full, limit, True)
    best = shapely.Polygon(c)
    box = shapely.minimum_rotated_rectangle(p)
    if box.geom_type == 'Polygon' and box.area > 0:
        k = math.sqrt(p.area / box.area)
        o = np.array(p.centroid.coords)[0]
        r = o + (np.array(box.exterior.coords)[:-1] - o) * k
        iou = lambda q: q.intersection(p).area / max(q.union(p).area, 1e-6) if q.is_valid else 0
        if iou(best) < .8 and iou(shapely.Polygon(r)) > iou(best):
            c = r
    k = math.sqrt(p.area / max(shapely.Polygon(c).area, 1e-6))
    if .9 < k < 1.12:
        o = c.mean(0)
        c = o + (c - o) * k
    return turn_ccw(c)


def pieces(g):
    """Polygons without large courtyards: those are cut open through the middle of the hole."""
    for p in shapely.get_parts(g):
        if p.geom_type in ('MultiPolygon', 'GeometryCollection'):
            yield from pieces(p)
        elif p.geom_type == 'Polygon' and p.area > 6:
            big = [shapely.Polygon(r) for r in p.interiors if shapely.Polygon(r).area > max(60, .12 * p.area)]
            if not big:
                yield p
                continue
            c, (x0, y0, x1, y1) = big[0].centroid, p.bounds
            e = np.array(shapely.minimum_rotated_rectangle(p).exterior.coords)
            u = (e[1] - e[0]) / max(np.hypot(*(e[1] - e[0])), 1e-6)
            s = 2 * (x1 - x0 + y1 - y0)
            v = np.array([-u[1], u[0]]) * s
            o = np.array([c.x, c.y])
            half = shapely.Polygon([o - u * s, o + u * s, o + u * s + v, o - u * s + v])
            yield from pieces(shapely.MultiPolygon([q for h in (p.intersection(half), p.difference(half)) for q in shapely.get_parts(h) if q.geom_type == 'Polygon']))


def storey_height(kind, floors):
    """Roof height above the ground for a storey count. Fitted to the 1150 surveyed buildings (median 3.1 to 3.5 m per storey)."""
    per, extra = {0: (3.02, 5), 1: (3.2, 2), 2: (3.75, 6), 3: (3.7, 2), 4: (4.1, 3), 5: (4.5, 2)}.get(kind, (3.3, 2))
    return per * floors + (extra if floors > 3 else extra * .5)


# Heights that no source holds, or that are wrong there, judged from storeys and use (marked as estimated in the data):
# (x, y, radius, height above ground, kind, note)
FIXES = [(497, -452, 40, 27, 5, 'Hong Kong Football Club'), (447, -309, 20, 11, 5, 'HKFC pitch stand'), (503, -366, 20, 11, 5, 'HKFC pitch stand'),
         (257, -140, 25, 9, 5, 'trackside screen block'), (320, -244, 15, 5, 6, 'infield changing rooms'), (334, -297, 15, 6, 6, 'stormwater pump house'),
         (303, -263, 9, 6, 6, 'fan room'), (200, -63, 12, 8, 6, 'public entrance roof'), (426, -399, 14, 8, 6, 'club building'), (471, -224, 14, 5, 6, 'club building'),
         (406, -204, 9, 5, 6, 'changing rooms'), (415, -175, 9, 5, 6, 'changing rooms'), (740, -210, 25, 30, 5, 'Queen Elizabeth Stadium'),
         (-274, -133, 9, 13, 1, 'F11 Foto Museum, a three-storey tong lau'), (-184, -259, 9, 7, 3, 'Tam Kung and Tin Hau Temple'), (-167, -157, 9, 7, 6, 'refuse collection point'), (365, 3, 12, 9, 3, 'cemetery office'),
         (-245, -161, 12, 38, 3, 'Wong Nai Chung Municipal Services Building'), (1798, -489, 60, 46, 2, 'Convention and Exhibition Centre, new wing')]


def stage_buildings():
    q = dict(np.load(cached('ground.npz')))
    sky, blocks = read_survey()
    b, part, lu = Layer('building'), Layer('building_part'), Layer('land_use')
    G = b.g
    c = shapely.centroid(G)
    cx = np.column_stack([shapely.get_x(c), shapely.get_y(c)])
    r, area = np.hypot(*cx.T), shapely.area(G)
    b.floors[(b.floors > 90) & ~(b.height > 250)] = np.nan          # typing errors
    zones = np.isin(lu.cl.astype(str), ['residential', 'commercial', 'retail', 'industrial', 'school', 'university', 'college', 'hospital', 'kindergarten', 'religious', 'institutional', 'stadium', 'recreation_ground', 'pitch'])
    zg, zc = lu.g[zones], lu.cl[zones]
    za, zone = shapely.area(zg), np.full(b.n, None, object)
    pi, zi = shapely.STRtree(zg).query(shapely.points(cx), predicate='within')
    for i, z in sorted(zip(pi, zi), key=lambda t: -za[t[1]]):       # the smallest zone wins
        zone[i] = zc[z]
    n0 = len(sky)
    rows = []                                                     # base, top, floors, kind, src, stacked, height estimated, ring, source row

    # --- surveyed buildings: levels as surveyed
    SP = np.array([valid_ring(s[1]) for s in sky], object)
    sb, st, sf = (np.array([s[i] for s in sky], float) for i in (2, 3, 4))
    tree = shapely.STRtree(G)
    link = collections.defaultdict(list)
    for s, i in zip(*tree.query(SP, predicate='intersects')):
        link[s].append((SP[s].intersection(G[i]).area, i))
    st_tree = shapely.STRtree(SP)
    holds, stands = np.zeros(len(SP), bool), np.zeros(len(SP), bool)
    for u, v in zip(*st_tree.query(SP, predicate='intersects')):    # u stands on v
        if u != v and abs(sb[u] - st[v]) < 2.6 and SP[u].intersection(SP[v]).area > .25 * SP[u].area:
            stands[u], holds[v] = True, True
    course = course_shapes()['bounds'].union(shapely.box(180, -130, 560, -30))
    for s, poly in enumerate(SP):
        H = st[s] - sb[s]
        ov = sorted(link[s], reverse=True)
        i = ov[0][1] if ov and ov[0][0] > .2 * poly.area else None
        k = kind_of(b.cl[i], b.st[i], b.name[i], zone[i], st[s] - ground_at(q, *cx[i])) if i is not None else (0 if sf[s] > 11 else 1)
        if holds[s] and H < 32:
            k = 6
        if poly.centroid.within(course):
            k = 5
        p = max(pieces(poly), key=lambda p: p.area)
        rows.append([sb[s], st[s], sf[s], k, 0, stands[s], False, simple_ring(p), None])
    say('surveyed', len(rows), 'on podia', stands.sum(), 'podia', holds.sum())
    # towers whose surveyed base is the roof of a podium that is missing from the extract: Overture has the outline
    c_ = shapely.centroid(SP)
    hung = ~survey_ground(True)[:len(SP)] & ~stands & (sb - ground_at(q, shapely.get_x(c_), shapely.get_y(c_)) > 3)
    under, podium = collections.defaultdict(float), collections.defaultdict(list)
    for s in range(len(SP)):
        for a, i in link[s]:
            under[i] += 0 if hung[s] or stands[s] else a
    for s in np.where(hung)[0]:
        hold = [i for a, i in link[s] if a > .6 * SP[s].area and area[i] > 1.15 * SP[s].area and under[i] < .15 * area[i] and b.cl[i] != 'train_station' and not b.under[i] and b.level[i] >= 0]
        if hold:
            podium[min(hold, key=lambda i: area[i])].append(s)
    for i, on in podium.items():
        top = min(sb[on])
        for p in pieces(G[i]):
            ring = simple_ring(p)
            low = float(ground_at(q, *ring.T).min())
            rows.append([low, top, max(1, round((top - low) / 4.5)), 6, 1, False, False, ring, i])
        for s in on:
            rows[s][5] = sb[s] - top < .6
    say('towers on unsurveyed podia', hung.sum(), 'podia added', len(podium))

    # --- footprints of Overture that are not surveyed or drawn elsewhere
    BP = np.array([valid_ring(v[1]) for v in blocks if len(v[1]) > 2], object)
    ev = np.concatenate([SP, BP])
    cov, tall, inside = np.zeros(b.n), np.zeros(b.n), np.zeros(b.n, int)
    etop = np.concatenate([st, np.array([(v[3] or 0) - DATUM for v in blocks if len(v[1]) > 2])])
    for e, i in zip(*tree.query(ev, predicate='intersects')):
        a = ev[e].intersection(G[i]).area
        cov[i] += a / max(area[i], 1e-6)
        if a > .15 * area[i]:
            tall[i] = max(tall[i], etop[e])
        if a > .6 * ev[e].area and area[i] > 1.6 * ev[e].area:
            inside[i] += 1                                          # this outline holds a surveyed tower: it is a podium
    campus = shapely.union_all(lu.g[np.array(['養和醫院' in v for v in lu.name])]).buffer(1)
    skip = (cov > .25) | np.isin(np.arange(b.n), list(podium)) | b.under | (b.level < 0) | (area < 12) | shapely.within(c, campus) | np.isin(b.cl.astype(str), ['train_station', 'shed']) | ((b.cl == 'shelter') & (area < 60))
    skip |= shapely.intersects(G, shapely.union_all(BP).buffer(-.6)) & (cov > .08) & (r < 260)
    # evidence for storeys: height tag, storey tag
    kind0 = np.array([kind_of(b.cl[i], b.st[i], b.name[i], zone[i], 60 if b.floors[i] > 11 else 20) for i in range(b.n)])
    H = np.where(np.isfinite(b.height), b.height, np.nan)
    H = np.where(np.isfinite(H), H, [storey_height(k, f) if f == f else np.nan for k, f in zip(kind0, b.floors)])
    known = np.isfinite(H)
    # --- missing heights: a random forest trained on the footprints inside the surveyed ring
    g0 = ground_at(q, *cx.T)
    zone_ok = (r > 330) & (r < 1200)
    truth = np.where(zone_ok & (cov > .3), tall - g0, np.nan)
    truth = np.where(zone_ok & (cov < .05) & ~known, 6., truth)      # the survey extract leaves out buildings under 9 m
    ref = np.where(np.isfinite(truth) & (truth > 7), truth, H)
    ids = np.where(np.isfinite(ref))[0]
    d, j = cKDTree(cx[ids]).query(cx, k=9)
    w = np.where(ids[j] == np.arange(b.n)[:, None], 0, 1 / (d + 12) ** 2)
    rect = shapely.get_coordinates(shapely.minimum_rotated_rectangle(shapely.convex_hull(G)))
    cnt = shapely.get_num_coordinates(shapely.minimum_rotated_rectangle(shapely.convex_hull(G)))
    at = np.r_[0, np.cumsum(cnt)[:-1]]
    s1, s2 = np.hypot(*(rect[at + 1] - rect[at]).T), np.hypot(*(rect[np.minimum(at + 2, len(rect) - 1)] - rect[at + 1]).T)
    dem = Dem(13)
    F = np.column_stack([np.log(area + 1), np.minimum(s1, s2), np.maximum(s1, s2), area / np.maximum(s1 * s2, 1), (w * ref[ids[j]]).sum(1) / w.sum(1),
                         np.where(w > 0, ref[ids[j]], 0).max(1), np.minimum(np.where(w > 0, d, 1e3).min(1), 300),
                         [len(v) for v in cKDTree(cx).query_ball_point(cx, 60)], dem(cx[:, 0], cx[:, 1]) - g0,
                         np.mean([dem(cx[:, 0] + u, cx[:, 1] + v) for u in (-45, 45) for v in (-45, 45)], 0) - g0, kind0, b.osm, g0])
    from sklearn.ensemble import RandomForestRegressor
    from sklearn.model_selection import GroupKFold, cross_val_predict
    tr = np.isfinite(truth) & (truth > 0)
    forest = RandomForestRegressor(200, min_samples_leaf=4, max_features=.5, n_jobs=2, random_state=7)
    blocks_id = (np.floor(cx[tr, 0] / 150) * 1000 + np.floor(cx[tr, 1] / 150)).astype(int)
    cv = cross_val_predict(forest, F[tr], truth[tr], groups=blocks_id, cv=GroupKFold(5))
    say('height estimate trained on', tr.sum(), 'cross-validated median error', np.median(abs(cv - truth[tr])).round(1), 'mean error', abs(cv - truth[tr]).mean().round(1), 'correlation', np.corrcoef(cv, truth[tr])[0, 1].round(2))
    forest.fit(F[tr], truth[tr])
    todo = np.where(~known & ~skip & (r < 9200))[0]
    votes = np.stack([t.predict(F[todo]) for t in forest.estimators_])
    rng = np.random.default_rng(7)
    few = votes[rng.integers(0, 200, (6, len(todo))), np.arange(len(todo))].mean(0)
    guess = np.where(r[todo] < 420, votes.mean(0), few)             # farther out keep the natural spread of heights
    small = {'house': 12, 'roof': 5, 'shelter': 4, 'toilets': 5, 'garage': 5, 'carport': 4, 'service': 9, 'kiosk': 4, 'temple': 9, 'church': 18, 'storage_tank': 12, 'parking': 18,
             'pavilion': 6, 'school': 28, 'kindergarten': 16, 'stadium': 24, 'grandstand': 14, 'sports_centre': 26, 'fire_station': 22, 'terrace': 12, 'detached': 12}
    lim = np.array([small.get(v, 300) for v in b.cl[todo]], float)
    lim = np.minimum(lim, np.where(area[todo] < 28, 5, np.where(area[todo] < 60, 26, np.where(area[todo] > 4500, 18, 300))))
    H[todo] = np.clip(np.minimum(guess, lim), 3.2, 160)
    H[(inside > 0) & ~known] = np.minimum(H, 14)[(inside > 0) & ~known]
    for x, y, rad, h, k, _ in FIXES:
        hit = np.where(~skip & (np.hypot(cx[:, 0] - x, cx[:, 1] - y) < rad) & (area > 80))[0]
        if len(hit):
            i = hit[np.argmin(np.hypot(cx[hit, 0] - x, cx[hit, 1] - y))]
            H[i], kind0[i], known[i] = h, k, False

    # --- building parts replace the outline where they describe most of it
    pid = part.t['building_id'].to_pylist()
    own = {v: i for i, v in enumerate(b.t['id'].to_pylist())}
    groups = collections.defaultdict(list)
    for j, v in enumerate(pid):
        i = own.get(v)
        if i is not None and not skip[i]:
            groups[i].append(j)
    solids = []                                                   # polygon, low, high (above ground), kind, known, parent
    limit = np.interp(r, [3200, 3201, 4200, 4201, 5400, 5401, 9000, 9001], [0, 24, 24, 45, 45, 60, 60, 1e9])
    replaced = 0
    for i in np.where(~skip & (r < 9000))[0]:
        if H[i] < limit[i] and i not in groups:
            continue
        ps, ph = groups.get(i, []), []
        for j in ps:
            f = part.floors[j]
            h = part.height[j] if part.height[j] == part.height[j] else (storey_height(kind0[i], f) if f == f else np.nan)
            if h == h:
                rh = part.roof_height[j]
                lo = part.min_height[j] if part.min_height[j] == part.min_height[j] else (part.min_floor[j] * 3.6 if part.min_floor[j] == part.min_floor[j] else 0)
                if rh == rh and rh > 6 and part.g[j].area > 60:       # sloping roofs become flat at mid height
                    h -= rh * .5
                ph.append((part.g[j], lo, h))
        done = shapely.union_all([p for p, _, _ in ph]).area > .45 * area[i] if ph else False
        if done:
            replaced += 1
        for p, lo, h in (ph if done else [(G[i], b.min_height[i] if b.min_height[i] == b.min_height[i] else (3.8 if b.cl[i] == 'roof' else 0), H[i])] + [v for v in ph if v[2] > H[i]]):
            if h >= limit[i] and h > lo + .5:                     # thin masts would vanish when quantised; thin columns may
                slim = p.area < 9 and h > max([40] + [v[2] + 2 for v in ph if v[0].area >= 9])
                if p.area < 9 and not slim and h > 40:
                    continue
                solids += [[s, lo, h, kind0[i], known[i] or done, i] for s in ([p.centroid.buffer(1.6, quad_segs=1)] if slim else pieces(p))]
    say('overture solids', len(solids), 'outlines replaced by parts', replaced, 'heights known', sum(s[4] for s in solids))
    P = np.array([s[0] for s in solids], object)
    A = shapely.area(P)
    gone, base_on = np.zeros(len(P), bool), np.zeros(len(P))
    pairs = [(u, v) for u, v in zip(*shapely.STRtree(P).query(P, predicate='intersects')) if u != v]
    for u, v in pairs:                                            # the same outline twice: keep the higher one, unless it stands on the other
        if u < v and .95 < A[u] / A[v] < 1.05 and P[u].intersection(P[v]).area > .9 * A[u]:
            low, high = (u, v) if solids[u][2] < solids[v][2] else (v, u)
            gone[low] |= solids[low][1] >= solids[high][1] - .5
    for u, v in pairs:                                            # u inside the larger v
        if A[v] < 1.05 * A[u] or gone[v]:
            continue
        share = P[u].intersection(P[v]).area / A[u]
        if share < .8:
            continue
        su, sv = solids[u], solids[v]
        if not sv[4] and su[4] and sv[2] > .4 * su[2]:
            sv[2] = max(5, min(.35 * su[2], 16))                   # unknown outline around a known tower: podium
        if su[2] <= sv[2] + .3 and su[1] >= sv[1] - .1 and share > .93:
            gone[u] = True
        elif su[2] > sv[2] and su[1] < sv[2]:
            base_on[u] = max(base_on[u], sv[2])
            if sv[2] < 32:
                sv[3] = 6
    # upper parts whose lower storeys no part describes, or whose podium was too low to be kept out there, reach down to the ground
    carried, carriers, reach_down, bridges = collections.defaultdict(float), collections.defaultdict(list), 0, 0
    for u, v in pairs:
        lo = max(base_on[u], solids[u][1])
        if lo > 0 and not gone[v] and max(base_on[v], solids[v][1]) < lo - .4 and solids[v][2] > lo - 1.2:
            carried[u] += P[u].intersection(P[v]).area
            carriers[u].append(v)
    for s in np.where(~gone & (np.maximum(base_on, [v[1] for v in solids]) > 0))[0]:
        _, lo, hi, _, _, i = solids[s]
        if carried[s] > .25 * A[s] or b.cl[i] == 'roof':
            continue
        if hi - lo < .3 * hi and hi < 60 and A[s] < 1500:           # links between buildings
            gone[s], bridges = True, bridges + 1
        else:
            solids[s][1], base_on[s], reach_down = 0, 0, reach_down + 1
    say('parts extended to the ground', reach_down, 'links between buildings left out', bridges)
    stat = collections.Counter()
    level = {}                                                    # one ground level for all parts of a building
    for i in {v[5] for v in solids}:
        level[i] = float(np.median(ground_at(q, *shapely.get_coordinates(G[i]).T)))
    for s, (p, lo, hi, k, ok, i) in enumerate(solids):
        if gone[s]:
            continue
        ring = simple_ring(p, tol=.35 if r[i] < 3200 else .9)
        top, stacked = level[i] + hi, base_on[s] > 0 or lo > 0
        base = level[i] + max(base_on[s], lo) if stacked else float(ground_at(q, *ring.T).min())
        if stacked and carriers[s]:                               # on a slope the podium's own level may be lower
            base = min(base, max(level[solids[v][5]] + solids[v][2] for v in carriers[s]))
        if top - base < 1.2:
            continue
        fl = b.floors[i] if b.floors[i] == b.floors[i] and not base_on[s] and hi >= .9 * H[i] else max(1, round((top - base) / (3.15 if k < 2 else 3.8)))
        k = 1 if k == 0 and hi < 38 else 0 if k == 1 and hi >= 38 else k
        rows.append([base, top, fl, k, 1, stacked, not ok, ring, i])
        stat['known' if ok else 'estimated'] += 1
        stat['r<3.2km' if r[i] < 3200 else 'r>3.2km'] += 1
    # overlapping flat roofs at the same level would flicker: the smaller one goes down by half a metre
    P = np.array([valid_ring(a[7]) for a in rows], object)
    A = shapely.area(P)
    for u, v in zip(*shapely.STRtree(P).query(P, predicate='intersects')):
        if rows[u][4] == 1 and (A[u], u) < (A[v], v) and abs(rows[u][1] - rows[v][1]) < .45 and P[u].intersection(P[v]).area > 1:
            rows[u][1] = min(rows[u][1], rows[v][1]) - .5
            stat['roofs lowered'] += 1
    say('overture buildings', len(rows) - n0, dict(stat))
    np.save(cached('buildings.npy'), np.array([(float(a[0]), float(a[1]), int(a[2]), int(a[3]), int(a[4]), bool(a[5]), bool(a[6]), np.asarray(a[7], np.float64)) for a in rows], object), allow_pickle=True)
    # tops of named towers for the landmark list
    tops = {}
    for a in rows:
        if a[8] is not None:
            tops[a[8]] = max(tops.get(a[8], -99), a[1])
    json.dump(landmarks(q, b, cx, tops, sky, SP, blocks), open(cached('landmarks.json'), 'w'), ensure_ascii=False)


# name, name pattern in Overture or survey id(s), published height above ground (m, spires and masts included)
LANDMARKS = [('Times Square', 254219, 194), ('Times Square Tower Two', 265496, 169), ('Hysan Place', 319766, None), ('Lee Garden One', 254218, None),
             ('Central Plaza', '中環廣場 Central Plaza', 374), ('Hopewell Centre', '合和中心 Hopewell Centre', 216), ('Hopewell Centre II', '合和中心二期', None),
             ('Sun Hung Kai Centre', '新鴻基中心', None), ('China Resources Building', '華潤大廈 China Resources', None), ('Convention Plaza Office Tower', '會展廣場辦公大樓', None),
             ('Convention and Exhibition Centre', '新翼 New Wing', None), ('Three Pacific Place', '太古廣場三座', None), ('Two Pacific Place', '太古廣場二座', None), ('Lippo Centre', '力寶中心第二座', None),
             ('Bank of China Tower', '中銀大廈 Bank of China Tower', 367), ('Cheung Kong Center', (2478, 679), 283), ('HSBC Main Building', '滙豐總行大廈', 179), ('Jardine House', '怡和大廈 Jardine House', 178),
             ('One IFC', '國際金融中心一期', 210), ('Two IFC', '國際金融中心二期', 415), ('The Center', '中環中心 The Center', 346), ('The Henderson', '恒基宏峰', None), ('Champion Tower', '冠君大廈', None),
             ('International Commerce Centre', '環球貿易廣場 International Commerce Centre', 484), ('The Cullinan', '天璽I ', None), ('The Masterpiece', '名鑄', None), ('K11 Atelier', 'K11 Atelier', None),
             ('Langham Place', '朗豪坊辦公大樓', None), ('One Island East', '港島東中心', None), ('One Taikoo Place', '太古坊一座', None)]


def landmarks(q, b, cx, tops, sky, SP, blocks):
    out = []
    for name, key, h in LANDMARKS:
        if isinstance(key, int):
            s = next(i for i, v in enumerate(sky) if v[0] == key)
            c, top = SP[s].centroid, sky[s][3]
            x, y = c.x, c.y
        else:                                                     # by name, or by position where the source has no name
            hit = [i for i in tops if (np.hypot(*(cx[i] - key)) < 15 if isinstance(key, tuple) else re.search(key, b.name[i]))]
            if not hit:
                say('landmark not found', name)
                continue
            i = max(hit, key=lambda i: tops[i])
            (x, y), top = cx[i], tops[i]
        g = float(ground_at(q, x, y))
        out.append(dict(name=name, x=round(float(x), 1), y=round(float(y), 1), h=h or round(top - g), ground=round(g, 1), top=round(float(top), 1)))
    for name, key, h in (('Highcliff', '曉廬', 252), ('The Summit', '御峯', 220)):
        v = max((v for v in blocks if v[5] == key), key=lambda v: v[3] or 0)
        c = valid_ring(v[1]).centroid
        out.append(dict(name=name, x=round(c.x, 1), y=round(c.y, 1), h=h, ground=round(v[3] - DATUM - h, 1), top=round(v[3] - DATUM, 1)))
    q_ = Layer('land_use')
    s = next(i for i in np.where(q_.cl == 'stadium')[0] if 'Hong Kong Stadium' in q_.name[i])
    c = q_.g[s].centroid
    out.append(dict(name='Hong Kong Stadium', x=round(c.x, 1), y=round(c.y, 1), h=50, ground=round(float(ground_at(q, c.x, c.y)), 1), top=round(float(ground_at(q, c.x, c.y)) + 50, 1)))
    return out


# ------------------------------------------------------------------ roads, tram, racecourse, trees
ROAD_CLASS = {'motorway': 0, 'trunk': 0, 'primary': 1, 'secondary': 1, 'tertiary': 2, 'residential': 2, 'unclassified': 2, 'living_street': 2, 'service': 3, 'unknown': 3,
              'track': 3, 'pedestrian': 4, 'footway': 4, 'steps': 4, 'path': 4, 'cycleway': 4, 'bridleway': 4}


def cut(line, spans):
    """Splits a line at normalised positions; yields (piece, middle position)."""
    k = sorted({0., 1., *[v for s in spans for v in s if 0 < v < 1]})
    for a, b in zip(k, k[1:]):
        if (b - a) * line.length > .5:
            yield shapely.ops.substring(line, a, b, normalized=True) if (a, b) != (0., 1.) else line, (a + b) / 2


def thin_3d(p, tol):
    """Douglas-Peucker on points with a height."""
    keep, todo = {0, len(p) - 1}, [(0, len(p) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2:
            continue
        u, v = p[b] - p[a], p[a + 1:b] - p[a]
        t = np.clip(v @ u / max(u @ u, 1e-9), 0, 1)
        d = np.linalg.norm(v - t[:, None] * u, axis=1)
        i = int(np.argmax(d))
        if d[i] > tol:
            keep.add(a + 1 + i)
            todo += [(a, a + 1 + i), (a + 1 + i, b)]
    return p[sorted(keep)]


def decks(roads, q):
    """Deck levels of flyovers and footbridges, which no source gives. The map says only how many levels a road lies above the
    ground. Each level is taken as 6.2 m (footbridges 5.6 m); ramps rise at 5.5 % from where the elevated road meets a road on
    the ground, and the whole network is smoothed so that a deck does not follow the ground below it."""
    from scipy.sparse.csgraph import dijkstra
    key = lambda p: (round(p[0] * 5), round(p[1] * 5))
    street = {key(p) for r in roads if r[3] == 0 and not r[4] for p in r[5]}
    walk = {key(p) for r in roads if r[3] == 0 and r[4] for p in r[5]}
    node, xy, level, foot, runs = {}, [], [], [], []
    for n, (c, _, _, lv, steps, p) in enumerate(roads):
        if lv == 0:
            continue
        ids = []
        for i, a in enumerate(p):
            if i:
                k = int(np.hypot(*(a - p[i - 1])) // 9)
                for t in np.arange(1, k + 1) / (k + 1):
                    ids.append(len(xy))
                    xy.append(p[i - 1] + (a - p[i - 1]) * t)
                    level.append(lv)
                    foot.append(c == 4)
            j = node.get(key(a))
            if j is None:
                j = node[key(a)] = len(xy)
                xy.append(a)
                level.append(lv)
                foot.append(c == 4)
            ids.append(j)
        runs.append((n, [v for i, v in enumerate(ids) if i == 0 or v != ids[i - 1]]))
    xy, level, foot = np.array(xy), np.array(level, float), np.array(foot)
    g = ground_at(q, *xy.T)
    down = np.array([v for k, v in node.items() if k in street and not (foot[v] and k in walk)], int)
    a, b = (np.concatenate([np.array(ids)[s] for _, ids in runs]) for s in (slice(None, -1), slice(1, None)))
    m = len(xy)
    d = dijkstra(sp.csr_matrix((np.hypot(*(xy[a] - xy[b]).T) + .01, (a, b)), shape=(m, m)), directed=False, indices=down, min_only=True)
    rise = np.minimum(level * np.where(foot, 5.6, 6.2), np.where(foot, .09, .055) * np.where(np.isfinite(d), d, 1e4))
    A, B, C = (np.concatenate([np.array(ids)[s] for _, ids in runs if len(ids) > 2]) for s in (slice(None, -2), slice(1, -1), slice(2, None)))
    l1, l2 = np.hypot(*(xy[B] - xy[A]).T) + .5, np.hypot(*(xy[C] - xy[B]).T) + .5
    k = np.arange(len(A))
    bend = sp.csr_matrix((np.concatenate([1 / l1, -1 / l1 - 1 / l2, 1 / l2]), (np.tile(k, 3), np.concatenate([A, B, C]))), shape=(len(A), m))
    w = np.full(m, .02)
    w[down] = 25.
    z = sp.linalg.spsolve((60. * bend.T @ bend + sp.diags(w)).tocsc(), w * (g + rise))
    z = np.maximum(z, g + np.minimum(rise, .4))
    out = {n: thin_3d(np.column_stack([xy[ids], z[ids]]), .3) for n, ids in runs}
    say('decks', len(runs), 'height above ground pct 5/50/95', np.percentile(z - g, [5, 50, 95]).round(1), 'steepest 1 %', np.percentile(abs(z[a] - z[b]) / (np.hypot(*(xy[a] - xy[b]).T) + .5), 99).round(3))
    return out


def stage_lines():
    import shapely.ops
    q = dict(np.load(cached('ground.npz')))
    s = Layer('segment')
    flags, levels, widths, sub = (s.t[k].to_pylist() for k in ('road_flags', 'level_rules', 'width_rules', 'subclass'))
    reach = np.array([{0: 3200, 1: 3200}.get(ROAD_CLASS.get(c), 1620) for c in s.cl])
    zone = {v: shapely.Point(0, 0).buffer(v, quad_segs=32) for v in (1620, 3200)}
    bag, tram = collections.defaultdict(list), collections.defaultdict(list)
    for i in np.where(shapely.intersects(s.g, zone[3200]))[0]:
        if s.g[i].geom_type != 'LineString':
            continue
        if s.st[i] == 'rail' and s.cl[i] == 'tram':
            tram[0].append(s.g[i].intersection(zone[3200]))
            continue
        c = ROAD_CLASS.get(s.cl[i])
        if s.st[i] != 'road' or c is None or sub[i] in ('sidewalk', 'crosswalk', 'parking_aisle'):
            continue
        at = lambda rules, t, key: [v[key] for v in (rules or []) if not v.get('between') or v['between'][0] <= t <= v['between'][1]]
        spans = [v['between'] for rules in (flags[i], levels[i]) for v in (rules or []) if v.get('between')]
        for g, t in cut(s.g[i], spans):
            f = {v for q in at(flags[i], t, 'values') for v in q}
            lv = max(at(levels[i], t, 'value') or [0], key=abs)
            if f & {'is_tunnel', 'is_indoor', 'is_under_construction'} or lv < 0 or lv > 5 or (c == 4 and 'is_covered' in f and lv == 0):
                continue
            if 'is_bridge' in f:
                lv = max(lv, 1)
            w = (at(widths[i], t, 'value') or [6. if sub[i] == 'link' or 'is_link' in f else ROAD_W[s.cl[i]]])[0]
            g = g.intersection(zone[int(reach[i])])
            for p in shapely.get_parts(g):
                if p.geom_type == 'LineString' and p.length > 1:
                    bag[(c, s.name[i], round(w, 1), int(lv), s.cl[i] == 'steps')].append(p)
    roads = []
    for (c, name, w, lv, steps), g in bag.items():
        m = shapely.line_merge(shapely.MultiLineString(g))
        for p in shapely.get_parts(m):
            if p.length > (4 if c < 4 else 9):
                roads.append((c, name, w, lv, steps, np.array(p.coords)))
    roads.sort(key=lambda v: (v[0], v[1], v[3], v[5][0, 0]))
    deck = decks(roads, q)
    roads = [(c, name, w, lv, deck[n] if lv else np.array(shapely.LineString(p).simplify(.35 if c < 4 else .6).coords)) for n, (c, name, w, lv, _, p) in enumerate(roads)]
    lines = [np.array(p.simplify(.25).coords) for p in shapely.get_parts(shapely.line_merge(shapely.MultiLineString([p for g in tram[0] for p in shapely.get_parts(g) if p.geom_type == 'LineString']))) if p.length > 12]
    say('roads', len(roads), collections.Counter(v[0] for v in roads), 'points', sum(len(v[4]) for v in roads), 'tram', len(lines))

    # --- racecourse
    lu, bl = Layer('land_use'), Layer('building')
    c = course_shapes()
    ring = lambda p, tol: turn_ccw(np.array(p.exterior.simplify(tol).coords)[:-1]).round(2).tolist()
    tags = [dict(v or []) for v in lu.t['source_tags'].to_pylist()]
    pitches, info, other = [], [], []
    for i in np.where(shapely.intersects(lu.g, c['bounds']) | np.array(['Parade Ring' in v for v in lu.name]))[0]:
        g, name = lu.g[i], lu.name[i]
        if lu.cl[i] == 'pitch' and 'Parade' not in name and g.centroid.within(c['inner']):
            pitches.append(ring(g, .1))
            info.append(dict(name=name, sport=tags[i].get('sport', ''), surface=tags[i].get('surface', ''), lit=tags[i].get('lit', '') == 'yes'))
        elif 'Parade' in name:
            other.append(dict(name='parade ring', shape='area', pts=ring(g, .1)))
        elif lu.cl[i] == 'recreation_ground':
            other.append(dict(name='recreation ground', shape='area', pts=ring(g, .2)))
        elif lu.cl[i] == 'garden' and 'Crescent' in name:
            other.append(dict(name='Wong Nai Chung Road Crescent Garden', shape='area', pts=ring(g, .2)))
        elif lu.cl[i] == 'track' and tags[i].get('sport') == 'running':
            other.append(dict(name='jogging track', shape='line', pts=np.array(g.coords).round(2).tolist()))
    other.append(dict(name='racecourse boundary', shape='area', pts=ring(c['bounds'], .2)))
    stands, sinfo = [], []
    for i in np.where((bl.cl == 'grandstand') & np.array(['看台' in v for v in bl.name]) & shapely.intersects(bl.g, shapely.box(180, -290, 660, -20)))[0]:
        stands.append(ring(bl.g[i], .25))
        x = bl.g[i].centroid.x
        sinfo.append(dict(name=bl.name[i], floors=int(bl.floors[i]) if bl.floors[i] == bl.floors[i] else 0, base=COURSE_Z, top=41. if x > 560 else 39.5))
    course = dict(z=COURSE_Z, track=[ring(c[k], .12) for k in ('outer', 'inner', 'sand_outer', 'sand_inner')], trackNames=['turf outer rail', 'turf inner rail', 'riding track outer edge', 'riding track inner edge'],
                  pitches=pitches, pitchInfo=info, stands=stands, standInfo=sinfo, other=other)
    say('course: turf inner rail', round(c['inner'].length), 'm, outer', round(c['outer'].length), 'm, width', [round(shapely.Point(p).distance(c['outer'].exterior), 1) for p in np.array(c['inner'].exterior.coords)[::230]],
        'pitches', len(pitches), 'stands', [v['name'] for v in sinfo], [v['name'] for v in other])

    # --- single trees outside the closed woodland, from local maxima of the canopy model
    can = Canopy(1)
    a = nd.gaussian_filter(can.a, .8)
    peak = (a == nd.maximum_filter(a, 7)) & (a > 3.2)
    v, u = np.where(peak)
    mx, my = can.t[2] + (u + .5) * can.t[0], can.t[5] + (v + .5) * can.t[4]
    xy = to_site(np.column_stack([np.degrees(mx / MERC), np.degrees(np.arctan(np.sinh(my / MERC)))]))
    h = nd.maximum_filter(can.raw, 3)[v, u].astype(float)
    r = np.hypot(xy[:, 0], xy[:, 1])
    near_course = shapely.distance(shapely.points(xy), c['bounds']) < 420
    ok = (r < 620) | near_course
    pts = shapely.points(xy)
    ld = Layer('land')
    wood = shapely.union_all(ld.g[np.isin(ld.cl.astype(str), ['wood', 'forest']) & shapely.intersects(ld.g, shapely.box(-1400, -1400, 1400, 1400))]).buffer(-3)
    shapely.prepare(wood)
    ok[ok] = ~shapely.contains(wood, pts[ok])
    hard = shapely.union_all(bl.g[shapely.intersects(bl.g, shapely.box(-1400, -1400, 1400, 1400))]).buffer(.5)
    shapely.prepare(hard)
    ok[ok] = ~shapely.contains(hard, pts[ok])
    turf = c['outer']
    ok[ok] = ~shapely.contains(turf, pts[ok]) | (h[ok] > 5)
    say('single trees', ok.sum(), 'height pct', np.percentile(h[ok], [5, 50, 95]))
    np.savez_compressed(cached('lines.npz'), trees=np.column_stack([xy, h])[ok])
    json.dump(dict(roads=[(a, b_, w, l, p.round(2).tolist()) for a, b_, w, l, p in roads], tram=[p.round(2).tolist() for p in lines], course=course), open(cached('lines.json'), 'w'), ensure_ascii=False)


# ------------------------------------------------------------------ packing
def varints(v):
    """Zigzag LEB128."""
    v = np.asarray(v, np.int64).ravel()
    u = np.where(v < 0, -2 * v - 1, 2 * v).astype(np.uint64)
    k = 1 + (u >= 1 << 7).astype(int) + (u >= 1 << 14) + (u >= 1 << 21)
    out, at = np.zeros(k.sum(), np.uint8), np.r_[0, np.cumsum(k)[:-1]]
    for i in range(4):
        s = k > i
        out[at[s] + i] = (u[s] >> np.uint64(7 * i) & np.uint64(127)).astype(np.uint8) | np.where(k[s] > i + 1, 128, 0).astype(np.uint8)
    return out.tobytes()


def lorenzo(h, q):
    """Height grid as residuals of the plane predictor left + up - upleft."""
    a = np.round(h / q).astype(np.int64)
    p = np.pad(a, ((1, 0), (1, 0)))
    return varints(a - (p[1:, :-1] + p[:-1, 1:] - p[:-1, :-1]))


def updelta(a):
    return np.diff(a.astype(np.int16), axis=0, prepend=np.zeros((1, a.shape[1]), np.int16)).astype(np.uint8).tobytes()


def morton(x, y):
    def spread(v):
        v = v.astype(np.uint64)
        for s, m in ((16, 0x0000FFFF0000FFFF), (8, 0x00FF00FF00FF00FF), (4, 0x0F0F0F0F0F0F0F0F), (2, 0x3333333333333333), (1, 0x5555555555555555)):
            v = (v | v << np.uint64(s)) & np.uint64(m)
        return v
    return spread(np.asarray(x + 20000).astype(np.int64)) | spread(np.asarray(y + 20000).astype(np.int64)) << np.uint64(1)


CREDIT = ('Buildings near the valley: Lands Department, via CSDI Portal, © Government of the Hong Kong SAR and relevant organisations. '
          'Map data © OpenStreetMap contributors, Overture Maps Foundation (ODbL); some footprints Shi et al., doi:10.5281/zenodo.8174931 (CC BY 4.0). '
          'Terrain: Mapzen Terrain Tiles (SRTM courtesy of the U.S. Geological Survey). Land cover: ESA WorldCover 2021 (CC BY 4.0). '
          'Canopy height: Meta, Data for Good, repackaged by Taylor Geospatial Engine Labs (CC BY 4.0).')


def stage_pack(out):
    g, m = dict(np.load(cached('ground.npz'))), dict(np.load(cached('mask.npz')))
    lines, trees = json.load(open(cached('lines.json'))), np.load(cached('lines.npz'))['trees']
    rows = list(np.load(cached('buildings.npy'), allow_pickle=True))
    blob, sizes = bytearray(), {}

    def add(name, data):
        blob.extend(data)
        sizes[name] = len(gzip.compress(bytes(data), 9))
        return [len(blob) - len(data), len(data)]
    grid = lambda s: dict(nx=s[0], ny=s[0], x0=s[1], y0=s[1], step=s[2])
    head = dict(version=1, credit=CREDIT, seaZ=SEA_Z)
    for name, spec, q in (('far', FAR, .25), ('mid', MID, .125), ('near', NEAR, .125)):
        head[name] = dict(grid(spec), q=q, h=add(name, lorenzo(g[name], q)))
    head['far']['sea'] = add('far.sea', updelta(g['sea'].astype(np.uint8)))
    lv = lambda a, k: np.round(np.clip(a, 0, 1) * k).astype(np.uint8)
    head['far']['veg'], head['far']['urban'] = add('far.veg', updelta(lv(g['veg'], 15))), add('far.urban', updelta(lv(g['town'], 15)))
    head['seaMask'] = dict(w=SEAMASK[0], h=SEAMASK[0], x0=SEAMASK[1], y0=SEAMASK[1], step=SEAMASK[2], data=add('seaMask', updelta(lv(m['sea'], 15))))
    A = lv(m['A'], 15)
    R, G = lv(m['R'], 15), lv(m['G'], 15)
    G = np.minimum(G, 15 - np.minimum(15, R + A))
    R = np.minimum(R, 15 - A)
    head['mask'] = dict(w=MASK[0], h=MASK[0], x0=MASK[1], y0=MASK[1], step=MASK[2], data=[add('mask.R', updelta(R)), add('mask.G', updelta(G)), add('mask.A', updelta(A))])

    half = lambda v: np.minimum(15, 2 * np.round(nd.gaussian_filter(np.clip(v, 0, 1), .5) * 7.5)).astype(np.uint8)     # nine levels are enough at 20 m
    a, r, g_ = lv(m['wide'][2], 15), half(m['wide'][0]), half(m['wide'][1])
    g_ = np.minimum(g_, 15 - np.minimum(15, r + a))
    head['wideMask'] = dict(w=SEAMASK[0], h=SEAMASK[0], x0=SEAMASK[1], y0=SEAMASK[1], step=SEAMASK[2], data=[add('wide.R', updelta(np.minimum(r, 15 - a))), add('wide.G', updelta(g_)), add('wide.A', updelta(a))])

    # buildings in two groups: 0.25 m units up to 3.3 km, 0.5 m beyond
    c = np.array([shapely.Polygon(v[7]).centroid.coords[0] for v in rows])
    far = np.hypot(*c.T) > 3300
    head['buildings'] = []
    for sel, q in ((~far, .25), (far, .5)):
        ids = np.where(sel)[0]
        ids = ids[np.argsort(morton(c[ids, 0] / 8, c[ids, 1] / 8), kind='stable')]
        rings, keep = [], []
        for i in ids:
            v = np.round(np.asarray(rows[i][7]) / q).astype(np.int64)
            v = v[np.r_[True, np.any(v[1:] != v[:-1], 1)]]
            v = v[:-1] if len(v) > 3 and np.all(v[0] == v[-1]) else v
            if len(v) < 3 or not shapely.Polygon(v).is_valid:
                v = turn_ccw(np.round(shapely.get_coordinates(shapely.minimum_rotated_rectangle(shapely.Polygon(rows[i][7])))[:4] / q).astype(np.int64))
            if len(v) >= 3 and abs(np.sum(v[:, 0] * np.roll(v[:, 1], -1) - np.roll(v[:, 0], -1) * v[:, 1])) > 2 / q:
                rings.append(v)
                keep.append(i)
        cc = np.array([np.round(np.array(shapely.Polygon(v).centroid.coords[0])).astype(np.int64) for v in rings])
        base = np.array([round(rows[i][0] / q) for i in keep])
        top = np.array([round(rows[i][1] / q) for i in keep])
        d = lambda a: np.diff(a, prepend=0)
        first = np.array([v[0] - o for v, o in zip(rings, cc)])
        steps = np.concatenate([np.diff(v, axis=0) for v in rings])
        tag = 'near' if q == .25 else 'far'
        head['buildings'].append(dict(n=len(keep), q=q, x=add(tag + '.x', varints(d(cc[:, 0]))), y=add(tag + '.y', varints(d(cc[:, 1]))), base=add(tag + '.base', varints(d(base))),
                                      height=add(tag + '.height', varints(top - base)), floors=add(tag + '.floors', bytes(int(min(255, rows[i][2])) for i in keep)),
                                      kind=add(tag + '.kind', bytes(int(rows[i][3]) | int(rows[i][4]) << 3 | int(rows[i][5]) << 4 | int(rows[i][6]) << 5 for i in keep)),
                                      count=add(tag + '.count', bytes(len(v) for v in rings)), first=add(tag + '.first', varints(first)), dx=add(tag + '.dx', varints(steps[:, 0])), dy=add(tag + '.dy', varints(steps[:, 1]))))
    names = sorted({v[1] for v in lines['roads']})

    def poly(tag, items):
        p = [np.round(np.array(v) / .25).astype(np.int64) for v in items]
        starts = np.array([v[0] for v in p])
        steps = np.concatenate([np.diff(v, axis=0) for v in p])
        return dict(n=len(p), q=.25, count=add(tag + '.count', varints([len(v) for v in p])), start=add(tag + '.start', varints(np.diff(starts, axis=0, prepend=np.zeros((1, 2), np.int64)))),
                    dx=add(tag + '.dx', varints(steps[:, 0])), dy=add(tag + '.dy', varints(steps[:, 1])))
    rd = lines['roads']
    deck = np.round(np.concatenate([np.array(v[4])[:, 2] for v in rd if v[3]]) / .25).astype(np.int64)
    head['roads'] = dict(poly('roads', [np.array(v[4])[:, :2] for v in rd]), names=names, deck=dict(n=len(deck), q=.25, z=add('roads.z', varints(np.diff(deck, prepend=0)))),
                         cls=add('roads.cls', bytes(v[0] | v[3] << 3 for v in rd)), w=add('roads.w', bytes(int(round(v[2] * 10)) for v in rd)),
                         name=add('roads.name', varints(np.diff([names.index(v[1]) for v in rd], prepend=0))))
    head['tram'] = poly('tram', lines['tram'])
    trees = trees[np.argsort(morton(trees[:, 0], trees[:, 1]))]
    t = np.round(trees[:, :2] / .5).astype(np.int64)
    head['trees'] = dict(n=len(t), q=.5, x=add('trees.x', varints(np.diff(t[:, 0], prepend=0))), y=add('trees.y', varints(np.diff(t[:, 1], prepend=0))), h=add('trees.h', np.clip(trees[:, 2] * 4, 0, 255).astype(np.uint8).tobytes()))
    head['course'], head['landmarks'] = lines['course'], json.load(open(cached('landmarks.json')))
    js = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode()
    raw = b'HVCT' + (1).to_bytes(4, 'little') + len(js).to_bytes(4, 'little') + js + bytes(blob)
    try:
        import zopfli.gzip
        packed = zopfli.gzip.compress(raw, numiterations=5)
    except ImportError:
        packed = gzip.compress(raw, 9, mtime=0)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'wb').write(packed)
    say('packed', len(raw), '->', len(packed), 'bytes', out)
    group = collections.Counter()
    for k, v in sizes.items():
        group[k.split('.')[0] if k.split('.')[0] not in ('near', 'far') or '.' not in k else k] += v
    say('sections', dict(group), 'header', len(gzip.compress(js, 9)))


def main():
    global CACHE
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', required=True)
    ap.add_argument('--release', default=RELEASE)
    ap.add_argument('--out', default=os.path.join(ROOT, 'docs/data/city.bin.gz'))
    ap.add_argument('--check', action='store_true', help='also solve the far ground without the survey and report its error')
    ap.add_argument('--only', choices=['fetch', 'ground', 'mask', 'buildings', 'lines', 'pack'])
    a = ap.parse_args()
    CACHE = os.path.abspath(a.cache)
    os.makedirs(CACHE, exist_ok=True)
    stages = [('fetch', lambda: fetch(a.release)), ('ground', lambda: stage_ground(a.check)), ('mask', stage_mask), ('buildings', stage_buildings), ('lines', stage_lines), ('pack', lambda: stage_pack(a.out))]
    for name, run in stages:
        if a.only in (None, name):
            run()


if __name__ == '__main__':
    main()
