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


B01 = (0, 1)

write("HA", ["x", "y", "S", "C"], [[x, y, x ^ y, x & y] for x, y in itertools.product(B01, repeat=2)])

write("FA", ["x", "y", "Cin", "S", "Cout"],
      [[x, y, c, (x + y + c) & 1, (x + y + c) >> 1] for x, y, c in itertools.product(B01, repeat=3)])

rows = []
for A, B, M in itertools.product(range(16), range(16), B01):
    total = A + ((B ^ 15) if M else B) + M
    rows.append(bits(A, 4) + bits(B, 4) + [M] + bits(total & 15, 4) + [total >> 4])
write("AddSub4", [f"A{i}" for i in range(4)] + [f"B{i}" for i in range(4)] + ["M"] +
      [f"S{i}" for i in range(4)] + ["C4"], rows)

rows = []
for v in range(1024):
    ins = bits(v, 10)
    q, valid = encoder(ins)
    rows.append(ins + bits(q, 4) + [valid])
write("PriorityEncoder", [f"I{i}" for i in range(10)] + ["Q0", "Q1", "Q2", "Q3", "V"], rows)

rows = []
for S, C4, M, VA, VB in itertools.product(range(0, 16, 2), B01, B01, B01, B01):
    s = bits(S, 4)  # S0 is not an input here, so even S covers every S3..S1
    neg = M & (1 - C4)
    ov = (1 - M) & (C4 | (s[3] & (s[2] | s[1])))
    fault = (1 - VA) | (1 - VB) | ov
    rows.append(s[1:] + [C4, M, VA, VB, neg, ov, fault])
write("ResultCheck", ["S1", "S2", "S3", "C4", "M", "VA", "VB", "NEG", "OV", "FAULT"], rows)

rows = []
for S, NEG in itertools.product(range(16), B01):
    mag = (-S) & 15 if NEG else S
    rows.append(bits(S, 4) + [NEG] + bits(mag, 4))
write("Complement", ["S0", "S1", "S2", "S3", "NEG", "MAG0", "MAG1", "MAG2", "MAG3"], rows)

rows = []
for d in range(10):                 # 10-15 are don't-cares (never shown without FAULT)
    A, B, C, D = (d >> 3) & 1, (d >> 2) & 1, (d >> 1) & 1, d & 1
    rows.append([A, B, C, D] + [int(x in SEGS[d]) for x in "abcdefg"])
write("BCD7Seg", ["A", "B", "C", "D"] + [f"seg_{x}" for x in "abcdefg"], rows)

rows = []
for segs, F, N in itertools.product(range(128), B01, B01):
    sb = bits(segs, 7)
    outs = []
    for i, x in enumerate("abcdefg"):
        outs.append(sb[i] | F if x in "aefg" else sb[i] & (1 - F))
    rows.append(sb + [F, N] + outs + [N & (1 - F)])
write("DisplayControl", [f"seg_{x}" for x in "abcdefg"] + ["FAULT", "NEG"] +
      [f"out_{x}" for x in "abcdefg"] + ["sign_g"], rows)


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
        for M in B01:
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
