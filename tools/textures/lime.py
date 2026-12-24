"""lime [3.0 m]: aged lime wash on hand-floated plaster of a 1910s villa."""
from lib import *

SIZE = 3.0
M = 2 * N
PX = SIZE / M


if __name__ == '__main__':
    sand, speck = sand_grain(5)

    # hand-floated ground: long undulation, float ridges, brush marks in changing directions
    und = spec(M, 3.0, 2.2, 14, 1) * 0.0016
    flo = spec(M, 2.3, 14, 120, 2) * 0.00042
    zone = norm01(spec(M, 2.6, 2, 7, 60))
    br, brh = strokes(M, 2600, 330, 92, 61, dirs=(0.1, 1.45, 0.75, 1.75), spread=0.28, zone=zone, bend=0.10, ridge=0.5)
    tr, trh = strokes(M, 700, 420, 150, 62, dirs=(0.2, 0.9, 2.4), spread=0.6, bend=0.25, ridge=1.6, hairs=7)

    # hairline map cracks
    ck = cracks(M, 15, 0.26, 14, width=1.5, turn=0.020, branch=0.0045, levels=3, density=np.exp(1.1 * spec(M, 2.4, 2, 14, 15)))
    ck = ck * sstep(-1.7, 0.2, spec(M, 2, 5, 40, 16))
    near = blur(ck, 9)
    near = near / near.max()

    # lime coats that let go: crisp, small, clustered
    hot = unit(spec(M, 2.6, 2, 10, 21))
    fr = 0.62 * spec(M, 2.0, 14, 120, 22) + 0.46 * spec(M, 1.3, 90, 700, 23) + 0.55 * hot + 1.3 * near
    for _ in range(3):                                     # no single scar may dominate the tile, it would repeat visibly
        over = blur((fr > np.percentile(fr, 96.6)).astype(f32), 60)
        fr = fr - 0.60 * np.clip(over / 0.085 - 1, 0, 3)
    t1, t2 = np.percentile(fr, [96.6, 98.9])
    f1 = sstep(t1 - 0.035, t1 + 0.035, fr)                 # top coat gone -> older cream wash
    f2 = sstep(t2 - 0.05, t2 + 0.05, fr + 0.10 * sand)     # down to the sandy plaster
    lip = np.clip(blur(f1, 2.2) - f1, 0, 1) * 1.6

    # worn, cloudy wash and dirt
    cloud = unit(0.8 * spec(M, 2.7, 1.5, 9, 31) + 0.55 * spec(M, 2.0, 6, 70, 32))
    thin = sstep(0.2, 2.0, unit(spec(M, 1.8, 4, 200, 33) + 0.5 * br + 0.35 * sand))
    st = streaks(M, und * 400 + flo * 900, 5200, 0.30, 41, wander=0.07, pull=0.35, src=np.exp(1.6 * spec(M, 2.2, 3, 60, 42)))
    st = blur(st, 1.3, 3)
    st = np.clip(st / np.percentile(st, 99.3), 0, 1.4)
    st2 = streaks(M, und * 400, 900, 0.22, 43, wander=0.05, pull=0.2, src=f1 + 0.02 * near)
    st2 = blur(st2, 1.6, 4)
    st2 = np.clip(st2 / np.percentile(st2, 99.6), 0, 1.3)
    # mould: fine dark specks that follow damp zones
    rng = np.random.default_rng(71)
    dots = (rng.random((M, M)) < 0.0011 * np.exp(1.5 * unit(spec(M, 2.2, 3, 40, 72)) + 0.9 * st - 1.6)).astype(f32)
    dots = np.clip(blur(dots * rng.random((M, M)).astype(f32), 0.75) * 6.0, 0, 1)
    damp = sstep(0.9, 3.0, unit(spec(M, 2.6, 2, 40, 73)) + 0.8 * st)

    wash = np.array([0.600, 0.582, 0.540], f32)
    cream = np.array([0.545, 0.470, 0.375], f32)
    plaster = np.array([0.375, 0.335, 0.275], f32)
    grime = np.array([0.215, 0.195, 0.162], f32)
    alb = np.broadcast_to(wash, (M, M, 3)) * (1 + 0.034 * cloud + 0.026 * br + 0.012 * speck)[..., None]
    alb = mix(alb, cream * 1.06, 0.34 * thin + 0.16 * sstep(-0.5, 2.2, unit(spec(M, 2.4, 2, 24, 34))))
    alb = mix(alb, cream * (1 + 0.06 * speck[..., None]), f1 * 0.72)
    alb = mix(alb, plaster * (1 + 0.16 * speck[..., None]), f2 * 0.82)
    alb = alb * (1 + 0.07 * lip[..., None])
    alb = mix(alb, grime, np.clip(0.085 * st + 0.13 * st2 + 0.05 * damp, 0, 0.5))
    alb = mix(alb, grime * 0.55, dots * 0.55)
    alb = mix(alb, grime * 0.42, np.clip(ck * 0.95, 0, 0.85))
    alb = mix(alb, grime, np.clip(near * 0.20, 0, 0.3) * sstep(0.02, 0.2, near))

    h = und + flo * 0.5 + trh * 0.00016 + brh * 0.000075 + sand * (0.000060 + 0.000085 * f2) - f1 * 0.00055 - f2 * 0.00065 + lip * 0.00022
    h = h - np.clip(ck, 0, 1) * 0.0010
    sx, sy = slopes(h, PX)
    rough = 0.90 + 0.05 * f1 + 0.02 * cloud - 0.05 * np.clip(st, 0, 1) - 0.02 * br
    alb = set_mean(alb, lumi=0.535)
    save('lime', alb, sx, sy, np.clip(rough, 0.6, 0.99), SIZE,
         'procedural; sand grain from Poly Haven concrete_pavement', 'CC0-1.0', qa=93)
