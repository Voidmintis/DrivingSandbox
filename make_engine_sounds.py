# Makes the three muscle car engine loops from scratch: a V8's exhaust pulses ringing in a pipe. No recordings are used.
import numpy as np, base64, io, json, sys
from scipy.io import wavfile
from scipy.signal import butter
R = 22050
def ring(sig, f, q, g):      # a resonance, applied in a circle so that the loop has no seam
    n = len(sig); w = np.fft.rfftfreq(n, 1 / R); s = 1j * w / f; return np.fft.irfft(np.fft.rfft(sig) * g * (s / q) / (1 + s / q + s * s), n)
def low(sig, f, order=2):
    w = np.fft.rfftfreq(len(sig), 1 / R); return np.fft.irfft(np.fft.rfft(sig) / np.sqrt(1 + (w / f) ** (2 * order)), len(sig))
def engine(fire, cycles, rough, noise, bright, rms, seed):
    rnd = np.random.default_rng(seed); n = int(round(cycles * 8 / fire * R)); x = np.zeros(n); gate = np.zeros(n); per = n / (cycles * 8); cyl = 1 + rough * np.array([.9, -.35, .3, -.7, .55, -.2, .1, -.6])
    T = np.arange(int(per * 3)) / R; att = 0.22 / fire; pulse = (T / att) * np.exp(1 - T / att) - 0.45 * (T / (att * 2.6)) * np.exp(1 - T / (att * 2.6))
    for k in range(cycles * 8):
        a = cyl[k % 8] * (1 + 0.12 * rough * rnd.standard_normal()); i = (int(k * per + (rough * 0.05 * per) * rnd.standard_normal()) + np.arange(len(T))) % n; np.add.at(x, i, a * pulse); np.add.at(gate, i, a * np.exp(-T * fire * 2.2))
    hiss = rnd.standard_normal(n) * gate; y = low(x, 260 * bright, 1) + ring(x, 95, 2.2, .8) + ring(x, 210 * bright, 3, .8) + ring(x, 430 * bright, 3, .9) + ring(x, 860 * bright, 3, 1.1) + ring(x, 1500 * bright, 2, 1.0) + noise * (ring(hiss, 520 * bright, 1.2, 1.2) + ring(hiss, 1500 * bright, 1, .8)); y -= y.mean(); y = np.tanh(y / y.std() * 0.75); y -= y.mean(); y *= rms / y.std(); return np.clip(y, -32000, 32000).astype(np.int16)
out = dict(idle=engine(50, 24, .55, .22, .8, 2136, 1), on=engine(200, 60, .28, .3, 1.5, 4621, 2), off=engine(200, 80, .5, .16, 1.0, 2662, 3))
for k, v in out.items(): wavfile.write(k + '.wav', R, v); print(k, len(v) / R, 's peak', abs(v).max(), 'seam', abs(int(v[0]) - int(v[-1])), 'typical step', int(abs(np.diff(v.astype(int))).mean()))
if len(sys.argv) > 1:      # put them into car-data.js
    p = sys.argv[1]; s = open(p).read(); a, b = s.index('{'), s.rindex('}') + 1; D = json.loads(s[a:b])
    for k in out: D['snd'][k] = base64.b64encode(open(k + '.wav', 'rb').read()).decode()
    open(p, 'w').write(s[:a] + json.dumps(D, separators=(',', ':')) + s[b:])
