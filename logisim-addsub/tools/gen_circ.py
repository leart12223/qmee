#!/usr/bin/env python3
"""Generate addsub.circ (Logisim-evolution 3.9) for the decimal add/subtract project.

Every gate-level subcircuit is described as a netlist and then laid out
automatically: input pins on the left, one vertical rail per signal, gates
in columns by logic level, output pins on the right. The main circuit joins
the subcircuits with labelled tunnels.

Usage:  python3 gen_circ.py <logisim-evolution.jar>
Needs Dump.class (compiled from Dump.java) next to this script: it asks
Logisim itself where each subcircuit's ports are, so the generated wires
are guaranteed to land on them.
"""
import os
import re
import subprocess
import sys
from xml.sax.saxutils import escape

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
JAR = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("LOGISIM_JAR", "logisim-evolution.jar")
OUT = os.path.join(ROOT, "addsub.circ")


# ---------------------------------------------------------------- netlists
class Gate:
    def __init__(self, gtype, ins, out):
        self.kind = "gate"
        self.gtype = gtype                      # AND / OR / XOR
        self.ins = [(n[1:], True) if n.startswith("~") else (n, False) for n in ins]
        self.outs = [out]

    def in_offsets(self):
        n = len(self.ins)
        res = []
        for i, (_, neg) in enumerate(self.ins):
            if n % 2:
                dy = -5 * (n - 1) + 10 * i
            else:
                dy = -5 * n + 10 * i + (10 if i >= n // 2 else 0)
            dx = -(30 if self.gtype != "XOR" else 40) - (10 if neg else 0)
            res.append((dx, dy))
        return res

    def out_offsets(self):
        return [(0, 0)]

    def extent(self):
        ys = [dy for _, dy in self.in_offsets()]
        return min(min(ys), -15) - 5, max(max(ys), 15) + 5


class Inst:
    """Instance of another subcircuit; port geometry comes from Logisim."""
    def __init__(self, name, ins, outs, label=""):
        self.kind = "sub"
        self.name = name
        self.ins = [(n, False) for n in ins]
        self.outs = outs
        self.label = label

    def in_offsets(self):
        g = GEOM[self.name]
        return [g["ports"][p] for p in SUBS[self.name]["inputs"]]

    def out_offsets(self):
        g = GEOM[self.name]
        return [g["ports"][p] for p in SUBS[self.name]["outputs"]]

    def extent(self):
        g = GEOM[self.name]
        return g["bounds"][1] - 10, g["bounds"][1] + g["bounds"][3] + 10


SUBS = {}


def sub(name, inputs, outputs, elems, out_names=None, note=None):
    SUBS[name] = dict(inputs=inputs, outputs=outputs, elems=elems,
                      out_names=out_names or {o: o for o in outputs}, note=note)


# 10-to-4 priority encoder, lowest active input wins (I0 highest priority)
enc = []
for k in range(1, 10):
    enc.append(Gate("AND", [f"I{k}"] + [f"~I{j}" for j in range(k - 1, -1, -1)], f"S{k}"))
enc.append(Gate("OR", [f"I{j}" for j in range(10)], "V"))
enc.append(Gate("OR", ["S1", "S3", "S5", "S7", "S9"], "Q0"))
enc.append(Gate("OR", ["S2", "S3", "S6", "S7"], "Q1"))
enc.append(Gate("OR", ["S4", "S5", "S6", "S7"], "Q2"))
enc.append(Gate("OR", ["S8", "S9"], "Q3"))
sub("PriorityEncoder10to4", [f"I{j}" for j in range(10)], ["Q0", "Q1", "Q2", "Q3", "V"], enc,
    note="S_k = I_k AND NOT(I_0..I_k-1): one-hot of the lowest active input. Q = binary of k, V = any input active.")

sub("FullAdder", ["A", "B", "Cin"], ["S", "Cout"], [
    Gate("XOR", ["A", "B"], "P"),
    Gate("AND", ["A", "B"], "G"),
    Gate("XOR", ["P", "Cin"], "S"),
    Gate("AND", ["P", "Cin"], "T"),
    Gate("OR", ["G", "T"], "Cout"),
], note="S = A xor B xor Cin,  Cout = AB + Cin(A xor B)")

# 5-bit adder/subtractor: R = A + (B xor M) + M  (two's complement when M=1)
asub = [Gate("XOR", [f"B{i}", "M"], f"Bx{i}") for i in range(4)]
carry = "M"
for i in range(5):
    a = f"A{i}" if i < 4 else "Z"
    b = f"Bx{i}" if i < 4 else "M"            # bit 4 of B is 0, 0 xor M = M
    asub.append(Inst("FullAdder", [a, b, carry], [f"R{i}", f"C{i + 1}"], label=f"FA{i}"))
    carry = f"C{i + 1}"
sub("AddSub5", ["A0", "A1", "A2", "A3", "B0", "B1", "B2", "B3", "M", "Z"],
    ["R0", "R1", "R2", "R3", "R4", "C5"], asub,
    note="M=0: R = A + B.  M=1: R = A + not(B) + 1 = A - B (5-bit two's complement). Z must be tied to 0 (A4).")

# result analysis: sign, magnitude, range check, fault, sign-display segment
res = [
    Gate("AND", ["M", "R4"], "NEG"),
    Gate("OR", ["R2", "R1"], "T1"),
    Gate("AND", ["R3", "T1"], "T2"),
    Gate("OR", ["R4", "T2"], "BIG"),
    Gate("AND", ["~M", "BIG"], "OV"),
    Gate("OR", ["~VA", "~VB", "OV"], "FAULT"),
    Gate("AND", ["NEG", "~FAULT"], "SIGN_G"),
]
for i in range(4):
    res.append(Gate("XOR", [f"R{i}", "NEG"], f"X{i}"))
c = "NEG"
for i in range(4):
    res.append(Gate("XOR", [f"X{i}", c], f"MAG{i}"))
    if i < 3:
        res.append(Gate("AND", [f"X{i}", c], f"K{i + 1}"))
        c = f"K{i + 1}"
sub("ResultLogic", ["R0", "R1", "R2", "R3", "R4", "M", "VA", "VB"],
    ["MAG0", "MAG1", "MAG2", "MAG3", "NEG", "OV", "FAULT", "SIGN_G"], res,
    note="NEG = M.R4;  OV = not M.(R4 + R3(R2+R1));  FAULT = not VA + not VB + OV;  MAG = NEG ? -R : R")

# BCD (0-9) + fault to seven segments, letter F when FAULT=1
# D3=D, D2=C, D1=B, D0=A
dec = [
    Gate("AND", ["D2", "D0"], "CA"),
    Gate("AND", ["~D2", "~D0"], "nCnA"),
    Gate("AND", ["D1", "~D0"], "BnA"),
    Gate("AND", ["~D1", "~D0"], "nBnA"),
    Gate("AND", ["D2", "~D1"], "CnB"),
    Gate("AND", ["~D2", "D1"], "nCB"),
    Gate("AND", ["D2", "~D0"], "CnA"),
    Gate("AND", ["~F", "~D2"], "b1"),
    Gate("AND", ["~F", "~D1", "~D0"], "b2"),
    Gate("AND", ["~F", "D1", "D0"], "b3"),
    Gate("AND", ["~F", "D2"], "c1"),
    Gate("AND", ["~F", "~D1"], "c2"),
    Gate("AND", ["~F", "D0"], "c3"),
    Gate("AND", ["~F", "D3"], "d1"),
    Gate("AND", ["~F", "~D2", "~D0"], "d2"),
    Gate("AND", ["~F", "D1", "~D0"], "d3"),
    Gate("AND", ["~F", "~D2", "D1"], "d4"),
    Gate("AND", ["~F", "D2", "~D1", "D0"], "d5"),
    Gate("OR", ["D3", "D1", "CA", "nCnA", "F"], "seg_a"),
    Gate("OR", ["b1", "b2", "b3"], "seg_b"),
    Gate("OR", ["c1", "c2", "c3"], "seg_c"),
    Gate("OR", ["d1", "d2", "d3", "d4", "d5"], "seg_d"),
    Gate("OR", ["nCnA", "BnA", "F"], "seg_e"),
    Gate("OR", ["D3", "nBnA", "CnB", "CnA", "F"], "seg_f"),
    Gate("OR", ["D3", "CnB", "nCB", "BnA", "F"], "seg_g"),
]
sub("SevenSegDecoder", ["D0", "D1", "D2", "D3", "F"], [f"seg_{x}" for x in "abcdefg"], dec,
    note="Digits 0-9 from D3..D0 (D=D3 C=D2 B=D1 A=D0); F=1 forces the letter F (segments a,e,f,g).")

ORDER = ["FullAdder", "PriorityEncoder10to4", "AddSub5", "ResultLogic", "SevenSegDecoder"]

# --------------------------------------------------------------- xml bits
def a(name, val):
    return f'<a name="{name}" val="{escape(str(val))}"/>'


def comp(lib, name, loc, *attrs):
    return f'    <comp lib="{lib}" loc="({loc[0]},{loc[1]})" name="{name}">' + "".join(attrs) + "</comp>"


def wire(p, q):
    if p == q:
        return None
    assert p[0] == q[0] or p[1] == q[1], (p, q)
    return f'    <wire from="({p[0]},{p[1]})" to="({q[0]},{q[1]})"/>'


def text(loc, s, size=12, bold=False, color=None):
    attrs = [a("text", s), a("font", f"SansSerif {'bold' if bold else 'plain'} {size}")]
    if color:
        attrs.append(a("color", color))
    return comp("8", "Text", loc, *attrs)


# --------------------------------------------------------------- layouter
PIN_X, PIN_Y0, PIN_DY = 60, 80, 30
RAIL_DX = 20


def layout(name):
    s = SUBS[name]
    elems = s["elems"]
    out = []
    producer = {n: None for n in s["inputs"]}
    for e in elems:
        for n in e.outs:
            producer[n] = e
    level = {}

    def lev(e):
        if e not in level:
            level[e] = 1 + max([0] + [lev(producer[n]) for n, _ in e.ins if producer[n] is not None])
        return level[e]
    for e in elems:
        lev(e)
    nlev = max(level.values())
    consumers = {}
    for e in elems:
        for n, _ in e.ins:
            consumers.setdefault(n, []).append(e)
    outset = set(s["outputs"])

    # input pins and rails
    rail_x, rail_pts = {}, {}
    x = PIN_X + 60
    for i, n in enumerate(s["inputs"]):
        y = PIN_Y0 + PIN_DY * i
        out.append(comp("0", "Pin", (PIN_X, y), a("label", n), a("appearance", "classic")))
        rail_x[n] = x
        rail_pts[n] = [y]
        out.append(wire((PIN_X, y), (x, y)))
        x += RAIL_DX
    col_left = x + 10

    # vertical placement: by level, then definition order
    order = sorted(elems, key=lambda e: (level[e], elems.index(e)))
    cursor = PIN_Y0 + PIN_DY * len(s["inputs"]) + 30
    ypos = {}
    for e in order:
        lo, hi = e.extent()
        ypos[e] = cursor - lo
        cursor = ypos[e] + hi + 10
    # horizontal placement: columns per level, rails in the channel after each
    xpos = {}
    out_x = 0
    for L in range(1, nlev + 1):
        es = [e for e in order if level[e] == L]
        right = col_left
        for e in es:
            mn = min(dx for dx, _ in e.in_offsets())
            xpos[e] = col_left + 20 - mn
            right = max(right, xpos[e] + max(dx for dx, _ in e.out_offsets()))
        x = right + 30
        for e in es:
            for n in e.outs:
                if n in consumers:
                    rail_x[n] = x
                    rail_pts[n] = []
                    x += RAIL_DX
        col_left = x + 10
        out_x = max(out_x, right)
    out_x = col_left + 60

    for e in order:
        ex, ey = xpos[e], ypos[e]
        if e.kind == "gate":
            attrs = [a("size", "30"), a("inputs", len(e.ins))]
            for i, (_, neg) in enumerate(e.ins):
                if neg:
                    attrs.append(a(f"negate{i}", "true"))
            out.append(comp("1", f"{e.gtype} Gate", (ex, ey), *attrs))
        else:
            out.append(comp(f"__{e.name}", e.name, (ex, ey), a("label", e.label)))
        for (n, _), (dx, dy) in zip(e.ins, e.in_offsets()):
            p = (ex + dx, ey + dy)
            out.append(wire((rail_x[n], p[1]), p))
            rail_pts[n].append(p[1])
        for n, (dx, dy) in zip(e.outs, e.out_offsets()):
            p = (ex + dx, ey + dy)
            cur = p
            if n in consumers:
                q = (rail_x[n], p[1])
                out.append(wire(p, q))
                rail_pts[n].append(p[1])
                cur = q
            if n in outset:
                q = (out_x, p[1])
                out.append(wire(cur, q))
                out.append(comp("0", "Pin", q, a("facing", "west"), a("output", "true"),
                                a("label", s["out_names"][n]), a("labelloc", "east"),
                                a("appearance", "classic")))
            elif e.kind == "gate":
                out.append(text((p[0] + 4 + 3 * len(n), p[1] - 8), n, size=10, color="#0000c0"))
    for n, pts in rail_pts.items():
        pts = sorted(set(pts))
        for y0, y1 in zip(pts, pts[1:]):
            out.append(wire((rail_x[n], y0), (rail_x[n], y1)))
    title = f"{name}"
    out.append(text((PIN_X + 200, 25), title, size=16, bold=True))
    if s["note"]:
        out.append(text((PIN_X + 200, 48), s["note"], size=11))
    return [o for o in out if o]


# --------------------------------------------------------------- main circuit
def build_main():
    out = []

    def tun(p, label, facing):
        out.append(comp("0", "Tunnel", p, a("label", label), a("facing", facing)))

    def inst(name, lefttop, label, nets):
        """nets: port label -> tunnel label; lefttop = top-left corner of the box"""
        bx, by = GEOM[name]["bounds"][:2]
        loc = (lefttop[0] - bx, lefttop[1] - by)
        loc = (loc[0] // 10 * 10, loc[1] // 10 * 10)
        out.append(comp(f"__{name}", name, loc, a("label", label)))
        g = GEOM[name]
        # stubs alternate between two lengths so neighbouring tunnels do not overlap
        for k, p in enumerate(SUBS[name]["inputs"]):
            dx, dy = g["ports"][p]
            q = (loc[0] + dx, loc[1] + dy)
            L = 20 if k % 2 == 0 else 60
            out.append(wire((q[0] - L, q[1]), q))
            tun((q[0] - L, q[1]), nets.get(p, p), "east")
        outs = sorted(SUBS[name]["outputs"], key=lambda p: g["ports"][p][1])
        for k, p in enumerate(outs):
            dx, dy = g["ports"][p]
            q = (loc[0] + dx, loc[1] + dy)
            L = 20 if k % 2 == 0 else 60
            out.append(wire(q, (q[0] + L, q[1])))
            tun((q[0] + L, q[1]), nets.get(p, p), "west")

    def in_pin(p, label):
        out.append(comp("0", "Pin", p, a("label", label), a("appearance", "classic")))
        out.append(wire(p, (p[0] + 30, p[1])))
        tun((p[0] + 30, p[1]), label, "west")

    def led(p, net, label=None, color=None):
        out.append(wire((p[0] - 30, p[1]), p))
        tun((p[0] - 30, p[1]), net, "east")
        attrs = [a("label", label or net), a("labelloc", "east")]
        if color:
            attrs.append(a("color", color))
        out.append(comp("5", "LED", p, *attrs))

    def out_pin(p, net, label):
        out.append(wire((p[0] - 30, p[1]), p))
        tun((p[0] - 30, p[1]), net, "east")
        out.append(comp("0", "Pin", p, a("facing", "west"), a("output", "true"), a("label", label),
                        a("labelloc", "east"), a("appearance", "classic")))

    def heading(p, s, sub_s=None):
        out.append(text(p, s, size=14, bold=True))
        if sub_s:
            out.append(text((p[0], p[1] + 18), sub_s, size=11))

    out.append(text((1000, 20), "Decimal Adder / Subtractor  (A, B = 0..9;  M = 0: A + B,  M = 1: A - B)",
                    size=18, bold=True))

    # ---- inputs
    heading((80, 60), "INPUT A", "A0..A9 (active high)")
    heading((80, 470), "INPUT B", "B0..B9 (active high)")
    for i in range(10):
        in_pin((80, 100 + 35 * i), f"A{i}")
        in_pin((80, 510 + 35 * i), f"B{i}")
    heading((80, 880), "MODE", "M=0 add, M=1 subtract")
    in_pin((80, 920), "M")
    out.append(comp("0", "Constant", (80, 970), a("value", "0x0")))
    out.append(wire((80, 970), (110, 970)))
    tun((110, 970), "ZERO", "west")
    out.append(text((80, 995), "constant 0 (A4)", size=10))

    # ---- encoders
    heading((350, 60), "STAGE 1: PRIORITY ENCODERS", "lowest active input wins")
    inst("PriorityEncoder10to4", (280, 120), "ENC_A",
         {**{f"I{i}": f"A{i}" for i in range(10)}, "Q0": "QA0", "Q1": "QA1", "Q2": "QA2", "Q3": "QA3", "V": "VA"})
    inst("PriorityEncoder10to4", (280, 520), "ENC_B",
         {**{f"I{i}": f"B{i}" for i in range(10)}, "Q0": "QB0", "Q1": "QB1", "Q2": "QB2", "Q3": "QB3", "V": "VB"})
    heading((730, 80), "A (binary)")
    for k, n in enumerate(["QA3", "QA2", "QA1", "QA0", "VA"]):
        led((720, 110 + 35 * k), n, color="#00c000" if n == "VA" else None)
    heading((730, 480), "B (binary)")
    for k, n in enumerate(["QB3", "QB2", "QB1", "QB0", "VB"]):
        led((720, 510 + 35 * k), n, color="#00c000" if n == "VB" else None)

    # ---- add/sub
    heading((960, 60), "STAGE 2: 5-BIT ADDER / SUBTRACTOR", "R = A + B  or  A + ~B + 1")
    inst("AddSub5", (920, 120), "ADDSUB",
         {"A0": "QA0", "A1": "QA1", "A2": "QA2", "A3": "QA3", "B0": "QB0", "B1": "QB1", "B2": "QB2",
          "B3": "QB3", "M": "M", "Z": "ZERO", "C5": "C5"})
    heading((960, 480), "Result R (binary)", "R4 R3 R2 R1 R0")
    for k, n in enumerate(["R4", "R3", "R2", "R1", "R0"]):
        led((950, 530 + 35 * k), n, color="#ff8000")
    led((950, 530 + 35 * 5), "C5", color="#808080")

    # ---- result logic
    heading((1320, 60), "STAGE 3: SIGN / MAGNITUDE / FAULT")
    inst("ResultLogic", (1260, 120), "RESULT",
         {"MAG0": "MAG0", "MAG1": "MAG1", "MAG2": "MAG2", "MAG3": "MAG3"})
    heading((1310, 480), "Magnitude + flags")
    for k, n in enumerate(["MAG3", "MAG2", "MAG1", "MAG0"]):
        led((1290, 510 + 35 * k), n, color="#ff8000")
    for k, n in enumerate(["NEG", "OV", "FAULT"]):
        led((1290, 670 + 35 * k), n, color="#ff0000" if n != "NEG" else "#ff8000")

    # ---- decoder + displays
    heading((1770, 60), "STAGE 4: 7-SEGMENT DECODER", "gate level, F on fault")
    inst("SevenSegDecoder", (1700, 120), "DECODER",
         {"D0": "MAG0", "D1": "MAG1", "D2": "MAG2", "D3": "MAG3", "F": "FAULT",
          **{f"seg_{s}": f"SEG_{s}" for s in "abcdefg"}})
    heading((1760, 480), "Decoded segments")
    for k, sname in enumerate("abcdefg"):
        out_pin((1740, 510 + 35 * k), f"SEG_{sname}", f"seg_{sname}")
    out_pin((1740, 510 + 35 * 7), "SIGN_G", "sign_g")

    heading((2090, 330), "OUTPUT DISPLAYS", "sign            magnitude")
    # sign display: only segment G is driven
    sx, sy = 1990, 470
    out.append(comp("5", "7-Segment Display", (sx, sy), a("label", "SIGN"), a("labelloc", "south")))
    out.append(wire((sx, sy), (sx, sy - 20)))
    out.append(wire((sx - 20, sy - 20), (sx, sy - 20)))
    tun((sx - 20, sy - 20), "SIGN_G", "east")
    # magnitude display
    mx, my = 2160, 470
    out.append(comp("5", "7-Segment Display", (mx, my), a("label", "DIGIT"), a("labelloc", "south")))
    top = [("g", 0), ("f", 10), ("a", 20), ("b", 30)]
    bot = [("e", 0), ("d", 10), ("c", 20)]
    for k, (sname, dx) in enumerate(top):
        y = my - 20 - 20 * k
        tx = mx - 40 - 50 * (k % 2)          # stagger so the tunnels do not overlap
        out.append(wire((mx + dx, my), (mx + dx, y)))
        out.append(wire((tx, y), (mx + dx, y)))
        tun((tx, y), f"SEG_{sname}", "east")
    for k, (sname, dx) in enumerate(bot):
        y = my + 60 + 20 + 20 * k
        tx = mx - 40 - 50 * (k % 2)
        out.append(wire((mx + dx, my + 60), (mx + dx, y)))
        out.append(wire((tx, y), (mx + dx, y)))
        tun((tx, y), f"SEG_{sname}", "east")
    return [o for o in out if o]


# --------------------------------------------------------------- file assembly
def circuit_xml(name, body):
    return f'  <circuit name="{name}">\n    {a("circuit", name)}\n    {a("appearance", "logisim_evolution")}\n' + \
        "\n".join(body) + "\n  </circuit>"


def project(circuits, main="main"):
    head = f'''<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<project source="3.9.0" version="1.0">
  This file is intended to be loaded by Logisim-evolution v3.9.0(https://github.com/logisim-evolution/).

  <lib desc="#Wiring" name="0"/>
  <lib desc="#Gates" name="1"/>
  <lib desc="#Plexers" name="2"/>
  <lib desc="#Arithmetic" name="3"/>
  <lib desc="#Memory" name="4"/>
  <lib desc="#I/O" name="5"/>
  <lib desc="#Base" name="8"/>
  <main name="{main}"/>
  <options>
    <a name="gateUndefined" val="ignore"/>
    <a name="simlimit" val="1000"/>
    <a name="simrand" val="0"/>
  </options>
  <mappings>
    <tool lib="8" map="Button2" name="Poke Tool"/>
    <tool lib="8" map="Button3" name="Menu Tool"/>
    <tool lib="8" map="Ctrl Button1" name="Menu Tool"/>
  </mappings>
  <toolbar>
    <tool lib="8" name="Poke Tool"/>
    <tool lib="8" name="Edit Tool"/>
    <tool lib="8" name="Wiring Tool"/>
    <tool lib="8" name="Text Tool"/>
  </toolbar>
'''
    body = "\n".join(circuit_xml(n, b) for n, b in circuits)
    # subcircuit references use lib="" (the project itself) -> drop the attribute
    body = re.sub(r' lib="__[^"]+"', "", body)
    return head + body + "\n</project>\n"


GEOM = {}
DUMP_CP = f"{JAR}{os.pathsep}{HERE}"


def probe(names):
    """Place one instance of each circuit at (500,500) and ask Logisim for its port positions."""
    circuits = [(n, layout(n)) for n in ORDER if n in SUBS and n in GEOM_READY]
    pb = [comp(f"__{n}", n, (500, 500)) for n in names]
    path = os.path.join(HERE, "_probe.circ")
    with open(path, "w") as f:
        f.write(project(circuits + [("probe", pb)], main="probe"))
    txt = subprocess.run(["java", "-cp", DUMP_CP, "Dump", path], capture_output=True, text=True).stdout
    os.remove(path)
    sect = None
    for line in txt.splitlines():
        if line.startswith("CIRCUIT"):
            sect = line.split()[1]
        elif line.startswith("COMP") and sect == "probe":
            m = re.match(r"COMP (\S+) \((\d+),(\d+)\) label=\S* bounds=\((-?\d+),(-?\d+)\): (\d+)x(\d+)(.*)", line)
            nm = m.group(1)
            bx, by, bw, bh = (int(m.group(i)) for i in (4, 5, 6, 7))
            ports = {}
            for pm in re.finditer(r"\| \((-?\d+),(-?\d+)\) [^\[]*\[([^\]]*)\]", m.group(8)):
                label = pm.group(3).split(":")[0].strip()
                ports[label] = (int(pm.group(1)) - 500, int(pm.group(2)) - 500)
            GEOM[nm] = dict(ports=ports, bounds=(bx - 500, by - 500, bw, bh))
            missing = set(SUBS[nm]["inputs"] + SUBS[nm]["outputs"]) - set(ports)
            assert not missing, (nm, missing, ports)


GEOM_READY = set()
for n in ORDER:
    GEOM_READY.add(n)
    probe([n])

circuits = [("main", build_main())] + [(n, layout(n)) for n in ORDER]
with open(OUT, "w") as f:
    f.write(project(circuits))
print("wrote", OUT)
