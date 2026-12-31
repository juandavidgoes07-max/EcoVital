#!/usr/bin/env python3
"""EcoVital Estudio v2 — render 3D (three.js en Chrome headless + ffmpeg).
Uso:
  python3 render3d.py guion.json salida.mp4 --voice voz.wav        # video final
  python3 render3d.py guion.json salida --preview 0.5,3,7.2        # capturas salida_prev0.png ...
Guion v2 (ver FORMATO_V2.md): {"formato":"v2","tipo":"promo|tip","paleta":"bosque|lila|noche|menta|terracota|arena",
  "pasos":0..6,"marca":true|false,"resaltar":[palabras],"custom":"código JS opcional (usa API)",
  "scenes":[{"id","text","plantilla","p":{...},"paso":n,"paleta":opcional}], "durations":[...], "words":[...]}
"""
import json, sys, os, re, subprocess, wave, threading, functools, time
import numpy as np
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); FPS = 30

def timeline(sc):
    scenes, words, chunks = [], [], []; t = 0.0
    for si, (s, dur) in enumerate(zip(sc["scenes"], sc["durations"])):
        scenes.append({"id": s["id"], "start": round(t, 3), "d": round(dur, 3)})
        toks = s["text"].split(); real = (sc.get("words") or [None] * 99)[si] if si < len(sc.get("words") or []) else None
        if real and len(real) == len(toks):
            times = [(t + w["s"], t + w["e"]) for w in real]
        else:
            wts = [len(re.sub(r"[^\wáéíóúñü]", "", w, flags=re.I)) + 2 for w in toks]
            a, b = t + 0.15, t + dur - 0.25; tot = sum(wts); acc = a; times = []
            for wt in wts: d = (b - a) * wt / tot; times.append((acc, acc + d)); acc += d
        cur0 = len(words)
        for i, (w, (ws, we)) in enumerate(zip(toks, times)):
            words.append({"w": w, "s": round(ws, 3), "e": round(we, 3)}); idx = len(words) - 1; n_in = idx - cur0 + 1
            if (re.search(r"[,.:;!?]$", w) and n_in >= 2) or n_in >= 4 or i == len(toks) - 1:
                chunks.append([cur0, idx]); cur0 = idx + 1
        t += dur
    return {"scenes": scenes, "words": words, "chunks": chunks, "duration": round(t, 3)}

# ---------- audio ----------
def musica(dur, sr=44100, seed=3):
    """Base electrónica suave (sub-bajo + pads + hi-hats) a 100 BPM, con caída en el último segundo."""
    t = np.arange(int(dur * sr)) / sr; sig = np.zeros_like(t); bpm = 100; beat = 60 / bpm
    prog = [(110.0, 164.81, 220.0, 261.63), (87.31, 130.81, 174.61, 220.0), (130.81, 196.0, 261.63, 329.63), (98.0, 146.83, 196.0, 246.94)]
    bar = beat * 4
    for i in range(int(dur / bar) + 2):
        c = prog[i % 4]; a, b = i * bar, i * bar + bar; m = (t >= a) & (t < b)
        if not m.any(): continue
        tt = t[m] - a; env = np.minimum(1, tt / .3) * np.minimum(1, (b - t[m]) / .3)
        for k, fq in enumerate(c[1:]): sig[m] += .22 * env * np.sin(2 * np.pi * fq * tt + np.sin(2 * np.pi * .3 * tt) * .5)
        sig[m] += .5 * env * np.sin(2 * np.pi * c[0] / 2 * tt)
    rng = np.random.default_rng(seed)
    for k, bt in enumerate(np.arange(0, dur, beat / 2)):
        m = (t >= bt) & (t < bt + .05); sig[m] += .12 * rng.standard_normal(m.sum()) * np.exp(-(t[m] - bt) * 90)
        if k % 2 == 0:
            m = (t >= bt) & (t < bt + .3); tt = t[m] - bt; sig[m] += .9 * np.exp(-tt * 18) * np.sin(2 * np.pi * (55 + 90 * np.exp(-tt * 35)) * tt)
    return sig * np.clip((dur - t) / 1.2, 0, 1)

def efectos(ev, dur, sr=44100):
    t = np.arange(int(dur * sr)) / sr; sig = np.zeros_like(t); rng = np.random.default_rng(7)
    for e in ev:
        st = max(0, e["t"])
        if e["tipo"] == "whoosh":
            L = .38; m = (t >= st - L / 2) & (t < st + L / 2); tt = t[m] - (st - L / 2); n = rng.standard_normal(m.sum())
            k = np.linspace(.02, .35, m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += k[j] * (n[j] - acc); y[j] = acc
            sig[m] += 1.4 * y * np.sin(np.pi * tt / L) ** 2
        elif e["tipo"] == "pop":
            m = (t >= st) & (t < st + .15); tt = t[m] - st; sig[m] += .6 * np.exp(-tt * 40) * np.sin(2 * np.pi * (900 - 2500 * tt) * tt)
        elif e["tipo"] == "golpe":
            m = (t >= st) & (t < st + .45); tt = t[m] - st
            sig[m] += 1.1 * np.exp(-tt * 12) * np.sin(2 * np.pi * (70 + 120 * np.exp(-tt * 30)) * tt) + .25 * rng.standard_normal(m.sum()) * np.exp(-tt * 30)
        elif e["tipo"] == "splash":  # (2026-11-27) salpicadura: ruido filtrado que cae + gotitas
            m = (t >= st) & (t < st + .55); tt = t[m] - st; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += .18 * (n[j] - acc); y[j] = acc
            sig[m] += 2.2 * y * np.exp(-tt * 7) + .5 * np.exp(-tt * 25) * np.sin(2 * np.pi * (180 + 300 * np.exp(-tt * 20)) * tt)
            for kk in (.12, .2, .31, .4):
                m2 = (t >= st + kk) & (t < st + kk + .06); t2 = t[m2] - st - kk; sig[m2] += .25 * np.exp(-t2 * 60) * np.sin(2 * np.pi * (1200 + 900 * t2 * 10) * t2)
        elif e["tipo"] == "burbujas":  # (2026-11-27) burbujitas que suben (blips con tono ascendente)
            for j, kk in enumerate(np.arange(st, st + e.get("d", 1.2), .13)):
                kk += (j * 37 % 7) * .012; m = (t >= kk) & (t < kk + .07); tt = t[m] - kk; f0 = 500 + (j * 53 % 9) * 60
                sig[m] += .22 * np.exp(-tt * 45) * np.sin(2 * np.pi * (f0 + 4000 * tt) * tt)
        elif e["tipo"] == "beep":  # (2026-11-27) bip del lector de la caja registradora
            m = (t >= st) & (t < st + .16); tt = t[m] - st; sig[m] += .35 * np.sin(2 * np.pi * 1850 * tt) * np.minimum(1, (st + .16 - t[m]) / .02)
        elif e["tipo"] == "clic":  # (2026-11-28) interruptor de reflector: clic seco + zumbido corto
            m = (t >= st) & (t < st + .25); tt = t[m] - st
            sig[m] += .5 * rng.standard_normal(m.sum()) * np.exp(-tt * 260) + .18 * np.sin(2 * np.pi * 120 * tt) * np.exp(-tt * 9) * np.minimum(1, tt / .01)
        elif e["tipo"] == "sirena":  # (2026-11-28) sirena corta de alarma (dos tonos que suben y bajan)
            L = e.get("d", 1.0); m = (t >= st) & (t < st + L); tt = t[m] - st; f = 720 + 260 * np.sin(2 * np.pi * 2.6 * tt)
            sig[m] += .2 * np.sin(2 * np.pi * np.cumsum(f) / sr) * np.minimum(1, tt / .05) * np.minimum(1, (L - tt) / .15)
        elif e["tipo"] == "sello":  # (2026-11-28) sello de goma sobre papel: golpe grave + palmada de papel
            m = (t >= st) & (t < st + .35); tt = t[m] - st
            sig[m] += 1.0 * np.exp(-tt * 22) * np.sin(2 * np.pi * (95 + 80 * np.exp(-tt * 40)) * tt) + .55 * rng.standard_normal(m.sum()) * np.exp(-tt * 45)
        elif e["tipo"] == "cascabel":  # (2026-11-29) cascabeles navideños: campanitas metálicas agudas que tintinean
            L = e.get("d", .8)
            for j, kk in enumerate(np.arange(st, st + L, .055)):
                kk += (j * 31 % 5) * .006; m = (t >= kk) & (t < kk + .25); tt = t[m] - kk; f0 = 2600 + (j * 97 % 7) * 180
                sig[m] += .09 * np.exp(-tt * 22) * (np.sin(2 * np.pi * f0 * tt) + .6 * np.sin(2 * np.pi * f0 * 2.76 * tt) + .3 * np.sin(2 * np.pi * f0 * 5.4 * tt)) * np.exp(-(kk - st) / L * 1.5)
        elif e["tipo"] == "hojas":  # (2026-11-29) hojitas que se cierran: susurro corto (ruido filtrado que sube y baja) + fiu suave
            L = .55; m = (t >= st) & (t < st + L); tt = t[m] - st; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += .45 * (n[j] - acc); y[j] = acc
            hp = y - np.concatenate([[0], y[:-1]])
            sig[m] += .9 * hp * np.sin(np.pi * tt / L) ** 2 * (1 + .5 * np.sin(2 * np.pi * 18 * tt)) + .12 * np.sin(2 * np.pi * (900 - 500 * tt / L) * tt) * np.sin(np.pi * tt / L)
        elif e["tipo"] == "zumbido":  # (2026-11-30) dron: zumbido de hélices (armónicos ~190 Hz con vibrato) que entra y sale
            L = e.get("d", 2.0); m = (t >= st) & (t < st + L); tt = t[m] - st; f = 190 + 6 * np.sin(2 * np.pi * 3.1 * tt); ph = 2 * np.pi * np.cumsum(f) / sr
            env = np.minimum(1, tt / .4) * np.minimum(1, (L - tt) / .6); sig[m] += .07 * env * (np.sin(ph) + .6 * np.sin(2 * ph) + .45 * np.sin(3 * ph) + .3 * np.sin(4.02 * ph)) * (1 + .3 * np.sin(2 * np.pi * 23 * tt))
        elif e["tipo"] == "ding":  # (2026-11-30) campana del ascensor: dos notas (agudo → grave) con cola larga
            for kk, f0 in ((0, 1318.5), (.28, 1046.5)):
                m = (t >= st + kk) & (t < st + kk + 1.2); tt = t[m] - st - kk; sig[m] += .22 * np.exp(-tt * 3.5) * (np.sin(2 * np.pi * f0 * tt) + .35 * np.sin(2 * np.pi * f0 * 2.01 * tt) + .15 * np.sin(2 * np.pi * f0 * 3 * tt))
        elif e["tipo"] == "beep2":  # (2026-11-30) bip suave de cada piso del ascensor
            m = (t >= st) & (t < st + .09); tt = t[m] - st; sig[m] += .12 * np.sin(2 * np.pi * 1500 * tt) * np.exp(-tt * 25)
        elif e["tipo"] == "palo":  # (2026-12-01) palo de madera contra la piñata: toc hueco (madera + cartón) con ruido corto
            m = (t >= st) & (t < st + .3); tt = t[m] - st
            sig[m] += .8 * np.exp(-tt * 28) * (np.sin(2 * np.pi * 310 * tt) + .5 * np.sin(2 * np.pi * 620 * tt) + .3 * np.sin(2 * np.pi * 145 * tt)) + .45 * rng.standard_normal(m.sum()) * np.exp(-tt * 70)
        elif e["tipo"] == "crujido":  # (2026-12-01) la piñata revienta: crujido de papel y cartón (ráfaga de chasquidos que se apagan)
            L = .7
            for j, kk in enumerate(np.arange(st, st + L, .018)):
                kk += (j * 29 % 7) * .003; m = (t >= kk) & (t < kk + .03); tt = t[m] - kk; sig[m] += .55 * np.exp(-(kk - st) * 4.5) * rng.standard_normal(m.sum()) * np.exp(-tt * 160)
            m = (t >= st) & (t < st + .4); tt = t[m] - st; sig[m] += .7 * np.exp(-tt * 14) * np.sin(2 * np.pi * (90 + 60 * np.exp(-tt * 25)) * tt)
        elif e["tipo"] == "cable":  # (2026-12-01) teleférico: zumbido grave del cable + tac-tac de las ruedas al pasar
            L = e.get("d", 2.0); m = (t >= st) & (t < st + L); tt = t[m] - st; env = np.minimum(1, tt / .4) * np.minimum(1, (L - tt) / .5)
            sig[m] += .09 * env * (np.sin(2 * np.pi * 82 * tt) + .5 * np.sin(2 * np.pi * 164.5 * tt)) * (1 + .25 * np.sin(2 * np.pi * 5 * tt))
            for kk in np.arange(st + .3, st + L - .2, .42):
                for dd in (0, .07):
                    m2 = (t >= kk + dd) & (t < kk + dd + .05); t2 = t[m2] - kk - dd; sig[m2] += .18 * np.exp(-t2 * 90) * np.sin(2 * np.pi * 900 * t2)
        elif e["tipo"] == "pito":  # (2026-12-02) pito de tren de vapor: acorde de 3 tonos con soplo, sube al empezar y se apaga
            L = e.get("d", 1.0); m = (t >= st) & (t < st + L); tt = t[m] - st; env = np.minimum(1, tt / .08) * np.minimum(1, (L - tt) / .25); n = rng.standard_normal(m.sum())
            ac = sum(np.sin(2 * np.pi * f * (1 + .01 * np.minimum(1, tt / .15)) * tt) for f in (523.25, 659.25, 783.99))
            sig[m] += .085 * env * ac * (1 + .08 * np.sin(2 * np.pi * 6 * tt)) + .05 * env * n
        elif e["tipo"] == "chucu":  # (2026-12-02) chucu-chucu del tren: soplos de vapor que se van espaciando mientras frena
            L = e.get("d", 2.0); kk = st; j = 0
            while kk < st + L:
                fr = (kk - st) / max(L, .01); dt = .14 + .32 * fr ** 2; m = (t >= kk) & (t < kk + .1); tt = t[m] - kk; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
                for q in range(len(n)): acc += .3 * (n[q] - acc); y[q] = acc
                sig[m] += (.9 if j % 2 == 0 else .55) * (1 - .4 * fr) * y * np.exp(-tt * 30); kk += dt; j += 1
        elif e["tipo"] == "noticia":  # (2026-12-02) cortina de noticiero: 4 notas de metales que suben + golpe grave
            for kk, f0 in ((0, 392.0), (.12, 523.25), (.24, 659.25), (.36, 783.99)):
                m = (t >= st + kk) & (t < st + kk + .55); tt = t[m] - st - kk; ph = 2 * np.pi * f0 * tt
                sig[m] += .1 * np.exp(-tt * 5) * np.minimum(1, tt / .01) * (np.sin(ph) + .5 * np.sin(2 * ph) + .33 * np.sin(3 * ph) + .2 * np.sin(4 * ph))
            m = (t >= st + .36) & (t < st + .9); tt = t[m] - st - .36; sig[m] += .7 * np.exp(-tt * 8) * np.sin(2 * np.pi * (60 + 50 * np.exp(-tt * 20)) * tt)
        elif e["tipo"] == "pio":  # (2026-12-02) pajarito: 2–3 trinos cortos con barrido rápido de tono
            for j, kk in enumerate((0, .1, .2)):
                m = (t >= st + kk) & (t < st + kk + .07); tt = t[m] - st - kk; f = 3200 + 1800 * np.sin(np.pi * tt / .07) - j * 250
                sig[m] += .12 * np.sin(2 * np.pi * np.cumsum(f) / sr) * np.sin(np.pi * tt / .07)
        elif e["tipo"] == "citofono":  # (2026-12-03) citófono de portería: ring-ring electrónico (dos ráfagas de tono trinado)
            for kk in (0, .55):
                L = .4; m = (t >= st + kk) & (t < st + kk + L); tt = t[m] - st - kk; f = np.where(np.sin(2 * np.pi * 22 * tt) > 0, 1100, 880)
                sig[m] += .16 * np.sin(2 * np.pi * np.cumsum(f) / sr) * np.minimum(1, tt / .01) * np.minimum(1, (L - tt) / .03)
        elif e["tipo"] == "cinta":  # (2026-12-03) cinta que se despega de la caja: rasgado de ruido agudo que sube
            L = .38; m = (t >= st) & (t < st + L); tt = t[m] - st; n = rng.standard_normal(m.sum()); hp = n - np.concatenate([[0], n[:-1]])
            sig[m] += .35 * hp * np.sin(np.pi * tt / L) * (1 + .6 * np.sin(2 * np.pi * 45 * tt))
        elif e["tipo"] == "olas":  # (2026-12-03) mar: olas que suben y bajan (ruido grave filtrado con oleaje lento)
            L = e.get("d", 3.0); m = (t >= st) & (t < st + L); tt = t[m] - st; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += .06 * (n[j] - acc); y[j] = acc
            sig[m] += 1.6 * y * (.45 + .55 * np.sin(2 * np.pi * .32 * tt) ** 2) * np.minimum(1, tt / .4) * np.minimum(1, (L - tt) / .5)
        elif e["tipo"] == "motor":  # (2026-12-03) motor fuera de borda: pulsos graves que se van frenando
            L = e.get("d", 2.0); m = (t >= st) & (t < st + L); tt = t[m] - st; f = 34 - 14 * (tt / L); ph = 2 * np.pi * np.cumsum(f) / sr
            sig[m] += .2 * (np.sin(ph) + .5 * np.sin(2 * ph) + .3 * np.sin(3 * ph)) * (.6 + .4 * np.sign(np.sin(ph * .5))) * np.minimum(1, tt / .2) * np.minimum(1, (L - tt) / .4)
        elif e["tipo"] == "aleteo":  # (2026-12-04) colibrí: zumbido suave de alas (~48 Hz con armónicos y vibrato) que entra y sale
            L = e.get("d", 2.0); m = (t >= st) & (t < st + L); tt = t[m] - st; f = 48 + 3 * np.sin(2 * np.pi * 1.7 * tt); ph = 2 * np.pi * np.cumsum(f) / sr
            env = np.minimum(1, tt / .3) * np.minimum(1, (L - tt) / .4); sig[m] += .09 * env * (np.sin(ph) + .7 * np.sin(2 * ph) + .5 * np.sin(3 * ph) + .35 * np.sin(4 * ph) + .2 * np.sin(6 * ph)) * (1 + .25 * np.sin(2 * np.pi * 7 * tt))
        elif e["tipo"] == "corneta":  # (2026-12-04) pito de chiva: "pi-piii" de dos tonos con onda cuadrada suavizada
            for kk, L in ((0, .16), (.24, .42)):
                m = (t >= st + kk) & (t < st + kk + L); tt = t[m] - st - kk; env = np.minimum(1, tt / .015) * np.minimum(1, (L - tt) / .04)
                sig[m] += .09 * env * (np.tanh(3 * np.sin(2 * np.pi * 415 * tt)) + .8 * np.tanh(3 * np.sin(2 * np.pi * 523 * tt)))
        elif e["tipo"] == "chisporroteo":  # (2026-12-15) sartén/olla chisporroteando: crujidos de ruido agudo al azar sobre un siseo suave
            L = e.get("d", 2.0); m = (t >= st) & (t < st + L); tt = t[m] - st; n = rng.standard_normal(m.sum()); hp = np.diff(np.concatenate([[0], n]))
            env = np.minimum(1, tt / .15) * np.minimum(1, (L - tt) / .3); cr = (rng.random(m.sum()) > .9985).astype(float); crk = np.convolve(cr, np.exp(-np.arange(300) / 40), "same")
            sig[m] += (.05 * hp + .25 * hp * np.minimum(crk, 1)) * env
        elif e["tipo"] == "tictac":  # (2026-12-15) temporizador de cocina: tic-tac mecánico que se acelera al final
            L = e.get("d", 1.5); kk = st; j = 0
            while kk < st + L:
                m = (t >= kk) & (t < kk + .04); tt = t[m] - kk; f0 = 3200 if j % 2 else 2500
                sig[m] += .3 * np.exp(-tt * 180) * np.sin(2 * np.pi * f0 * tt); j += 1; kk += max(.09, .22 - .13 * (kk - st) / max(L, .1))
        elif e["tipo"] == "tilin":  # (2026-12-04) campanita de servicio (de mesa): un golpe metálico agudo con cola larga
            m = (t >= st) & (t < st + 1.4); tt = t[m] - st
            sig[m] += .2 * np.exp(-tt * 3.2) * (np.sin(2 * np.pi * 2093 * tt) + .5 * np.sin(2 * np.pi * 2093 * 2.76 * tt) * np.exp(-tt * 6) + .25 * np.sin(2 * np.pi * 2093 * 5.4 * tt) * np.exp(-tt * 10))
        elif e["tipo"] == "estadio":  # (2026-12-05) hinchada: rumor de estadio (ruido rosado con oleaje) que estalla en "¡GOL!" si trae 'fuerte' (segundo absoluto)
            L = e.get("d", 3.0); m = (t >= st) & (t < st + L); tt = t[m] - st; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += .12 * (n[j] - acc); y[j] = acc
            base = .35 + .15 * np.sin(2 * np.pi * .7 * tt) ** 2
            if e.get("fuerte") is not None:
                tf = e["fuerte"] - st; base = base + 1.3 * np.clip((tt - tf) / .25, 0, 1) * np.exp(-np.clip(tt - tf, 0, None) * .55)
            sig[m] += .9 * y * base * np.minimum(1, tt / .3) * np.minimum(1, (L - tt) / .4)
        elif e["tipo"] == "patada":  # (2026-12-05) patada al balón: golpe hueco de cuero (suave = dominadas)
            m = (t >= st) & (t < st + .22); tt = t[m] - st; a = .35 if e.get("suave") else 1.0
            sig[m] += a * (.9 * np.exp(-tt * 35) * np.sin(2 * np.pi * (160 + 260 * np.exp(-tt * 60)) * tt) + .35 * rng.standard_normal(m.sum()) * np.exp(-tt * 90))
        elif e["tipo"] == "silbato":  # (2026-12-05) pito del árbitro: tono ~2,9 kHz con trino (bolita del pito); largo = pitazo final
            L = .9 if e.get("largo") else .35; m = (t >= st) & (t < st + L); tt = t[m] - st; f = 2900 + 140 * np.sign(np.sin(2 * np.pi * 38 * tt))
            sig[m] += .13 * np.sin(2 * np.pi * np.cumsum(f) / sr) * np.minimum(1, tt / .02) * np.minimum(1, (L - tt) / .05)
        elif e["tipo"] == "globo":  # (2026-12-05) globos que se sueltan: chirrido de caucho que sube (3 glissandos cortos)
            for kk in (0, .09, .2):
                m = (t >= st + kk) & (t < st + kk + .16); tt = t[m] - st - kk; f = 600 + 2600 * (tt / .16) ** 1.5
                sig[m] += .1 * np.sin(2 * np.pi * np.cumsum(f) / sr) * np.sin(np.pi * tt / .16)
        elif e["tipo"] == "tiza":  # (2026-12-06) tiza en la pizarra: raspones cortos de ruido agudo filtrado con ritmo de escritura
            L = e.get("d", 1.0); kk = st
            while kk < st + L:
                ln = .06 + .05 * rng.random(); m = (t >= kk) & (t < kk + ln); tt = t[m] - kk; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
                for j in range(len(n)): acc += .55 * (n[j] - acc); y[j] = n[j] - acc
                sig[m] += .22 * y * np.sin(np.pi * tt / ln) * (1 + .5 * np.sin(2 * np.pi * 70 * tt)); kk += ln + .03 + .05 * rng.random()
        elif e["tipo"] == "fosforo":  # (2026-12-06) fósforo que se enciende: raspón + chispazo + soplo de la llama
            m = (t >= st) & (t < st + .12); tt = t[m] - st; sig[m] += .5 * rng.standard_normal(m.sum()) * np.exp(-tt * 25)
            m = (t >= st + .1) & (t < st + .9); tt = t[m] - st - .1; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += .08 * (n[j] - acc); y[j] = acc
            sig[m] += 1.2 * y * np.exp(-tt * 3.5) * np.minimum(1, tt / .04)
        elif e["tipo"] == "latido":  # (2026-12-07) latido de corazón: "pum-pum" grave (lub-dub)
            for kk, a in ((0, 1.0), (.2, .7)):
                m = (t >= st + kk) & (t < st + kk + .16); tt = t[m] - st - kk
                sig[m] += .55 * a * np.exp(-tt * 28) * np.sin(2 * np.pi * (48 + 30 * np.exp(-tt * 40)) * tt)
        elif e["tipo"] == "suspenso":  # (2026-12-14) concurso: zumbido grave que crece + latidos de tambor (antes de revelar)
            L = e.get("d", 2.0); m = (t >= st) & (t < st + L); tt = t[m] - st; env = np.minimum(1, tt / .4) * (0.35 + .65 * tt / L) * np.minimum(1, (st + L - t[m]) / .08)
            sig[m] += .09 * env * (np.sin(2 * np.pi * 55 * tt) + .6 * np.sin(2 * np.pi * 82.4 * tt + np.sin(2 * np.pi * 3 * tt)) + .35 * np.sin(2 * np.pi * 110 * tt) * np.sin(2 * np.pi * 5 * tt))
            kk = st + .2; per = .5
            while kk < st + L - .05:
                m2 = (t >= kk) & (t < kk + .18); tt2 = t[m2] - kk; sig[m2] += .35 * np.exp(-tt2 * 22) * np.sin(2 * np.pi * (70 + 60 * np.exp(-tt2 * 30)) * tt2); kk += per; per = max(.22, per * .9)
        elif e["tipo"] == "correcto":  # (2026-12-14) concurso: respuesta correcta (acorde brillante sol-si-re-sol con brillo)
            for j, f in enumerate((784, 988, 1175, 1568)):
                kk = st + j * .05; m = (t >= kk) & (t < kk + 1.2); tt = t[m] - kk; sig[m] += .07 * np.exp(-tt * 2.6) * (np.sin(2 * np.pi * f * tt) + .3 * np.sin(2 * np.pi * 2 * f * tt))
        elif e["tipo"] == "aplausos":  # (2026-12-14) público: aplausos (muchos golpes de ruido cortos al azar) que se apagan
            L = e.get("d", 2.0); n_ = int(L * 70)
            for j in range(n_):
                kk = st + rng.random() * L; m = (t >= kk) & (t < kk + .025); tt = t[m] - kk; amp = .05 * (1 - (kk - st) / L * .7) * min(1, (kk - st) / .15 + .3)
                sig[m] += amp * rng.standard_normal(m.sum()) * np.exp(-tt * 160)
        elif e["tipo"] == "obturador":  # (2026-12-14) documental: obturador de cámara (clic-clac) + bip de grabación
            for kk, a in ((st, .5), (st + .07, .35)):
                m = (t >= kk) & (t < kk + .03); tt = t[m] - kk; sig[m] += a * rng.standard_normal(m.sum()) * np.exp(-tt * 180)
            m = (t >= st + .15) & (t < st + .27); tt = t[m] - st - .15; sig[m] += .05 * np.sin(2 * np.pi * 1800 * tt)
        elif e["tipo"] == "grillos":  # (2026-12-07) noche: grillos (chirridos de ~4,5 kHz en ráfagas) para escenas nocturnas
            L = e.get("d", 3.0); kk = st
            while kk < st + L:
                for j in range(3):
                    a0 = kk + j * .05; m = (t >= a0) & (t < a0 + .035); tt = t[m] - a0
                    sig[m] += .05 * np.sin(2 * np.pi * 4500 * tt) * np.sin(np.pi * tt / .035)
                kk += .45 + .25 * rng.random()
        elif e["tipo"] == "rechinido":  # (2026-12-07) dedo sobre el vidrio empañado: chirrido agudo que sube y baja mientras escribe
            L = e.get("d", 1.2); m = (t >= st) & (t < st + L); tt = t[m] - st; f = 1500 + 500 * np.sin(2 * np.pi * 1.6 * tt) + 250 * np.sin(2 * np.pi * 5.3 * tt)
            sig[m] += .035 * np.sin(2 * np.pi * np.cumsum(f) / sr) * (.5 + .5 * np.abs(np.sin(2 * np.pi * 2.2 * tt))) * np.minimum(1, tt / .05) * np.minimum(1, (L - tt) / .1)
        elif e["tipo"] == "papel":  # (2026-12-07) estilo revista: hoja de papel que pasa (ruido filtrado corto que sube y baja)
            L = .32; m = (t >= st) & (t < st + L); tt = t[m] - st; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += .3 * (n[j] - acc); y[j] = n[j] - acc
            sig[m] += .3 * y * np.sin(np.pi * tt / L) ** 2
        elif e["tipo"] == "ulular":  # (2026-12-09) búho: "hu… hu-huuu" grave con vibrato suave y algo de aire
            for kk, L, a in ((0, .32, .8), (.55, .16, .6), (.78, .5, 1.0)):
                m = (t >= st + kk) & (t < st + kk + L); tt = t[m] - st - kk; f = 330 - 25 * (tt / L) + 6 * np.sin(2 * np.pi * 6 * tt); ph = 2 * np.pi * np.cumsum(f) / sr
                env = np.minimum(1, tt / .06) * np.minimum(1, (L - tt) / .1); sig[m] += .16 * a * env * (np.sin(ph) + .25 * np.sin(2 * ph) + .04 * rng.standard_normal(m.sum()))
        elif e["tipo"] == "esfero":  # (2026-12-09) esfero sobre papel: raspones suaves y rápidos (escritura) o un trazo largo (chulo / tachón)
            L = e.get("d", .8); kk = st
            while kk < st + L:
                ln = .04 + .04 * rng.random(); m = (t >= kk) & (t < kk + ln); tt = t[m] - kk; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
                for j in range(len(n)): acc += .35 * (n[j] - acc); y[j] = n[j] - acc
                sig[m] += .12 * y * np.sin(np.pi * tt / ln); kk += ln + .02 + .03 * rng.random()
        elif e["tipo"] == "alas":  # (2026-12-09) mariposa: aleteo suave (soplos cortos de aire cada ~0,2 s)
            L = e.get("d", 1.5); kk = st
            while kk < st + L:
                m = (t >= kk) & (t < kk + .09); tt = t[m] - kk; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
                for j in range(len(n)): acc += .1 * (n[j] - acc); y[j] = acc
                sig[m] += .35 * y * np.sin(np.pi * tt / .09) * min(1, (kk - st) / .3 + .2) * min(1, (st + L - kk) / .3 + .1); kk += .19 + .03 * rng.random()
        elif e["tipo"] == "mazo":  # (2026-12-10) mazo del juez: dos golpes secos de madera (tac-TAC) con resonancia corta
            for kk, a in ((0, .7), (.16, 1.0)):
                m = (t >= st + kk) & (t < st + kk + .3); tt = t[m] - st - kk
                sig[m] += a * (np.exp(-tt * 38) * (np.sin(2 * np.pi * 420 * tt) + .6 * np.sin(2 * np.pi * 1130 * tt)) + .7 * rng.standard_normal(m.sum()) * np.exp(-tt * 120) + .5 * np.exp(-tt * 18) * np.sin(2 * np.pi * 140 * tt))
        elif e["tipo"] == "murmullo":  # (2026-12-10) murmullo de la sala: ruido grave filtrado con modulación de voces
            L = e.get("d", 1.4); m = (t >= st) & (t < st + L); tt = t[m] - st; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += .06 * (n[j] - acc); y[j] = acc
            sig[m] += 1.6 * y * (.6 + .4 * np.sin(2 * np.pi * 3.3 * tt) * np.sin(2 * np.pi * 1.7 * tt + 1)) * np.minimum(1, tt / .2) * np.minimum(1, (L - tt) / .4)
        elif e["tipo"] == "graznido":  # (2026-12-10) tucán: "crek-crek-crek" ronco (pulsos con tono que baja + aspereza)
            for j in range(3):
                kk = st + j * .2; m = (t >= kk) & (t < kk + .13); tt = t[m] - kk; f = 620 - 900 * tt; ph = 2 * np.pi * np.cumsum(f) / sr
                sig[m] += .2 * np.sin(np.pi * tt / .13) * (np.sign(np.sin(ph)) * .5 + np.sin(2 * ph) * .5) * (1 + .4 * np.sin(2 * np.pi * 90 * tt))
        elif e["tipo"] == "abeja":  # (2026-12-12) abeja: zumbido ~230 Hz con armónicos y vibrato que entra y sale
            L = e.get("d", 1.5); m = (t >= st) & (t < st + L); tt = t[m] - st; f = 232 + 14 * np.sin(2 * np.pi * 3.1 * tt) + 6 * np.sin(2 * np.pi * 7.3 * tt); ph = 2 * np.pi * np.cumsum(f) / sr
            sig[m] += .09 * (np.sin(ph) + .55 * np.sin(2 * ph) + .3 * np.sin(3 * ph) + .15 * np.sign(np.sin(ph))) * np.minimum(1, tt / .25) * np.minimum(1, (L - tt) / .35) * (.75 + .25 * np.sin(2 * np.pi * .9 * tt))
        elif e["tipo"] == "eco":  # (2026-12-12) murciélago: chillidos cortos que bajan de tono (ecolocalización hecha audible) + su eco más suave
            for kk in np.arange(st, st + e.get("d", 2), .55):
                for dl, a in ((0, .22), (.18, .08)):
                    m = (t >= kk + dl) & (t < kk + dl + .06); tt = t[m] - kk - dl; f = 5200 - 30000 * tt; ph = 2 * np.pi * np.cumsum(f) / sr
                    sig[m] += a * np.sin(ph) * np.sin(np.pi * tt / .06)
        elif e["tipo"] == "banda":  # (2026-12-12) banda transportadora: rumor grave + tac-tac de los rodillos
            L = e.get("d", 2); m = (t >= st) & (t < st + L); tt = t[m] - st; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += .03 * (n[j] - acc); y[j] = acc
            sig[m] += (1.4 * y + .05 * np.sin(2 * np.pi * 60 * tt)) * np.minimum(1, tt / .2) * np.minimum(1, (L - tt) / .3)
            for kk in np.arange(st, st + L, .16):
                m2 = (t >= kk) & (t < kk + .025); sig[m2] += .12 * rng.standard_normal(m2.sum()) * np.exp(-(t[m2] - kk) * 220)
        elif e["tipo"] == "moneda":  # (2026-12-13) videojuego: moneda de 8 bits (dos notas cuadradas rápidas: si5 → mi6)
            for kk, f, L in ((0, 988, .07), (.07, 1319, .28)):
                m = (t >= st + kk) & (t < st + kk + L); tt = t[m] - st - kk; sig[m] += .09 * np.sign(np.sin(2 * np.pi * f * tt)) * np.exp(-tt * 9)
        elif e["tipo"] == "salto":  # (2026-12-13) salto de videojuego: barrido cuadrado que sube
            L = .28; m = (t >= st) & (t < st + L); tt = t[m] - st; f = 300 + 1500 * tt / L; sig[m] += .07 * np.sign(np.sin(2 * np.pi * np.cumsum(f) / sr)) * (1 - tt / L)
        elif e["tipo"] == "powerup":  # (2026-12-13) power-up: arpegio ascendente de 8 bits
            for j, f in enumerate((523, 659, 784, 1047, 1319, 1568)):
                kk = st + j * .06; m = (t >= kk) & (t < kk + .07); tt = t[m] - kk; sig[m] += .07 * np.sign(np.sin(2 * np.pi * f * tt)) * (1 - tt / .07)
        elif e["tipo"] == "nivel":  # (2026-12-13) nivel completado: fanfarria de 8 bits (do-mi-sol-do' + acorde final)
            for kk, fs, L in ((0, (523,), .12), (.13, (659,), .12), (.26, (784,), .12), (.39, (1047, 784, 659), .6)):
                m = (t >= st + kk) & (t < st + kk + L); tt = t[m] - st - kk
                for f in fs: sig[m] += .06 * np.sign(np.sin(2 * np.pi * f * tt)) * np.exp(-tt * 3)
        elif e["tipo"] == "olfateo":  # (2026-12-13) armadillo olfateando: soplos cortos de aire por la nariz
            L = e.get("d", 1.2); kk = st
            while kk < st + L:
                m = (t >= kk) & (t < kk + .07); tt = t[m] - kk; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
                for j in range(len(n)): acc += .25 * (n[j] - acc); y[j] = n[j] - acc
                sig[m] += .18 * y * np.sin(np.pi * tt / .07); kk += .13 + (.25 if rng.random() < .3 else 0)
        elif e["tipo"] == "hipo":  # (2026-12-17) hipopótamo: "huh-huh-HUUU" (bufidos graves con armónicos que suben y bajan, como su llamado)
            for j, (dl, L, f0, a) in enumerate(((0, .16, 95, .16), (.22, .16, 100, .16), (.44, .16, 105, .17), (.68, .55, 120, .22))):
                kk = st + dl; m = (t >= kk) & (t < kk + L); tt = t[m] - kk; f = f0 + 40 * np.sin(np.pi * tt / L) - (30 * tt / L if j == 3 else 0); ph = 2 * np.pi * np.cumsum(f) / sr
                env = np.sin(np.pi * tt / L) ** .7; sig[m] += a * env * (np.sin(ph) + .6 * np.sin(2 * ph) + .35 * np.sin(3 * ph) + .2 * np.sign(np.sin(ph))) * (1 + .3 * np.sin(2 * np.pi * 28 * tt)) + .04 * env * rng.standard_normal(m.sum())
        elif e["tipo"] == "drama":  # (2026-12-19) golpe orquestal de telenovela: acorde menor de metales graves + timbal; notas=3 → "dun-dun-DUUUN"
            nivel = e.get("nivel", 2); golpes = ((0, .22), (.3, .22), (.6, .9)) if e.get("notas", 1) == 3 else ((0, .55 + .25 * nivel),)
            for j, (dl, L) in enumerate(golpes):
                kk = st + dl; m = (t >= kk) & (t < kk + L); tt = t[m] - kk; env = np.minimum(1, tt / .012) * np.exp(-tt * (2.2 if L > .5 else 5))
                base = (110.0, 103.83, 98.0)[min(j, 2)] * (1 + .06 * nivel)
                ac = sum(a * (np.sign(np.sin(2 * np.pi * f * tt)) * .35 + np.sin(2 * np.pi * f * tt)) for f, a in ((base, .5), (base * 1.189, .35), (base * 1.498, .35), (base * 2, .25)))
                tim = np.sin(2 * np.pi * (55 + 40 * np.exp(-tt * 18)) * tt) * np.exp(-tt * 6)
                sig[m] += (.16 + .05 * nivel) * env * ac + .5 * tim
        elif e["tipo"] == "trueno":  # (2026-12-19) trueno: crujido seco + retumbo grave largo
            L = 2.2; m = (t >= st) & (t < st + L); tt = t[m] - st; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += .02 * (n[j] - acc); y[j] = acc
            sig[m] += 9 * y * np.exp(-tt * 1.6) * (1 + .6 * np.sin(2 * np.pi * 3 * tt)) + .35 * n * np.exp(-tt * 25)
        elif e["tipo"] == "lluvia":  # (2026-12-19) lluvia contra la ventana: ruido suave filtrado + gotas sueltas
            L = e.get("d", 3); m = (t >= st) & (t < st + L); tt = t[m] - st; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += .35 * (n[j] - acc); y[j] = n[j] - acc
            sig[m] += .045 * y * np.minimum(1, tt / .3) * np.minimum(1, (L - tt) / .3)
            for kk in np.arange(st, st + L, .09):
                kk2 = kk + rng.random() * .08; m2 = (t >= kk2) & (t < kk2 + .015); sig[m2] += .05 * rng.standard_normal(m2.sum()) * np.exp(-(t[m2] - kk2) * 300)
        elif e["tipo"] == "viento":  # (2026-12-23) ventisca: ruido filtrado grave con ráfagas que suben y bajan (silbido suave)
            L = e.get("d", 3); m = (t >= st) & (t < st + L); tt = t[m] - st; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += .06 * (n[j] - acc); y[j] = acc
            raf = .55 + .45 * np.sin(2 * np.pi * .45 * tt) * np.sin(2 * np.pi * .17 * tt + 1)
            sig[m] += .5 * y * raf * np.minimum(1, tt / .5) * np.minimum(1, (L - tt) / .5) + .012 * np.sin(2 * np.pi * (620 + 140 * np.sin(2 * np.pi * .3 * tt)) * tt) * raf
        elif e["tipo"] == "piedra":  # (2026-12-23) piedrita contra piedras: toc seco agudo + rebote corto
            for k2, dt in enumerate([0, .07, .12]):
                m = (t >= st + dt) & (t < st + dt + .04); tt = t[m] - st - dt
                sig[m] += (.5 / (k2 + 1)) * np.exp(-tt * 160) * (np.sin(2 * np.pi * 2300 * tt) + .6 * rng.standard_normal(m.sum()))
        elif e["tipo"] == "cajita":  # (2026-12-28) caja de música de la caja sorpresa: notas de campanita que suben y bajan (melodía original) mientras gira la manivela
            L = e.get("d", 2.0); notas = (784, 659, 784, 880, 784, 659, 523, 587, 659, 784, 698, 587)
            for j, kk in enumerate(np.arange(st, st + L, .17)):
                f0 = notas[j % len(notas)]; m = (t >= kk) & (t < kk + .5); tt = t[m] - kk
                sig[m] += .1 * np.exp(-tt * 7) * (np.sin(2 * np.pi * f0 * 2 * tt) + .4 * np.sin(2 * np.pi * f0 * 4.02 * tt) + .2 * np.sin(2 * np.pi * f0 * 6.1 * tt))
        elif e["tipo"] == "resorte":  # (2026-12-28) ¡BOING! del resorte: tono que vibra y baja con cola + chasquido metálico
            L = .9; m = (t >= st) & (t < st + L); tt = t[m] - st; f = 260 + 140 * np.exp(-tt * 3) * np.sin(2 * np.pi * 11 * tt) - 60 * tt; ph = 2 * np.pi * np.cumsum(f) / sr
            sig[m] += .32 * np.exp(-tt * 3.2) * (np.sin(ph) + .35 * np.sin(2 * ph) + .2 * np.sin(3.01 * ph)) + .3 * rng.standard_normal(m.sum()) * np.exp(-tt * 90)
        elif e["tipo"] == "mistico":  # (2026-12-29) tarot: brillo místico = arpegio de arpa que sube (acorde menor con séptima) + campanitas con cola larga
            for j, f0 in enumerate((440, 523.25, 659.25, 783.99, 880, 1046.5, 1318.5)):
                kk = st + j * .07; m = (t >= kk) & (t < kk + 1.6); tt = t[m] - kk
                sig[m] += .09 * np.exp(-tt * 2.6) * (np.sin(2 * np.pi * f0 * tt) + .3 * np.sin(2 * np.pi * f0 * 2.01 * tt)) * np.minimum(1, tt / .01)
            m = (t >= st) & (t < st + 1.8); tt = t[m] - st; sig[m] += .03 * np.sin(2 * np.pi * 2093 * tt) * np.exp(-tt * 1.5) * (.5 + .5 * np.sin(2 * np.pi * 7 * tt))
        elif e["tipo"] == "carta":  # (2026-12-29) carta de tarot que se voltea: roce de papel corto + chasquido
            m = (t >= st) & (t < st + .16); tt = t[m] - st; n = rng.standard_normal(m.sum()); sig[m] += .35 * n * np.sin(np.pi * tt / .16) ** 2 * (.5 + .5 * np.sin(2 * np.pi * 60 * tt))
            m = (t >= st + .15) & (t < st + .19); tt = t[m] - st - .15; sig[m] += .5 * np.exp(-tt * 220) * (np.sin(2 * np.pi * 1800 * tt) + .5 * rng.standard_normal(m.sum()))
        elif e["tipo"] == "cohete":  # (2026-12-30) fuegos artificiales: silbido que sube (.55 s) + estallido grave + crepitar de chispas que se apaga
            m = (t >= st) & (t < st + .55); tt = t[m] - st; f = 900 + 1900 * tt; ph = 2 * np.pi * np.cumsum(f) / sr
            sig[m] += .06 * np.sin(ph) * np.minimum(1, tt / .05) + .05 * rng.standard_normal(m.sum()) * tt
            kb = st + .55; m = (t >= kb) & (t < kb + 1.0); tt = t[m] - kb; n = rng.standard_normal(m.sum()); y = np.zeros_like(n); acc = 0
            for j in range(len(n)): acc += .08 * (n[j] - acc); y[j] = acc
            sig[m] += .9 * y * np.exp(-tt * 5) + .35 * np.sin(2 * np.pi * (70 - 25 * tt) * tt) * np.exp(-tt * 6)
            for kk in kb + .12 + np.sort(rng.random(26)) * 1.1:
                m = (t >= kk) & (t < kk + .015); tt = t[m] - kk; sig[m] += .18 * rng.standard_normal(m.sum()) * np.exp(-tt * 300) * np.exp(-(kk - kb) * 1.5)
        elif e["tipo"] == "gemido":  # (2026-12-31) perro asustado: gemido nasal agudo que baja (2 quejidos cortos)
            for k0, L in ((0, .45), (.55, .6)):
                m = (t >= st + k0) & (t < st + k0 + L); tt = t[m] - st - k0; f = (980 - 380 * tt / L) * (1 + .03 * np.sin(2 * np.pi * 7 * tt)); ph = 2 * np.pi * np.cumsum(f) / sr
                env = np.clip(np.sin(np.pi * tt / L), 0, 1) ** .6; sig[m] += .16 * env * (np.sin(ph) + .45 * np.sin(2 * ph) + .2 * np.sin(3 * ph))
        elif e["tipo"] == "agudo":  # (2026-12-31) pito muy agudo (silbato para perros): tono fino que titila, casi en el límite del oído
            d_ = e.get("d", 1.2); m = (t >= st) & (t < st + d_); tt = t[m] - st; env = np.minimum(1, tt / .08) * np.minimum(1, (d_ - tt) / .15)
            sig[m] += .035 * env * np.sin(2 * np.pi * 9800 * tt) * (.7 + .3 * np.sin(2 * np.pi * 9 * tt))
        elif e["tipo"] == "error":  # (2026-12-31) respuesta incorrecta: chicharra de concurso (2 tonos graves cuadrados)
            for k0, f0 in ((0, 190), (.22, 150)):
                m = (t >= st + k0) & (t < st + k0 + .24); tt = t[m] - st - k0; sig[m] += .22 * np.sign(np.sin(2 * np.pi * f0 * tt)) * np.minimum(1, tt / .01) * np.minimum(1, (.24 - tt) / .03)
        elif e["tipo"] == "relleno":  # (2026-12-30) ropa que se rellena: roce de tela + golpecito sordo de aserrín/papel
            m = (t >= st) & (t < st + .3); tt = t[m] - st; sig[m] += .3 * rng.standard_normal(m.sum()) * np.sin(np.pi * tt / .3) ** 2 * (.6 + .4 * np.sin(2 * np.pi * 35 * tt))
            m = (t >= st + .28) & (t < st + .4); tt = t[m] - st - .28; sig[m] += .5 * np.exp(-tt * 40) * np.sin(2 * np.pi * 110 * tt)
        elif e["tipo"] == "teclas":
            for kk in np.arange(st, st + e.get("d", 1), .11):
                m = (t >= kk) & (t < kk + .03); sig[m] += .35 * rng.standard_normal(m.sum()) * np.exp(-(t[m] - kk) * 200)
    return sig

def wav(path, sig, sr=44100, peak=.8):
    sig = sig / (np.abs(sig).max() + 1e-9) * peak; d = (np.stack([sig, sig], 1) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes(d.tobytes())

# ---------- navegador ----------
def servidor():
    class Q(SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Q, directory=HERE)
    s = ThreadingHTTPServer(("127.0.0.1", 0), h); threading.Thread(target=s.serve_forever, daemon=True).start(); return s

def abrir(p, spec, port):
    br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    pg = br.new_page(viewport={"width": 1080, "height": 1920}); errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"http://127.0.0.1:{port}/estudio.html"); pg.wait_for_function("window.MOD===true")
    pg.evaluate("s=>window.setSpec(s)", spec)
    try: pg.wait_for_function("window.LISTO===true", timeout=60000)
    except Exception: print("ERRORES:", errs); raise
    if errs: print("AVISOS JS:", errs[:5])
    return br, pg

def main():
    sc = json.load(open(sys.argv[1])); out = sys.argv[2]
    voice = sys.argv[sys.argv.index("--voice") + 1] if "--voice" in sys.argv else None
    if not sc.get("durations"): sc["durations"] = [max(2.2, len(s["text"].split()) * .36 + .5) for s in sc["scenes"]]
    tl = timeline(sc); spec = dict(sc); spec["timeline"] = tl; dur = tl["duration"]
    srv = servidor(); port = srv.server_address[1]
    if "--preview" in sys.argv:
        ts = [float(x) for x in sys.argv[sys.argv.index("--preview") + 1].split(",")]
        with sync_playwright() as p:
            br, pg = abrir(p, spec, port)
            for i, tt in enumerate(ts): pg.evaluate(f"window.renderAt({tt})"); pg.screenshot(path=f"{out}_prev{i}.png")
            br.close()
        print("duración", dur); return
    n = int(dur * FPS); t0 = time.time()
    with sync_playwright() as p:
        br, pg = abrir(p, spec, port); ev = pg.evaluate("window.SFX")
        mus, fx = out + ".mus.wav", out + ".fx.wav"; wav(mus, musica(dur)); wav(fx, efectos(ev, dur))
        ins = ["-i", mus, "-i", fx]
        if voice:
            ins += ["-i", voice]
            af = ("[1:a]volume=0.13[m];[2:a]volume=0.32[f];[3:a]aresample=44100,pan=stereo|c0=c0|c1=c0,volume=1.6[v];"
                  "[m][f][v]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.95[a]")
        else:
            af = "[1:a]volume=0.5[m];[2:a]volume=0.5[f];[m][f]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]"
        cmd = ["ffmpeg", "-y", "-v", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-"] + ins + [
            "-filter_complex", af, "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19",
            "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-t", str(dur), "-movflags", "+faststart", out]
        ff = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for f in range(n):
            pg.evaluate(f"window.renderAt({f / FPS})"); ff.stdin.write(pg.screenshot(type="jpeg", quality=93))
            if f % 150 == 0: print(f"cuadro {f}/{n} · {time.time() - t0:.0f}s", flush=True)
        br.close()
    ff.stdin.close(); ff.wait(); os.remove(mus); os.remove(fx); print("listo", out, round(dur, 2), "s")

if __name__ == "__main__": main()
