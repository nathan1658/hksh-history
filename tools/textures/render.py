"""render [3.0 m]: clean modern painted render, roller stipple, faint roller lanes."""
from lib import *

SIZE = 3.0
M = 2 * N
PX = SIZE / M


if __name__ == '__main__':
    film, relief = paint_film(3)
    film, relief = resize(film, M), resize(relief, M)
    sand, speck = sand_grain(17)
    # roller stipple: lamellar film pulled off by the nap -> skewed, slightly vertical lumps
    st = spec(M, 0.9, 130, 620, 1, ax=1.0, ay=0.78) + 0.45 * spec(M, 1.0, 70, 240, 2)
    st = unit(np.exp(0.55 * unit(st)))
    # roller lanes about 230 mm wide and 1 m long, wet edges lapped
    lane, laneh = strokes(M, 260, 760, 158, 9, dirs=(np.pi / 2,), spread=0.012, ridge=0.55, op=(0.25, 0.8), bend=0.004, hairs=9)
    lane = unit(blur(lane, 5, 16))
    laneh = unit(blur(laneh, 1.6, 5))
    rng = np.random.default_rng(9)
    und = spec(M, 3.2, 1.5, 9, 4)
    cloud = spec(M, 2.4, 2, 60, 5)
    dust = streaks(M, None, 2600, 0.35, 7, wander=0.035)
    dust = blur(dust, 2.5, 8)
    dust = np.clip(dust / np.percentile(dust, 99.5), 0, 1.2)
    fly = (rng.random((M, M)) < 0.00006).astype(f32) * rng.random((M, M)).astype(f32)
    fly = np.clip(blur(fly, 0.8) * 5, 0, 1)

    v = 1 + 0.0062 * lane + 0.011 * cloud + 0.017 * film + 0.006 * st + 0.006 * speck
    alb = np.array([0.580, 0.574, 0.556], f32) * v[..., None]
    alb = mix(alb, np.array([0.36, 0.345, 0.315], f32), 0.040 * dust)
    alb = mix(alb, np.array([0.16, 0.14, 0.12], f32), 0.55 * fly)

    h = und * 0.00075 + 0.000040 * laneh + 0.000060 * st + 0.000115 * relief + 0.000025 * sand + 0.00016 * spec(M, 2.6, 9, 60, 6)
    sx, sy = slopes(h, PX)
    rough = 0.80 + 0.014 * lane + 0.015 * st + 0.04 * dust
    alb = set_mean(alb, lumi=0.565)
    save('render', alb, sx, sy, np.clip(rough, 0.5, 0.97), SIZE,
         'procedural; paint film from Poly Haven concrete_wall_004, grain from concrete_pavement', 'CC0-1.0', qa=92)
