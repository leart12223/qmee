# Decimal Adder / Subtractor with Seven-Segment Output: Design Report

**Circuit file:** `addsub.circ` (made for Logisim 2.7.1)

**Function:** two decimal inputs, A and B (0 to 9), are each chosen by ten active-high switches. A mode switch M selects the operation: M = 0 gives A + B, and M = 1 gives A − B. The result appears on two seven-segment displays: a sign display, where only segment g lights for a negative result, and a digit display showing the magnitude. The digit display shows **F** when an input is missing or the result is greater than 9. On a fault the sign display stays blank.

![Main circuit, 3 − 8 = −5](images/main_3minus8.png)

---

## 1. Design process

The system is split into small subcircuits. Each one uses a technique from the lab manuals (and, for the encoder, Lecture 6), and each is built and tested on its own before going into `main`. The only built-in parts are those the labs use as well: input and output pins, tunnels, LEDs (probes), the 7-segment displays, and AND/OR/XOR gates, with the gates' *negate input* option giving inverted inputs. No built-in encoders, decoders, adders, comparators or look-up tables are used.

| # | Subcircuit | Built from | Concept taken from |
|---|---|---|---|
| 1 | `PriorityEncoder` (×2) | AND gates with inverted inputs, OR gates | Lecture 6 priority encoder with valid bit V; the 8-to-4 OR encoder from the lab files |
| 2 | `HA` | 1 XOR + 1 AND | Lab 3, half adder |
| 2 | `FA` | 2 × HA + OR | Lab 3, full adder made from two half adders |
| 2 | `AddSub4` | 4 XOR (B ⊕ M) + 4 FA, M into the carry-in | Lab 3, 4-bit adder-subtractor |
| 3 | `ResultCheck` | AND / OR with inverted inputs | Lab 3 carry rule for subtraction; Lab 1 gates |
| 3 | `Complement` | 4 XOR + 3 HA + 1 XOR | Lab 3 two's complement and HA chain (like the decrementer) |
| 4 | `BCD7Seg` | AND / OR with inverted inputs | Mini Project 2, BCD to 7-segment decoder from K-maps |
| 5 | `DisplayControl` | AND / OR with inverted inputs | Lab 1, using an AND gate to block (inhibit) a signal |

### 1.1 Priority encoder (10 to 4, Lecture 6)

Input 0 has the highest priority, so the encoder outputs the **lowest** active input. First, each input gets a "this one wins" signal P_k. Input k wins when it is 1 and every input below it is 0:

```
P0  = I0
P_k = I_k · I_(k−1)' · … · I_1' · I_0'      (k = 1..9, inverted inputs drawn as bubbles)
```

Only one P_k can be 1 at a time, so the binary output is a set of OR gates, as in the 8-to-4 encoder from the lab:

```
Q0 = P1 + P3 + P5 + P7 + P9
Q1 = P2 + P3 + P6 + P7
Q2 = P4 + P5 + P6 + P7
Q3 = P8 + P9
V  = I0 + I1 + … + I9            (valid bit: 1 when any switch is on)
```

With no switch on, every P_k is 0, so the output is 0000 with V = 0, as the brief requires.

### 1.2 Adder-subtractor (Lab 3)

This is the Lab 3 circuit unchanged. Each B bit passes through an XOR gate with M, which inverts B when M = 1. M also feeds the carry-in of the first full adder, so A − B is computed as A + B' + 1 (two's complement). Each full adder is two half adders plus an OR gate, as in Lab 3.

Outputs: S3..S0 and the carry-out C4.

### 1.3 Result check (sign, overflow, fault)

**Negative result:** the Lab 3 manual gives the rule. During subtraction, carry = 1 means A ≥ B; carry = 0 means A < B and the result is negative, in two's complement:

```
NEG = M · C4'
```

**Result above 9 (addition only):** the largest sum is 9 + 9 = 18. It is above 9 when C4 = 1 (16 to 18), or when S3 = 1 together with S2 or S1 (1010 to 1111 = 10 to 15). Subtraction can never go above 9, so the check applies only when M = 0:

```
OV = M' · ( C4 + S3 · (S2 + S1) )
```

**Fault:** a missing input or an out-of-range result:

```
FAULT = VA' + VB' + OV
```

### 1.4 Magnitude (two's complement back to positive)

For a negative result, S holds the two's complement of the magnitude, so taking the two's complement again recovers it. When NEG = 1, each bit is inverted with an XOR gate (the same trick as B ⊕ M in Lab 3), then 1 is added through a chain of half adders (the HA chain used for the Lab 3 decrementer). When NEG = 0, the XORs pass S unchanged and nothing is added.

```
X_i = S_i ⊕ NEG
MAG = X + NEG      (HA0, HA1, HA2, and an XOR for the top bit)
```

Example: 3 − 8 gives S = 1011 (−5). Inverting gives 0100, adding 1 gives **0101 = 5**.

### 1.5 BCD to 7-segment decoder (Mini Project 2)

Inputs A, B, C, D, with **A as the MSB** (A = MAG3, D = MAG0), the same naming as Mini Project 2. The truth table covers digits 0 to 9; codes 10 to 15 are don't-cares in the K-maps. Simplified equations:

```
a = A + C + BD + B'D'
b = B' + C'D' + CD
c = B + C' + D
d = A + CD' + B'D' + B'C + BC'D
e = B'D' + CD'
f = A + C'D' + BC' + BD'
g = A + BC' + B'C + CD'
```

Shared product terms (such as B'D' and CD') are made once and reused, which keeps the gate count small.

### 1.6 Display control (showing F, and the sign)

The letter **F** lights segments a, e, f and g, and turns off b, c and d. So when FAULT = 1:

```
out_a = a + FAULT     out_b = b · FAULT'     out_c = c · FAULT'     out_d = d · FAULT'
out_e = e + FAULT     out_f = f + FAULT      out_g = g + FAULT
sign_g = NEG · FAULT'
```

The AND gates with an inverted FAULT input use the Lab 1 idea of an AND gate inhibiting a signal. The sign display uses only its g segment; its other segments are left unconnected, so they stay off. Because the sign is ANDed with FAULT', the sign display stays blank on a fault.

---

## 2. Block diagram

```
 A0..A9 ──► [PriorityEncoder A] ──QA3..QA0──┐                 ┌──► LEDs (A in binary, VA)
                     └──VA──────────────────┼───────────┐     │
 B0..B9 ──► [PriorityEncoder B] ──QB3..QB0──┤           │     ├──► LEDs (B in binary, VB)
                     └──VB──────────────────┼────────┐  │     │
 M ─────────────────────────────┬───────────┤        │  │
                                ▼           ▼        ▼  ▼
                          [AddSub4] ──S3..S0, C4──► [ResultCheck] ──NEG, OV, FAULT──► LEDs
                         (4 × FA, FA = 2 × HA + OR)      │ NEG            │ FAULT
                                │ S3..S0                 ▼                │
                                └──────────────────► [Complement] ─MAG3..0─┼──► LEDs (magnitude)
                                                         │                 │
                                                         ▼                 │
                                                     [BCD7Seg]             │
                                                         │ seg_a..g        │
                                                         ▼                 ▼
                                                   [DisplayControl] ◄── FAULT, NEG
                                                     │ out_a..g     │ sign_g
                                                     ▼              ▼
                                              digit display    sign display (segment g)
```

---

## 3. Subcircuit drawings

| Subcircuit | Image |
|---|---|
| Half adder | ![HA](images/HA.png) |
| Full adder | ![FA](images/FA.png) |
| 4-bit adder-subtractor | ![AddSub4](images/AddSub4.png) |
| Priority encoder | ![PriorityEncoder](images/PriorityEncoder.png) |
| Result check | ![ResultCheck](images/ResultCheck.png) |
| Complement (magnitude) | ![Complement](images/Complement.png) |
| BCD to 7-segment | ![BCD7Seg](images/BCD7Seg.png) |
| Display control | ![DisplayControl](images/DisplayControl.png) |

---

## 4. Testing and validation

Each subcircuit was tested on its own first, then the whole system. Expected outputs were computed by a separate Python model of the specification (`tools/make_vectors.py`), not taken from the circuit, and every vector was run through Logisim 2.7.1's own simulator (`tools/TestRunner.java`). A wiring check (`tools/check_conn.py`) confirmed that every circuit has no unconnected ports, no loose wires and no tunnel without a partner.

| Circuit | Vectors | Coverage | Result |
|---|---|---|---|
| HA | 4 | all input combinations | 4 / 4 pass |
| FA | 8 | all input combinations | 8 / 8 pass |
| AddSub4 | 512 | all A, B (0–15) and M | 512 / 512 pass |
| PriorityEncoder | 1024 | all 2¹⁰ switch patterns | 1024 / 1024 pass |
| ResultCheck | 128 | all S3–S1, C4, M, VA, VB combinations | 128 / 128 pass |
| Complement | 32 | all S and NEG | 32 / 32 pass |
| BCD7Seg | 10 | digits 0–9 | 10 / 10 pass |
| DisplayControl | 512 | all segment, FAULT and NEG combinations | 512 / 512 pass |
| main (whole system) | 844 | every single-switch and no-switch case for A, B and M (242); 600 random multi-switch cases; all switches on | 844 / 844 pass |
| **Total** | **3,074** | | **all pass** |

### Required display cases (Figure 1 of the brief)

| Case | A | B | M | Sign display | Digit display |
|---|---|---|---|---|---|
| 4 + 3 | 4 | 3 | 0 | blank | 7 |
| 3 − 8 | 3 | 8 | 1 | − | 5 |
| 8 + 7 | 8 | 7 | 0 | blank | F |
| 6 − 6 | 6 | 6 | 1 | blank | 0 |
| A2 & A7 on, B3 | 2 (priority) | 3 | 0 | blank | 5 |
| 9 + 9 | 9 | 9 | 0 | blank | F |
| 0 − 9 | 0 | 9 | 1 | − | 9 |
| A none, B0 | none | 0 | 0 | blank | F |

![The eight required cases](images/figure1_cases.png)

---

## 5. Challenges

- **Working out when the result is negative.** A 4-bit result like 1011 could mean 11 or −5. The Lab 3 rule settles it: in subtraction, carry-out 0 means A < B. So NEG = M·C4', and no extra comparator is needed.
- **Detecting results above 9.** A sum can reach 18, which needs five bits. Instead of widening the adder, C4 itself marks 16 to 18, and S3·(S2 + S1) marks 10 to 15. The check is gated with M' because subtraction can never exceed 9.
- **Turning a negative result into a magnitude.** I reused two Lab 3 ideas, XOR as a controlled inverter and a half-adder chain to add 1, rather than adding a new kind of block.
- **Showing F without changing the decoder.** The Mini Project 2 decoder is kept as it is. A separate DisplayControl stage forces segments on with OR and blocks them with AND, which keeps each block simple and testable.
- **Invalid inputs.** With no switch on, the encoder still outputs 0000, so the adder produces a number. FAULT (from VA' and VB') makes sure that number is never shown, and it also blanks the sign.
- **Wiring problems between Logisim versions.** An earlier version was saved for Logisim-evolution, and in Logisim 2.7.1 its subcircuit pins landed in different places, so many connections appeared to be missing. The circuit is now made for 2.7.1, with a fixed custom appearance on every subcircuit (Lab 3, *Edit Circuit Appearance*), so pin positions cannot shift. Input pins are set to two-state so they start at 0 instead of "x".

---

## 6. How to use the circuit

1. Open `addsub.circ` in Logisim 2.7.1 (*File → Open*).
2. Choose the hand (poke) tool and click the switches: one of A0–A9, one of B0–B9, and M (0 = add, 1 = subtract).
3. Read the result on the two displays on the right. The LEDs show each stage: A and B in binary with VA and VB, the raw adder result (C4, S3–S0), the magnitude, and the NEG, OV and FAULT flags.
4. Double-click a subcircuit in the explorer pane (or right-click a block and choose *View*) to see its gates.
