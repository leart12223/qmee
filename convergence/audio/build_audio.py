# Converts the chosen CC0 source files (downloaded from opengameart.org, see credits/audio.md)
# into small mono Ogg/Opus clips in convergence/audio/src/. web/build.mjs embeds that folder
# as the `virtual:audio` module. Run: python3 -I build_audio.py <download dir>
import sys, os, subprocess, numpy as np, glob
DL = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src')
SR = 48000
os.makedirs(OUT, exist_ok=True)
for f in glob.glob(OUT + '/*.ogg'): os.remove(f)

def load(p, start=0, dur=None):
    a = ['ffmpeg', '-v', 'quiet', '-ss', str(start)] + (['-t', str(dur)] if dur else []) + ['-i', os.path.join(DL, p), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    x = np.frombuffer(subprocess.run(a, capture_output=True).stdout, dtype=np.float32).copy()
    assert len(x), p
    return x

def trim(x, db=-42):
    th = np.abs(x).max() * 10 ** (db / 20); idx = np.where(np.abs(x) > th)[0]
    a = max(0, idx[0] - int(0.004 * SR)); b = min(len(x), idx[-1] + int(0.03 * SR))
    return x[a:b]

def fade(x, fi=0.002, fo=0.02):
    n = int(fi * SR); x[:n] *= np.linspace(0, 1, n); n = int(fo * SR); x[-n:] *= np.linspace(1, 0, n); return x

def loopify(x, xf=1.5):
    n = int(xf * SR); body = x[:-n].copy(); tail = x[-n:]
    w = np.linspace(0, 1, n); body[:n] = body[:n] * np.sqrt(w) + tail * np.sqrt(1 - w); return body

def enc(name, x, br=40, peak=0.89, rms=None):
    x = x - x.mean()
    if rms: x = x * (rms / max(1e-6, np.sqrt((x ** 2).mean())))
    else: x = x * (peak / max(1e-6, np.abs(x).max()))
    x = np.clip(x, -0.98, 0.98).astype(np.float32)
    o = os.path.join(OUT, name + '.ogg')
    subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', f'{br}k', '-application', 'audio', o], input=x.tobytes(), check=True)

def one(name, p, br=40, start=0, dur=None, peak=0.89):
    enc(name, fade(trim(load(p, start, dur))), br, peak)

S = 'sword_-_starninjas_1/x/sword - StarNinjas/'
for i, n in enumerate([1, 3, 4, 6, 7]): one(f'sword_{i}', f'{S}sword.{n}.ogg')
for i, n in enumerate([1, 2, 3, 5, 8]): one(f'clash_{i}', f'sword_clash_-_starninjas_0/x/sword_clash.{n}.ogg')
for i, n in enumerate([1, 3, 5, 7, 9, 11]): one(f'swish_{i}', f'swishes/x/swishes/swish-{n}.wav', 32)
for i, n in enumerate([1, 2, 6, 7, 8, 10]): one(f'impact_{i}', f'impact_-_starninjas/x/impact.{n}.ogg')
for i, n in enumerate([1, 2, 6, 8]): one(f'bone_{i}', f'deep_breaks/x/Deep Break {n}.wav')
C = '80-CC0-creature-SFX_0/x/'; RP = '80-CC0-RPG-SFX_0/x/'
for i, p in enumerate([RP + 'creature_roar_01.ogg', RP + 'creature_roar_02.ogg', RP + 'creature_roar_03.ogg', C + 'monster_04.ogg', C + 'monster_06.ogg', C + 'monster_07.ogg', C + 'roar_02.ogg', C + 'troll_02.ogg']): one(f'roar_{i}', p)
for i, p in enumerate([C + 'scream_01.ogg', C + 'scream_02.ogg', C + 'howl.ogg']): one(f'scream_{i}', p)
one('menos_0', 'monster_roar/monster_roar.wav', 40, 0, 4.2)
for i in range(3): one(f'chain_{i}', f'{RP}chain_0{i+1}.ogg', 32)
for i, n in enumerate(['bang_01', 'bang_03', 'bang_06', 'bang_09', 'cannon_02']): one(f'boom_{i}', f'25-CC0-bang-sfx/x/{n}.ogg')
X = '100-CC0-SFX_0/x/'
for i, n in enumerate(['hit_03', 'hit_04', 'slam_02', 'slam_03']): one(f'thud_{i}', X + n + '.ogg')
one('gong_0', X + 'gong_02.ogg'); one('bell_0', X + 'bell_03.ogg')
V = 'sfx_100_v2/x/'
for i, n in enumerate(['footstep_01', 'footstep_02', 'stones_01', 'stones_03']): one(f'step_{i}', f'{V}sfx100v2_{n}.ogg', 24)
for i, n in enumerate(['footstep_wood_01', 'footstep_wood_03', 'footstep_wood_04']): one(f'stepwood_{i}', f'{V}sfx100v2_{n}.ogg', 24)
one('thunder_0', V + 'sfx100v2_thunder_01.ogg', 32)
for i, n in enumerate([2, 3, 5]): one(f'moan_{i}', f'qubodup-GhostMoans/x/qubodup-GhostMoans/wav/qubodup-GhostMoan0{n}.wav', 32)
one('crow_0', 'crow_0/crow_0.ogg', 32); one('crow_1', 'crow_caw/crow_caw.wav', 32)
one('crows_0', 'Crows/Crows.ogg', 32)
for i, n in enumerate(['spell_fire_01', 'spell_fire_04']): one(f'flame_{i}', RP + n + '.ogg')
# ambience loops (crossfaded so they loop seamlessly)
enc('amb_crickets', loopify(load('crickets_1/crickets_1.mp3')), 32, rms=0.12)
enc('amb_traffic', loopify(load('sfx_100_v2/x/sfx100v2_loop_highway.ogg')), 24, rms=0.12)
enc('amb_wind', loopify(load('park_ambience_wind/park_ambience_wind.wav', 0, 21.5)), 32, rms=0.12)
enc('amb_desert', loopify(load('space-wind_0/space-wind_0.mp3', 3, 25.5)), 32, rms=0.12)
enc('amb_abyss', loopify(load('ambient_horror_0/ambient_horror_0.ogg', 0, 22)), 32, rms=0.12)
enc('amb_fire', loopify(load('fire-1_0/fire-1_0.ogg'), 0.6), 32, rms=0.12)
tot = sum(os.path.getsize(f) for f in glob.glob(OUT + '/*.ogg'))
print('clips', len(glob.glob(OUT + '/*.ogg')), 'bytes', tot)
