# Acha o trecho mais repetido (provável refrão) de uma música: chroma por 0,25 s → autossimilaridade de janelas de 8 s.
# Uso: python refrao.py arquivo.wav  → top 5 inícios (s) com nº de repetições e volume
import sys, subprocess, numpy as np
f = sys.argv[1]; SR = 22050
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
x = np.frombuffer(raw, dtype=np.float32)
H = SR // 4; N = 8192
frames = (len(x) - N) // H
win = np.hanning(N)
freqs = np.fft.rfftfreq(N, 1 / SR)
valid = (freqs > 80) & (freqs < 4000)
pc = np.round(12 * np.log2(freqs[valid] / 440.0)).astype(int) % 12
C = np.zeros((frames, 12)); E = np.zeros(frames)
for i in range(frames):
    s = x[i * H:i * H + N] * win
    m = np.abs(np.fft.rfft(s))[valid]
    C[i] = np.bincount(pc, weights=m, minlength=12)
    E[i] = np.sqrt(np.mean(s ** 2))
C = C / (np.linalg.norm(C, axis=1, keepdims=True) + 1e-9)
L = 32  # 8 s
segs = frames - L
V = np.stack([C[i:i + L].ravel() for i in range(0, segs)])
V = V / (np.linalg.norm(V, axis=1, keepdims=True) + 1e-9)
S = V @ V.T
score = np.zeros(segs)
for i in range(segs):
    row = S[i].copy()
    row[max(0, i - L):i + L] = 0  # ignora vizinhos
    peaks = []
    r = row.copy()
    for _ in range(4):
        j = int(np.argmax(r))
        if r[j] < 0.80: break
        peaks.append(r[j]); r[max(0, j - L):j + L] = 0
    score[i] = sum(peaks) * (1 + 0.5 * E[i:i + L].mean() / (E.mean() + 1e-9))
order = np.argsort(-score)
picked = []
for i in order:
    if all(abs(i - p) > L for p in picked): picked.append(i)
    if len(picked) >= 5: break
dur = len(x) / SR
print(f"{f}  dur {dur:.1f}s")
for p in sorted(picked):
    print(f"  {p * 0.25:6.2f}s  score {score[p]:.2f}  energia {E[p:p + L].mean() / E.mean():.2f}")
