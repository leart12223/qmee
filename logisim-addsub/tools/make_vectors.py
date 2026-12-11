#!/usr/bin/env python3
"""Write test-vector files (tests/*.txt) from independent Python reference models."""
import itertools
import os
import random

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TESTS = os.path.join(ROOT, "tests")
os.makedirs(TESTS, exist_ok=True)

SEGS = {0: "abcdef", 1: "bc", 2: "abdeg", 3: "abcdg", 4: "bcfg", 5: "acdfg",
        6: "acdefg", 7: "abc", 8: "abcdefg", 9: "abcdfg", "F": "aefg"}


def bits(v, n):
    return [(v >> i) & 1 for i in range(n)]


def write(name, head, rows):
    with open(os.path.join(TESTS, f"{name}.txt"), "w") as f:
        f.write(" ".join(head) + "\n")
        for r in rows:
            f.write(" ".join(str(x) for x in r) + "\n")
    print(f"{name}: {len(rows)} vectors")


def encoder(ins):
    """ins: list of 10 bits, index 0 = input 0. Lowest active wins."""
    for k, b in enumerate(ins):
        if b:
            return k, 1
    return 0, 0


write("HA", ["x", "y", "S", "C"], [[x, y, x ^ y, x & y] for x, y in itertools.product((0, 1), repeat=2)])

# FullAdder: exhaustive
write("FullAdder", ["A", "B", "Cin", "S", "Cout"],
      [[a, b, c, (a + b + c) & 1, (a + b + c) >> 1] for a, b, c in itertools.product((0, 1), repeat=3)])

# PriorityEncoder10to4: all 1024 input combinations
rows = []
for v in range(1024):
    ins = bits(v, 10)
    q, valid = encoder(ins)
    rows.append(ins + bits(q, 4) + [valid])
write("PriorityEncoder10to4", [f"I{i}" for i in range(10)] + ["Q0", "Q1", "Q2", "Q3", "V"], rows)

# AddSub5: every 4-bit A, B and both modes
rows = []
for A, B, M in itertools.product(range(16), range(16), (0, 1)):
    bx = (B ^ (0b11111 if M else 0)) & 0b11111
    total = A + bx + M
    rows.append(bits(A, 4) + bits(B, 4) + [M, 0] + bits(total & 31, 5) + [total >> 5])
write("AddSub5", [f"A{i}" for i in range(4)] + [f"B{i}" for i in range(4)] + ["M", "Z"] +
      [f"R{i}" for i in range(5)] + ["C5"], rows)

# ResultLogic: every 5-bit R, M, VA, VB
rows = []
for R, M, VA, VB in itertools.product(range(32), (0, 1), (0, 1), (0, 1)):
    r = [(R >> i) & 1 for i in range(5)]
    neg = M & r[4]
    ov = (1 - M) & (r[4] | (r[3] & (r[2] | r[1])))
    fault = (1 - VA) | (1 - VB) | ov
    mag = (-R) & 15 if neg else R & 15
    rows.append(r + [M, VA, VB] + bits(mag, 4) + [neg, ov, fault, neg & (1 - fault)])
write("ResultLogic", [f"R{i}" for i in range(5)] + ["M", "VA", "VB"] +
      ["MAG0", "MAG1", "MAG2", "MAG3", "NEG", "OV", "FAULT", "SIGN_G"], rows)

# SevenSegDecoder: digits 0-9, and F forced for every D value
rows = []
for D, F in itertools.product(range(16), (0, 1)):
    if F:
        segs = SEGS["F"]
    elif D <= 9:
        segs = SEGS[D]
    else:
        continue                      # 10-15 never reach the decoder without FAULT
    rows.append(bits(D, 4) + [F] + [int(s in segs) for s in "abcdefg"])
write("SevenSegDecoder", ["D0", "D1", "D2", "D3", "F"] + [f"seg_{s}" for s in "abcdefg"], rows)


# main: whole system, from switches to segments
def system(a_ins, b_ins, M):
    a, va = encoder(a_ins)
    b, vb = encoder(b_ins)
    if not (va and vb):
        return "F", 0
    r = a - b if M else a + b
    if r > 9:
        return "F", 0
    return abs(r), int(r < 0)


def onehot(k):
    return [int(i == k) for i in range(10)]


rows = []
cases = []
for a in [None] + list(range(10)):
    for b in [None] + list(range(10)):
        for M in (0, 1):
            cases.append((onehot(a), onehot(b), M))
rng = random.Random(2026)
for _ in range(600):                      # several switches on at once (priority)
    cases.append(([int(rng.random() < 0.35) for _ in range(10)],
                  [int(rng.random() < 0.35) for _ in range(10)], rng.randint(0, 1)))
cases.append(([1] * 10, [1] * 10, 0))
cases.append(([1] * 10, [1] * 10, 1))
for a_ins, b_ins, M in cases:
    disp, sign = system(a_ins, b_ins, M)
    rows.append(a_ins + b_ins + [M] + [int(s in SEGS[disp]) for s in "abcdefg"] + [sign])
write("main", [f"A{i}" for i in range(10)] + [f"B{i}" for i in range(10)] + ["M"] +
      [f"seg_{s}" for s in "abcdefg"] + ["sign_g"], rows)
