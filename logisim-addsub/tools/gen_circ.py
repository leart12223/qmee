#!/usr/bin/env python3
"""Generate addsub.circ (Logisim 2.7.1; also opens in Logisim-evolution) for the decimal add/subtract project.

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


# ---- Lab 3: half adder from gates
sub("HA", ["x", "y"], ["S", "C"], [
    Gate("XOR", ["x", "y"], "S"),
    Gate("AND", ["x", "y"], "C"),
], note="Half adder (Lab 3):  S = x xor y,   C = x.y")

# ---- Lab 3: full adder from two half adders and an OR gate
sub("FA", ["x", "y", "Cin"], ["S", "Cout"], [
    Inst("HA", ["x", "y"], ["S1", "C1"], label="HA1"),
    Inst("HA", ["S1", "Cin"], ["S", "C2"], label="HA2"),
    Gate("OR", ["C1", "C2"], "Cout"),
], note="Full adder from two half adders (Lab 3):  S = x xor y xor Cin,   Cout = C1 + C2")

# ---- Lab 3: 4-bit adder-subtractor (XOR as controlled inverter, M into the first carry)
asub = [Gate("XOR", [f"B{i}", "M"], f"Bx{i}") for i in range(4)]
carry = "M"
for i in range(4):
    asub.append(Inst("FA", [f"A{i}", f"Bx{i}", carry], [f"S{i}", f"C{i + 1}"], label=f"FA{i}"))
    carry = f"C{i + 1}"
sub("AddSub4", ["A0", "A1", "A2", "A3", "B0", "B1", "B2", "B3", "M"], ["S0", "S1", "S2", "S3", "C4"], asub,
    note="Lab 3 adder-subtractor:  M = 0: S = A + B.   M = 1: S = A + B' + 1 = A - B  (C4 = 1 when A >= B)")

# ---- Lecture 6 priority encoder with valid output; lowest input has priority (brief)
enc = []
for k in range(1, 10):
    enc.append(Gate("AND", [f"I{k}"] + [f"~I{j}" for j in range(k - 1, -1, -1)], f"P{k}"))
enc.append(Gate("OR", [f"I{j}" for j in range(10)], "V"))
enc.append(Gate("OR", ["P1", "P3", "P5", "P7", "P9"], "Q0"))
enc.append(Gate("OR", ["P2", "P3", "P6", "P7"], "Q1"))
enc.append(Gate("OR", ["P4", "P5", "P6", "P7"], "Q2"))
enc.append(Gate("OR", ["P8", "P9"], "Q3"))
sub("PriorityEncoder", [f"I{j}" for j in range(10)], ["Q0", "Q1", "Q2", "Q3", "V"], enc,
    note="P_k = I_k with every lower input off (negated inputs).  Q = binary of k (OR of the P's),  V = 1 if any input is on.")

# ---- sign, range check and fault (K-map for S > 9, Lab 3 carry rule for the sign)
sub("ResultCheck", ["S1", "S2", "S3", "C4", "M", "VA", "VB"], ["NEG", "OV", "FAULT"], [
    Gate("AND", ["M", "~C4"], "NEG"),
    Gate("OR", ["S2", "S1"], "T1"),
    Gate("AND", ["S3", "T1"], "T2"),
    Gate("OR", ["C4", "T2"], "BIG"),
    Gate("AND", ["~M", "BIG"], "OV"),
    Gate("OR", ["~VA", "~VB", "OV"], "FAULT"),
], note="NEG = M.C4'  (subtract, no carry: A < B).   OV = M'.(C4 + S3(S2 + S1))  (sum > 9).   FAULT = VA' + VB' + OV")

# ---- 2's complement of a negative result: XOR as controlled inverter, then +1 with half adders
cmp_ = [Gate("XOR", [f"S{i}", "NEG"], f"X{i}") for i in range(4)]
cmp_.append(Inst("HA", ["X0", "NEG"], ["MAG0", "K1"], label="HA0"))
cmp_.append(Inst("HA", ["X1", "K1"], ["MAG1", "K2"], label="HA1"))
cmp_.append(Inst("HA", ["X2", "K2"], ["MAG2", "K3"], label="HA2"))
cmp_.append(Gate("XOR", ["X3", "K3"], "MAG3"))
sub("Complement", ["S0", "S1", "S2", "S3", "NEG"], ["MAG0", "MAG1", "MAG2", "MAG3"], cmp_,
    note="NEG = 0: MAG = S.   NEG = 1: MAG = S' + 1 (2's complement, Lab 3) so -5 = 1011 becomes 0101.")

# ---- Mini Project 2: BCD to seven-segment decoder, from truth table + K-maps (A = MSB, D = LSB)
dec = [
    Gate("AND", ["B", "D"], "BD"),
    Gate("AND", ["~B", "~D"], "nBnD"),
    Gate("AND", ["~C", "~D"], "nCnD"),
    Gate("AND", ["C", "D"], "CD"),
    Gate("AND", ["C", "~D"], "CnD"),
    Gate("AND", ["~B", "C"], "nBC"),
    Gate("AND", ["B", "~C", "D"], "BnCD"),
    Gate("AND", ["B", "~C"], "BnC"),
    Gate("AND", ["B", "~D"], "BnD"),
    Gate("OR", ["A", "C", "BD", "nBnD"], "seg_a"),
    Gate("OR", ["~B", "nCnD", "CD"], "seg_b"),
    Gate("OR", ["B", "~C", "D"], "seg_c"),
    Gate("OR", ["A", "CnD", "nBnD", "nBC", "BnCD"], "seg_d"),
    Gate("OR", ["nBnD", "CnD"], "seg_e"),
    Gate("OR", ["A", "nCnD", "BnC", "BnD"], "seg_f"),
    Gate("OR", ["A", "BnC", "nBC", "CnD"], "seg_g"),
]
sub("BCD7Seg", ["A", "B", "C", "D"], [f"seg_{x}" for x in "abcdefg"], dec,
    note="Mini Project 2: a = A+C+BD+B'D'  b = B'+C'D'+CD  c = B+C'+D  d = A+CD'+B'D'+B'C+BC'D  e = B'D'+CD'  f = A+C'D'+BC'+BD'  g = A+BC'+B'C+CD'")

# ---- display control: OR forces a segment on, AND (inhibit) forces it off (Lab 1)
dc = [Gate("OR", ["seg_a", "FAULT"], "out_a"),
      Gate("AND", ["seg_b", "~FAULT"], "out_b"),
      Gate("AND", ["seg_c", "~FAULT"], "out_c"),
      Gate("AND", ["seg_d", "~FAULT"], "out_d"),
      Gate("OR", ["seg_e", "FAULT"], "out_e"),
      Gate("OR", ["seg_f", "FAULT"], "out_f"),
      Gate("OR", ["seg_g", "FAULT"], "out_g"),
      Gate("AND", ["NEG", "~FAULT"], "sign_g")]
sub("DisplayControl", [f"seg_{x}" for x in "abcdefg"] + ["FAULT", "NEG"], [f"out_{x}" for x in "abcdefg"] + ["sign_g"], dc,
    note="FAULT = 1 shows F: segments a, e, f, g forced on (OR), b, c, d and the minus sign inhibited (AND with FAULT').")

ORDER = ["HA", "FA", "AddSub4", "PriorityEncoder", "ResultCheck", "Complement", "BCD7Seg", "DisplayControl"]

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
        out.append(comp("0", "Pin", (PIN_X, y), a("tristate", "false"), a("label", n)))
        PINLOC.setdefault(name, {})[n] = (PIN_X, y)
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
        ypos[e] = -(-(cursor - lo) // 10) * 10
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
                PINLOC.setdefault(name, {})[s["out_names"][n]] = q
                out.append(comp("0", "Pin", q, a("facing", "west"), a("output", "true"),
                                a("label", s["out_names"][n]), a("labelloc", "east")))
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

    def inst(name, first_in, label, nets, direct=()):
        """Place a subcircuit so that its first input port lands on first_in.
        nets: port label -> tunnel label.  Ports in `direct` get no tunnel (wired by hand).
        Returns the absolute position of every port."""
        g = GEOM[name]["ports"]
        p0 = SUBS[name]["inputs"][0]
        loc = (first_in[0] - g[p0][0], first_in[1] - g[p0][1])
        out.append(comp(f"__{name}", name, loc))
        pos = {p: (loc[0] + dx, loc[1] + dy) for p, (dx, dy) in g.items()}
        for p in SUBS[name]["inputs"]:
            if p in direct:
                continue
            q = pos[p]
            out.append(wire((q[0] - 30, q[1]), q))
            tun((q[0] - 30, q[1]), nets.get(p, p), "east")
        for p in SUBS[name]["outputs"]:
            q = pos[p]
            out.append(wire(q, (q[0] + 30, q[1])))
            tun((q[0] + 30, q[1]), nets.get(p, p), "west")
        return pos

    def switches(prefix, x, y0, ports):
        """Input pins 30 px apart wired straight to ports 20 px apart (no crossings)."""
        for i in range(10):
            pin = (x, y0 + 30 * i)
            out.append(comp("0", "Pin", pin, a("tristate", "false"), a("label", f"{prefix}{i}")))
            q = ports[f"I{i}"]
            xm = x + 40 + 10 * i
            out.append(wire(pin, (xm, pin[1])))
            out.append(wire((xm, pin[1]), (xm, q[1])))
            out.append(wire((xm, q[1]), q))

    def in_pin(p, label):
        out.append(comp("0", "Pin", p, a("tristate", "false"), a("label", label)))
        out.append(wire(p, (p[0] + 30, p[1])))
        tun((p[0] + 30, p[1]), label, "west")

    def led(p, net, color=None):
        out.append(wire((p[0] - 30, p[1]), p))
        tun((p[0] - 30, p[1]), net, "east")
        attrs = [a("label", net), a("labelloc", "east")]
        if color:
            attrs.append(a("color", color))
        out.append(comp("5", "LED", p, *attrs))

    def out_pin(p, net, label):
        out.append(wire((p[0] - 30, p[1]), p))
        tun((p[0] - 30, p[1]), net, "east")
        out.append(comp("0", "Pin", p, a("facing", "west"), a("output", "true"), a("label", label),
                        a("labelloc", "east")))

    def heading(p, s, sub_s=None):
        out.append(text(p, s, size=14, bold=True))
        if sub_s:
            out.append(text((p[0], p[1] + 18), sub_s, size=11))

    Wd = {n: -(-GEOM[n]["bounds"][2] // 10) * 10 for n in GEOM}
    XE = 220
    XL1 = XE + Wd["PriorityEncoder"] + 170
    XA = XL1 + 170
    XR = XA + Wd["AddSub4"] + 180
    XD = XR + max(Wd["ResultCheck"], Wd["Complement"]) + 220
    XC = XD + Wd["BCD7Seg"] + 260
    SX = XC + Wd["DisplayControl"] + 170
    out.append(text((SX // 2 + 60, 20), "Decimal Adder / Subtractor   (M = 0: A + B,   M = 1: A - B)", size=18, bold=True))

    # ---- stage 1: switches and priority encoders
    heading((160, 52), "STAGE 1: INPUT A + PRIORITY ENCODER")
    pa = inst("PriorityEncoder", (XE, 100), "ENC_A",
              {"Q0": "QA0", "Q1": "QA1", "Q2": "QA2", "Q3": "QA3", "V": "VA"}, direct=[f"I{i}" for i in range(10)])
    switches("A", 60, 100, pa)
    heading((160, 432), "INPUT B + PRIORITY ENCODER")
    pb = inst("PriorityEncoder", (XE, 480), "ENC_B",
              {"Q0": "QB0", "Q1": "QB1", "Q2": "QB2", "Q3": "QB3", "V": "VB"}, direct=[f"I{i}" for i in range(10)])
    switches("B", 60, 480, pb)
    heading((110, 830), "MODE", "M = 0 add,  M = 1 subtract")
    in_pin((60, 870), "M")

    heading((XL1, 70), "A in binary")
    for k, n in enumerate(["QA3", "QA2", "QA1", "QA0", "VA"]):
        led((XL1, 110 + 30 * k), n, color="#00c000" if n == "VA" else None)
    heading((XL1, 460), "B in binary")
    for k, n in enumerate(["QB3", "QB2", "QB1", "QB0", "VB"]):
        led((XL1, 490 + 30 * k), n, color="#00c000" if n == "VB" else None)

    # ---- stage 2: Lab 3 adder-subtractor
    heading((XA + 60, 52), "STAGE 2: ADD / SUBTRACT")
    inst("AddSub4", (XA, 100), "ADDSUB",
         {"A0": "QA0", "A1": "QA1", "A2": "QA2", "A3": "QA3", "B0": "QB0", "B1": "QB1", "B2": "QB2", "B3": "QB3"})
    heading((XA + 60, 460), "Result in binary")
    for k, n in enumerate(["C4", "S3", "S2", "S1", "S0"]):
        led((XA + 40, 490 + 30 * k), n, color="#ff8000")

    # ---- stage 3: sign / fault check and 2's complement
    heading((XR + 60, 52), "STAGE 3: CHECK + MAGNITUDE")
    inst("ResultCheck", (XR, 100), "CHECK", {})
    inst("Complement", (XR, 330), "COMPLEMENT", {})
    heading((XR + 60, 520), "Magnitude and flags")
    for k, n in enumerate(["MAG3", "MAG2", "MAG1", "MAG0"]):
        led((XR + 40, 550 + 30 * k), n, color="#ff8000")
    for k, n in enumerate(["NEG", "OV", "FAULT"]):
        led((XR + 40, 690 + 30 * k), n, color="#ff0000" if n != "NEG" else "#ff8000")

    # ---- stage 4: Mini Project 2 decoder and the display control
    heading((XD + 60, 52), "STAGE 4: BCD TO 7-SEGMENT")
    inst("BCD7Seg", (XD, 100), "BCD7SEG",
         {"A": "MAG3", "B": "MAG2", "C": "MAG1", "D": "MAG0", **{f"seg_{x}": f"SEG_{x}" for x in "abcdefg"}})
    heading((XC + 60, 52), "STAGE 5: DISPLAY CONTROL")
    inst("DisplayControl", (XC, 100), "DISPCTRL",
         {**{f"seg_{x}": f"SEG_{x}" for x in "abcdefg"}, **{f"out_{x}": f"DISP_{x}" for x in "abcdefg"},
          "sign_g": "SIGN_G"})
    heading((XC + 60, 460), "Segments sent to the displays")
    for k, x in enumerate("abcdefg"):
        out_pin((XC + 40, 490 + 30 * k), f"DISP_{x}", f"seg_{x}")
    out_pin((XC + 40, 490 + 30 * 7), "SIGN_G", "sign_g")

    heading((SX + 50, 330), "OUTPUT", "sign        digit")
    sx, sy = SX, 470
    out.append(comp("5", "7-Segment Display", (sx, sy)))
    out.append(wire((sx, sy), (sx, sy - 20)))
    out.append(wire((sx - 20, sy - 20), (sx, sy - 20)))
    tun((sx - 20, sy - 20), "SIGN_G", "east")
    mx, my = SX + 120, 470
    out.append(comp("5", "7-Segment Display", (mx, my)))
    top = [("g", 0), ("f", 10), ("a", 20), ("b", 30)]
    bot = [("e", 0), ("d", 10), ("c", 20)]
    for k, (x, dx) in enumerate(top):
        y = my - 20 - 20 * k
        tx = mx - 30 - 60 * (k % 2)
        out.append(wire((mx + dx, my), (mx + dx, y)))
        out.append(wire((tx, y), (mx + dx, y)))
        tun((tx, y), f"DISP_{x}", "east")
    for k, (x, dx) in enumerate(bot):
        y = my + 80 + 20 * k
        tx = mx - 30 - 60 * (k % 2)
        out.append(wire((mx + dx, my + 60), (mx + dx, y)))
        out.append(wire((tx, y), (mx + dx, y)))
        tun((tx, y), f"DISP_{x}", "east")
    return [o for o in out if o]


# --------------------------------------------------------------- file assembly
PINLOC = {}


def appearance(name):
    """Custom symbol (like the lab's HA/FA): a box with every pin named, pins 20 px apart."""
    s = SUBS[name]
    ins, outs = s["inputs"], [s["out_names"][o] for o in s["outputs"]]
    longest = max(len(n) for n in ins) + max(len(n) for n in outs)
    W = max(80, 10 * ((longest * 7 + 40) // 10 + 1), 10 * ((len(name) * 8 + 20) // 10 + 1))
    H = 20 * max(len(ins), len(outs)) + 30
    x0, y0 = 50, 50
    el = [f'<rect fill="#ffffff" height="{H}" stroke="#000000" stroke-width="2" width="{W}" x="{x0}" y="{y0}"/>',
          f'<text font-family="SansSerif" font-size="11" font-weight="bold" text-anchor="middle" '
          f'x="{x0 + W // 2}" y="{y0 + 14}">{escape(name)}</text>']
    for i, n in enumerate(ins):
        y = y0 + 30 + 20 * i
        px, py = PINLOC[name][n]
        el.append(f'<circ-port height="8" pin="{px},{py}" width="8" x="{x0 - 4}" y="{y - 4}"/>')
        el.append(f'<text font-family="SansSerif" font-size="10" text-anchor="start" x="{x0 + 5}" y="{y + 4}">{escape(n)}</text>')
    for j, n in enumerate(outs):
        y = y0 + 30 + 20 * j
        px, py = PINLOC[name][n]
        el.append(f'<circ-port height="10" pin="{px},{py}" width="10" x="{x0 + W - 5}" y="{y - 5}"/>')
        el.append(f'<text font-family="SansSerif" font-size="10" text-anchor="end" x="{x0 + W - 5}" y="{y + 4}">{escape(n)}</text>')
    el.append(f'<circ-anchor facing="east" height="6" width="6" x="{x0 + W - 3}" y="{y0 + 27}"/>')
    return "    <appear>\n" + "\n".join("      " + e for e in el) + "\n    </appear>\n"


def circuit_xml(name, body):
    app = appearance(name) if name in SUBS else ""
    return f'  <circuit name="{name}">\n    {a("circuit", name)}\n' + app + \
        "\n".join(body) + "\n  </circuit>"


def project(circuits, main="main"):
    head = f'''<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<project source="2.7.1" version="1.0">
  This file is intended to be loaded by Logisim (http://www.cburch.com/logisim/).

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
