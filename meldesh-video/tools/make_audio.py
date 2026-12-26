"""Musiqa (115 BPM) va ovoz effektlarini noldan sintez qiladi. Tashqi namuna (sample) ishlatilmaydi.
Ishga tushirish: python tools/make_audio.py   ->  public/audio/*.mp3 (ffmpeg kerak)"""
import os, subprocess, sys, tempfile, wave
import numpy as np

SR = 48000
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'audio')
rng = np.random.default_rng(115)
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
T = lambda d: np.arange(int(d * SR)) / SR


def fftfilt(x, lo=0, hi=None):
    n = len(x); f = np.fft.rfftfreq(n, 1 / SR); X = np.fft.rfft(x)
    g = np.ones_like(f)
    if lo: g *= 1 / (1 + (lo / np.maximum(f, 1e-6)) ** 4)
    if hi: g *= 1 / (1 + (f / hi) ** 4)
    return np.fft.irfft(X * g, n)


def env(d, a=0.004, r=0.05):
    t = T(d); e = np.minimum(1, t / a); return e * np.minimum(1, (d - t) / r).clip(0)


# ---------- cholg'ular ----------
def pluck(m, d=1.0, bright=0.5):          # komuz/ukulelega o'xshash tor (Karplus-Strong)
    f = hz(m); n = int(SR / f); buf = rng.uniform(-1, 1, n)
    k = int(3 + (1 - bright) * 9); buf = np.convolve(np.r_[buf, buf[:k]], np.ones(k) / k, 'same')[:n]
    N = int(d * SR); out = np.empty(N); cur = buf - buf.mean(); i = 0
    while i < N:
        m_ = min(n, N - i); out[i:i + m_] = cur[:m_]; i += m_
        cur = 0.996 * 0.5 * (cur + np.roll(cur, 1))
    return out / (np.abs(out).max() + 1e-9) * env(d, 0.001, 0.08)


def marimba(m, d=0.6):
    t = T(d); f = hz(m)
    return (np.sin(2*np.pi*f*t)*np.exp(-t*7) + 0.35*np.sin(2*np.pi*f*3.93*t)*np.exp(-t*22) + 0.12*np.sin(2*np.pi*f*9.5*t)*np.exp(-t*45)) * env(d, 0.002)


def bell(m, d=1.2):
    t = T(d); f = hz(m)
    return (np.sin(2*np.pi*f*t)*np.exp(-t*4) + 0.4*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*8) + 0.2*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*14)) * env(d, 0.001)


def bass(m, d=0.4):
    t = T(d); f = hz(m)
    return np.tanh(1.6*(np.sin(2*np.pi*f*t) + 0.35*np.sin(4*np.pi*f*t))) * np.exp(-t*3.2) * env(d, 0.006, 0.04)


def pad(ms, d):
    t = T(d); x = sum(np.sin(2*np.pi*hz(m)*(1+dt)*t + p) for m in ms for dt, p in ((-0.0025, 0), (0.0025, 1.1)))
    return x / len(ms) * np.minimum(1, t/0.35) * np.minimum(1, (d-t)/0.35).clip(0)


def brass(m, d):
    t = T(d); f = hz(m); v = 1 + 0.004*np.sin(2*np.pi*5.5*t)*np.minimum(1, t/0.25)
    ph = 2*np.pi*np.cumsum(f*v)/SR; a = np.minimum(1, t/0.03)
    return sum(np.sin(k*ph)/k**1.25*np.minimum(1, t/(0.012*k)) for k in range(1, 9)) * a * np.minimum(1, (d-t)/0.09).clip(0) * 0.5


def kick(): t = T(0.28); return np.sin(2*np.pi*(48*t + 95*(1-np.exp(-t*32))/32)) * np.exp(-t*13) * env(0.28, 0.001)
def noise(d): return rng.normal(0, 1, int(d*SR))
def shaker(a=1.0): t = T(0.07); return fftfilt(noise(0.07), 6500) * np.exp(-t*60) * 0.35 * a
def clap():
    x = np.zeros(int(0.22*SR))
    for o, g in ((0, .6), (0.011, .7), (0.023, 1)):
        i = int(o*SR); t = T(0.22 - o); x[i:i+len(t)] += (noise(0.22-o)[:len(t)]*np.exp(-t*(34 if g == 1 else 120))*g)[:len(x)-i]
    return fftfilt(x, 900, 7500) * 0.5
def wood(m=84): t = T(0.09); return np.sin(2*np.pi*hz(m)*t)*np.exp(-t*55)


class Mix:
    def __init__(s, d): s.x = np.zeros((int(d*SR), 2))
    def add(s, y, at, g=1.0, pan=0.0):
        i = int(round(at*SR)); j = min(len(s.x), i+len(y))
        if i < 0 or j <= i: return
        l, r = np.cos((pan+1)*np.pi/4)*1.414, np.sin((pan+1)*np.pi/4)*1.414
        s.x[i:j, 0] += y[:j-i]*g*l; s.x[i:j, 1] += y[:j-i]*g*r
    def reverb(s, wet=0.15, d=1.1, pre=0.012):
        t = T(d); n = len(s.x)+len(t); X = np.fft.rfft(s.x, n, axis=0)
        ir = np.stack([fftfilt(noise(d), 250, 6000)*np.exp(-t*5.5) for _ in range(2)], 1); ir /= np.sqrt((ir**2).sum(0))
        w = np.fft.irfft(X*np.fft.rfft(ir, n, axis=0), n, axis=0); k = int(pre*SR)
        s.x[k:] += wet*w[:len(s.x)-k]; return s


def save(name, x, peak=0.89, kb='160k'):
    if isinstance(x, Mix): x = x.x
    if x.ndim == 1: x = np.stack([x, x], 1)
    x = x / np.abs(x).max() * peak
    p = os.path.join(tempfile.gettempdir(), f'mv_{name}.wav')
    with wave.open(p, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', p, '-b:a', kb, os.path.join(OUT, f'{name}.mp3')], check=True); os.remove(p)
    print(name, round(len(x)/SR, 2))


# ---------- MUSIQA ----------
def music():
    B = 60/115; BAR = 4*B; T0 = 5.0 - 2*BAR   # 3-takt aynan 5.00 s da (logotip) boshlanadi
    mx = Mix(60.0); wet = Mix(60.0)
    C = {'C': (48, [60, 64, 67]), 'G': (43, [59, 62, 67]), 'Am': (45, [60, 64, 69]), 'F': (41, [60, 65, 69]), 'Dm': (50, [62, 65, 69]), 'E': (40, [59, 64, 68])}
    prog = ['C', 'G'] + ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G', 'C', 'G'] + ['Am', 'F', 'Dm', 'G'] + ['C', 'G', 'Am', 'F', 'C', 'G'] + ['F', 'C', 'Dm', 'G'] + ['C', 'F', 'C']
    # bo'lim: 0 kirish, 1 asosiy, 2 test (sekin, "tik-tak"), 3 g'alaba, 4 Zukko (sehrli), 5 final
    sec = [0]*2 + [1]*10 + [2]*4 + [3]*6 + [4]*4 + [5]*3
    hookA = [(0, 72), (.5, 74), (1, 76), (1.5, 79), (2.5, 76), (3, 74), (3.5, 72)]
    hookB = [(0, 74), (.5, 76), (1, 74), (2, 71), (2.5, 74), (3, 67)]
    hookC = [(0, 72), (.5, 72), (1, 76), (1.5, 81), (2.5, 79), (3, 76)]
    hookD = [(0, 77), (.5, 76), (1, 74), (1.5, 72), (2, 74), (3, 79)]
    hooks = {'C': hookA, 'G': hookB, 'Am': hookC, 'F': hookD, 'Dm': hookD}
    for b, (c, s) in enumerate(zip(prog, sec)):
        t = T0 + b*BAR; root, tri = C[c]; last = b == len(prog)-1
        if last:
            for i, m in enumerate([48, 60, 64, 67, 72, 76]): mx.add(pluck(m, 1.6, .6), t+i*0.02, .34, (i-2.5)*.15); 
            mx.add(kick(), t, .8); wet.add(bell(84, 1.4), t, .22); break
        # torli jo'r: "chaka-chak"
        pat = [0, 1.5, 2, 3, 3.5] if s in (1, 3, 5) else [0, 1, 2, 3]
        for i, p in enumerate(pat):
            for k, m in enumerate(tri): mx.add(pluck(m + (12 if s == 4 else 0), .55 if s != 2 else .22, .45), t+p*B+k*.012, .17 if s != 2 else .13, -.35+.1*k)
        # bas
        if s != 4:
            for p, o in (((0, 0), (1.5, 0), (2, 7), (3, 0)) if s in (1, 3, 5) else ((0, 0), (2, 0))): mx.add(bass(root+o-(0 if root+o < 55 else 12), .42), t+p*B, .36)
        else: mx.add(bass(root, 1.4), t, .28)
        # zarb
        if s in (1, 3, 5):
            for p in (0, 2, 2.5) if b % 2 else (0, 2): mx.add(kick(), t+p*B, .62)
            for p in (1, 3): mx.add(clap(), t+p*B, .3 if s == 1 else .38, .1)
            for p in range(8): mx.add(shaker(1 if p % 2 else .55), t+p*B/2, .42, .3)
            if b % 4 == 3:
                for k in range(4): mx.add(wood(79+k*3), t+(3+k/4)*B, .2, .2)
        elif s == 2:
            for p in range(4): mx.add(wood(88 if p % 2 == 0 else 83), t+p*B, .16, .25 if p % 2 else -.25)
            mx.add(kick(), t, .4); mx.add(kick(), t+2*B, .3)
            for p in range(8): mx.add(shaker(.5), t+p*B/2, .25, .3)
        elif s == 0:
            for p in range(4): mx.add(shaker(.8), t+p*B, .3, .3)
            for p in (1, 3): mx.add(wood(84), t+p*B, .14, .2)
        else:
            for p in (1, 3): mx.add(clap(), t+p*B, .14); 
            for p in range(8): mx.add(shaker(.6), t+p*B/2, .28, .3)
        # kuy
        if s in (1, 3, 5):
            for p, m in hooks[c]:
                mx.add(marimba(m), t+p*B, .3, .15)
                if s != 1: wet.add(bell(m+12, .8), t+p*B, .1, .3)
                if s == 3: mx.add(pluck(m-12, .5, .8), t+p*B, .16, -.2)
        elif s == 2:
            for p, m in ((0, tri[0]+12), (1.5, tri[1]+12), (2.5, tri[2]+12)): mx.add(marimba(m, .4), t+p*B, .2, .15)
        elif s == 4:
            arp = [tri[0]+12, tri[1]+12, tri[2]+12, tri[0]+24, tri[2]+12, tri[1]+12, tri[2]+12, tri[0]+24]
            for p, m in enumerate(arp): wet.add(bell(m, .9), t+p*B/2, .13, (-.4 if p % 2 else .4))
            wet.add(pad([x for x in tri], BAR+.2), t, .1)
        else:
            for p, m in ((0, 72), (1, 76), (2, 79), (2.5, 76), (3, 84)): mx.add(marimba(m-(2 if c == 'G' else 0) if m != 84 else 83 if c == 'G' else 84), t+p*B, .24, .1)
        if s in (3, 5): wet.add(pad(tri, BAR+.15), t, .09)
    # kirish oldidan "pickup"
    for i, m in enumerate((67, 69, 71)): mx.add(marimba(m), T0-(3-i)*B/2, .2, .1)
    wet.reverb(.5, 1.6); mx.reverb(.1, .9)
    x = fftfilt(mx.x[:, 0]+wet.x[:, 0], 35), fftfilt(mx.x[:, 1]+wet.x[:, 1], 35)
    x = np.stack(x, 1); x = np.tanh(x/np.percentile(np.abs(x), 99.9)*1.05)
    n = int(.5*SR); x[-n:] *= np.linspace(1, 0, n)[:, None]
    save('music', x, .8, '192k')


# ---------- EFFEKTLAR ----------
def sweep(d, f0, f1, q=.35, peak=.5):
    """shovqin polosasi f0 -> f1 siljiydi (whoosh)"""
    n = int(d*SR); x = noise(d); out = np.zeros(n); W = 2048; H = 512; win = np.hanning(W); f = np.fft.rfftfreq(W, 1/SR)
    for i in range(0, n-W, H):
        u = i/n; fc = f0*(f1/f0)**u; g = np.exp(-(np.log(np.maximum(f, 1)/fc)/q)**2)
        out[i:i+W] += np.fft.irfft(np.fft.rfft(x[i:i+W]*win)*g, W)*win
    u = np.linspace(0, 1, n); return out*np.where(u < peak, (u/peak)**2, ((1-u)/(1-peak))**1.6)


def sfx():
    def mk(d, wet=.12): m = Mix(d); m._w = wet; return m
    def fin(name, m, peak=.89): save(name, m.reverb(m._w, .9), peak)
    m = mk(.6); t = T(.16); m.add(np.sin(2*np.pi*(260*t+900*(np.exp(-t*30)-1)/-30))*np.exp(-t*30), 0, .9); m.add(fftfilt(noise(.05), 900, 9000)*np.exp(-T(.05)*90), 0, .8); fin('pop', m)
    m = mk(1.0, .08); y = sweep(.75, 350, 4200, .55, .62); m.add(y/np.abs(y).max(), 0, .9); fin('whoosh', m)
    m = mk(.7, .08); y = sweep(.5, 900, 3200, .5, .45); m.add(y/np.abs(y).max(), 0, .9); fin('swish', m)
    m = mk(2.0, .25); y = sweep(.9, 220, 5200, .6, .8); m.add(y/np.abs(y).max(), 0, .5); m.add(kick(), .72, .8)
    for i, n in enumerate((72, 76, 79, 84)): m.add(bell(n, 1.2), .72+i*.05, .3, (i-1.5)*.25)
    fin('logo', m)
    for k in range(3):
        m = mk(.12, .02); t = T(.05); m.add(fftfilt(noise(.05), 1500+400*k, 7000)*np.exp(-t*130), 0, .8); m.add(np.sin(2*np.pi*(520+70*k)*t)*np.exp(-t*110), .002, .5); fin(f'key{k+1}', m, .7)
    m = mk(.25, .05); t = T(.08); m.add(np.sin(2*np.pi*(700*t+500*t*t*4))*np.exp(-t*55), 0, .9); m.add(fftfilt(noise(.02), 2500)*np.exp(-T(.02)*250), 0, .3); fin('click', m)
    for k, n in enumerate((93, 88)): m = mk(.2, .06); m.add(wood(n), 0, .8); m.add(fftfilt(noise(.012), 3000)*.2, 0); fin('tick' if k == 0 else 'tock', m, .8)
    m = mk(1.3, .25); m.add(wood(72), 0, .5)
    for i, n in enumerate((67, 72, 76, 79)): m.add(marimba(n, .7), .03+i*.065, .5); m.add(bell(n+12, .8), .03+i*.065, .22)
    fin('unlock', m)
    m = mk(1.2, .25); m.add(bell(79, .7), 0, .5); m.add(bell(84, 1.0), .11, .6); fin('correct', m)
    m = mk(.9, .15); m.add(bell(95, .25), 0, .5); m.add(bell(100, .7), .07, .6); fin('coin', m)
    m = mk(3.4, .2)
    for i in range(46): a = i/46*2.3+rng.uniform(0, .04); n = rng.choice([91, 95, 96, 98, 100, 103]); m.add(bell(n, .35), a, rng.uniform(.12, .32), rng.uniform(-.8, .8))
    fin('coins', m)
    m = mk(2.6, .25)
    for a, d, ns in ((0, .16, (60, 64, 67)), (.18, .16, (60, 64, 67)), (.36, .16, (60, 64, 67)), (.54, 1.5, (64, 67, 72, 76))):
        for n in ns: m.add(brass(n, d), a, .2)
        m.add(kick(), a, .5)
    for i in range(8): m.add(bell(84+[0, 4, 7, 12][i % 4], .6), .54+i*.07, .14, (-1)**i*.5)
    fin('victory', m)
    m = mk(2.2, .4)
    for i, n in enumerate((84, 86, 88, 91, 93, 96, 98, 100, 103)): m.add(bell(n, 1), i*.055, .25, -.6+i*.15)
    y = sweep(1.0, 3000, 9000, .4, .3); m.add(y/np.abs(y).max(), 0, .12); fin('sparkle', m)
    m = mk(3.6, .3)
    for a, d, ns in ((0, .2, (55, 60, 64)), (.26, .12, (55, 60, 64)), (.4, .12, (55, 60, 64)), (.54, .4, (57, 60, 65)), (.98, .3, (59, 62, 67)), (1.32, 1.9, (60, 64, 67, 72, 76))):
        for n in ns: m.add(brass(n, d), a, .19, (n-64)*.03)
        m.add(kick(), a, .5)
    m.add(clap(), 1.32, .6); y = fftfilt(noise(1.8), 4500)*np.exp(-T(1.8)*2.4); m.add(y/np.abs(y).max(), 1.32, .22)
    for i in range(14): m.add(bell(84+[0, 4, 7, 12][i % 4], .7), 1.36+i*.075, .12, (-1)**i*.6)
    fin('fanfare', m)
    m = mk(.6, .1); t = T(.3); m.add(np.sin(2*np.pi*np.cumsum(240+420*np.sin(np.pi*t/.3)**1.2)/SR)*np.exp(-t*7)*env(.3, .005, .06), 0, .8); fin('hop', m)
    m = mk(.9, .1); y = sweep(.55, 2200, 5200, .7, .25)*(1+.8*np.sign(np.sin(2*np.pi*31*T(.55)[:int(.55*SR)]))); m.add(y/np.abs(y).max(), 0, .8); fin('paper', m)
    m = mk(.8, .12); m.add(kick(), 0, 1); m.add(fftfilt(noise(.06), 300, 3000)*np.exp(-T(.06)*70), 0, .6); fin('stamp', m)
    m = mk(.5, .15); t = T(.2); m.add(np.sin(2*np.pi*(500*t+1500*t*t))*np.exp(-t*20), 0, .8); m.add(bell(91, .3), .05, .3); fin('heart', m)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    what = sys.argv[1:] or ['music', 'sfx']
    if 'sfx' in what: sfx()
    if 'music' in what: music()
