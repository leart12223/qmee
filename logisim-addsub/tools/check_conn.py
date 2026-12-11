#!/usr/bin/env python3
"""Static check of a .circ via Logisim's own loader: every component port must touch a
wire end or another port, every wire end must touch something, every tunnel label must
appear at least twice."""
import re, subprocess, sys, collections, os
jar, circ = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
txt = subprocess.run(["java", "-cp", f"{jar}{os.pathsep}{here}", "Dump", circ], capture_output=True, text=True).stdout
circs = collections.OrderedDict(); cur = None
for line in txt.splitlines():
    if line.startswith("CIRCUIT"):
        cur = circs.setdefault(line.split()[1], {"ends": [], "wires": [], "tunnels": []})
    elif line.startswith("COMP"):
        name = line.split()[1] if not line.startswith("COMP 7-Seg") else "7seg"
        m = re.match(r"COMP (.+?) \((-?\d+),(-?\d+)\) label=(\S*)", line)
        name = m.group(1)
        for pm in re.finditer(r"\| \((-?\d+),(-?\d+)\)[^\[]*\[([^\]]*)\]", line):
            cur["ends"].append(((int(pm.group(1)), int(pm.group(2))), name, pm.group(3)))
        if name == "Tunnel":
            cur["tunnels"].append(m.group(4))
    elif line.startswith("WIRE"):
        pts = [tuple(map(int, p)) for p in re.findall(r"\((-?\d+),(-?\d+)\)", line)]
        cur["wires"].append(pts)
bad = 0
for cname, c in circs.items():
    wend = collections.Counter(p for w in c["wires"] for p in w)
    eloc = collections.Counter(e[0] for e in c["ends"])
    unconnected = [e for e in c["ends"] if wend[e[0]] == 0 and eloc[e[0]] < 2]
    # tolerated: unused 7-seg segments, unused carry-out
    unconnected = [e for e in unconnected if not (e[1] == "7-Segment Display")]
    dangling = [p for p, k in wend.items() if k == 1 and eloc[p] == 0]
    tc = collections.Counter(c["tunnels"])
    lonely = [t for t, k in tc.items() if k < 2]
    print(f"{cname}: {len(c['ends'])} ports, {len(c['wires'])} wires, unconnected={unconnected} dangling={dangling} lonely_tunnels={lonely}")
    bad += len(unconnected) + len(dangling) + len(lonely)
sys.exit(1 if bad else 0)
