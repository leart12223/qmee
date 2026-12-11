# Decimal Adder / Subtractor with Seven-Segment Output — Design Report

**Circuit file:** `addsub.circ` (Logisim 2.7.1; also opens in Logisim-evolution)
**Function:** two decimal inputs A and B (0–9), selected by ten active-high switches each, and a mode bit M. M = 0 computes A + B, M = 1 computes A − B. A sign display and a digit display show the result. **F** appears on the digit display when either input is missing or the result is above 9.

![Main circuit, 3 − 8 = −5](images/main_3minus8.png)

---

## 1. Design process and reasoning

I split the system into four stages. Each stage has a clear input/output contract, so each can be built and tested on its own before integration:

| Stage | Subcircuit | Inputs | Outputs | Job |
|---|---|---|---|---|
| 1 | `PriorityEncoder10to4` (×2) | I0..I9 | Q3..Q0, V | pick the lowest active switch, report validity |
| 2 | `AddSub5` (uses 5 × `FullAdder`, each made of 2 × `HA`) | A3..A0, B3..B0, M | R4..R0 | 5-bit two's-complement add/subtract |
| 3 | `ResultLogic` | R4..R0, M, VA, VB | MAG3..MAG0, NEG, OV, FAULT, SIGN_G | sign, magnitude, range check, fault |
| 4 | `SevenSegDecoder` | D3..D0, F | seg_a..seg_g | digit 0–9 or the letter F |

The brief requires gates for the encoders and display decoders, with no pre-built encoders, decoders or look-up tables. I went further and built every subcircuit from basic gates, the full adder included. The only library parts used are pins, tunnels, LEDs, the two 7-segment displays and one constant 0.

### 1.1 Priority encoder (10 → 4)

Input 0 has the highest priority, so the encoder outputs the **lowest** active index. First a one-hot "selected" signal is formed for each input:

```
S_k = I_k · ¬I_(k−1) · … · ¬I_1 · ¬I_0        (k = 1..9; inverted inputs drawn as bubbles)
```

Only one S_k can be 1, so the binary code is a set of ORs:

```
Q0 = S1 + S3 + S5 + S7 + S9
Q1 = S2 + S3 + S6 + S7
Q2 = S4 + S5 + S6 + S7
Q3 = S8 + S9
V  = I0 + I1 + … + I9
```

With no switch on, Q = 0000 and V = 0, as required. If I0 is the selected input, Q is also 0000 but V = 1, which is why the validity bit is needed. This is a 2-level AND–OR design: easy to read and easy to check against the truth table.

### 1.2 Adder / subtractor

The largest sum is 9 + 9 = 18 and the most negative difference is 0 − 9 = −9. Neither fits in 4 bits, so the arithmetic is done in **5 bits** (warning note 2: "retain sufficient bits to detect 16–18").

```
B'_i = B_i ⊕ M          (i = 0..3, B'_4 = 0 ⊕ M = M)
R    = A + B' + M       (carry-in = M)
```

With M = 1 this is A + ¬B + 1 = A − B in two's complement. With M = 0 it is a plain unsigned sum. Five full adders form a ripple-carry chain. Each full adder is two half adders plus an OR gate (S = A⊕B⊕Cin, Cout = AB + Cin(A⊕B)), the same construction as in the earlier lab. Bit 4 of A comes from a constant 0. The final carry C5 is shown on an LED for information only.

### 1.3 Sign, magnitude and fault logic

R4 means different things in the two modes. In add mode it is the "16" bit of an unsigned 0–18 result. In subtract mode it is the sign bit. So:

```
NEG    = M · R4                                  (only a subtraction can be negative)
OV     = ¬M · (R4 + R3·(R2 + R1))               (sum ≥ 10: 16–18, or 10–15)
FAULT  = ¬VA + ¬VB + OV                          (missing input or result > 9)
SIGN_G = NEG · ¬FAULT                            (sign display stays blank on a fault)
MAG    = NEG ? (−R mod 16) : R
```

The magnitude uses a conditional two's-complement negate: X_i = R_i ⊕ NEG, then +NEG through a 4-bit half-adder chain (MAG_i = X_i ⊕ K_i, K_(i+1) = X_i · K_i, K_0 = NEG). Taking only the low 4 bits is safe because |R| ≤ 9 whenever the result is shown.

Overflow is gated with ¬M because a subtraction can never exceed 9. Without that gate, a negative result such as −1 = 11111 would trip the R3·(R2+R1) term.

### 1.4 Seven-segment decoder

Segment equations for BCD digits 0–9 were minimised with Karnaugh maps. Inputs 10–15 are don't-cares, because they only occur together with FAULT (D = D3, C = D2, B = D1, A = D0):

```
a = D + B + CA + C'A'          b = C' + B'A' + BA          c = C + B' + A
d = D + C'A' + BA' + C'B + CB'A                             e = C'A' + BA'
f = D + B'A' + CB' + CA'       g = D + CB' + C'B + BA'
```

The letter F lights segments a, e, f and g. So F is ORed into those four, and ¬F is ANDed into the product terms of b, c and d:

```
a = … + F    e = … + F    f = … + F    g = … + F
b = ¬F·C' + ¬F·B'A' + ¬F·BA     (c and d likewise)
```

The sign display drives only segment g, from SIGN_G.

---

## 2. Block diagram

```mermaid
flowchart LR
  subgraph IN[Inputs]
    SA["A0..A9 switches"]
    SB["B0..B9 switches"]
    M["M (mode)"]
  end
  SA --> EA["Priority encoder A<br/>10→4 + VA"]
  SB --> EB["Priority encoder B<br/>10→4 + VB"]
  EA -- "QA3..QA0" --> AS["5-bit adder/subtractor<br/>R = A + (B⊕M) + M"]
  EB -- "QB3..QB0" --> AS
  M --> AS
  AS -- "R4..R0" --> RL["Result logic<br/>NEG, OV, FAULT, |R|"]
  M --> RL
  EA -- VA --> RL
  EB -- VB --> RL
  RL -- "MAG3..MAG0, FAULT" --> DEC["7-segment decoder<br/>0–9 or F"]
  DEC -- "a..g" --> D2[["Digit display"]]
  RL -- "SIGN_G" --> D1[["Sign display (g only)"]]
```

Plain-text version:

```
A0..A9 ─► [Priority encoder A] ─ QA3..0, VA ─┐
B0..B9 ─► [Priority encoder B] ─ QB3..0, VB ─┤
M ───────────────────────────────────────────┤
                                             ▼
                  [5-bit adder/subtractor] ─ R4..R0 ─► [Result logic] (+ M, VA, VB)
                                                            │            │
                                              MAG3..0, FAULT│            │SIGN_G
                                                            ▼            ▼
                                                [7-seg decoder]     SIGN display (g)
                                                            │
                                                            ▼ a..g
                                                     DIGIT display
```

In the Logisim file the main sheet shows the same stages from left to right. Labelled tunnels connect them, and LEDs show every intermediate value: QA/QB with VA/VB, R4..R0 with C5, MAG3..MAG0 with NEG/OV/FAULT. Output pins show the decoded segment bits.

## 3. Subcircuits

| | |
|---|---|
| ![Priority encoder](images/PriorityEncoder10to4.png) | ![Adder/subtractor](images/AddSub5.png) |
| ![Result logic](images/ResultLogic.png) | ![Seven-segment decoder](images/SevenSegDecoder.png) |

| ![Half adder](images/HA.png) | ![Full adder](images/FullAdder.png) |
|---|---|

---

## 4. Testing and validation

Testing followed warning note 4: each subcircuit first, then the whole system. Expected outputs come from Python reference models (`tools/make_vectors.py`) that are written independently of the netlists. The vectors are run against `addsub.circ` with the simulator inside Logisim 2.7.1 itself (`tools/TestRunner.java`). A static wiring check (`tools/check_conn.py`) confirms that every component port is connected and every tunnel label has a partner.

| Circuit | Vectors | Coverage | Result |
|---|---|---|---|
| `HA` | 4 | exhaustive | 4 / 4 pass |
| `FullAdder` | 8 | exhaustive | 8 / 8 pass |
| `PriorityEncoder10to4` | 1024 | **all** 2¹⁰ switch patterns (priority, multiple inputs, none) | 1024 / 1024 pass |
| `AddSub5` | 512 | all 4-bit A, B × both modes | 512 / 512 pass |
| `ResultLogic` | 256 | all R × M × VA × VB | 256 / 256 pass |
| `SevenSegDecoder` | 26 | digits 0–9, F forced for all 16 codes | 26 / 26 pass |
| `main` (whole system) | 844 | every (A, B, M) with one or no switch (242), 600 random multi-switch patterns, all-switches-on | 844 / 844 pass |

As a sanity check on the test harness, one expected bit in a copy of the system vectors was flipped on purpose. The runner reported exactly that row as a failure.

### Required display cases (Figure 1 of the brief)

| Case | Inputs | Binary R | Display |
|---|---|---|---|
| 4 + 3 | A4, B3, M=0 | 00111 | ` 7` |
| 3 − 8 | A3, B8, M=1 | 11011 | `-5` |
| 8 + 7 | A8, B7, M=0 | 01111 (OV) | ` F` |
| 6 − 6 | A6, B6, M=1 | 00000 | ` 0` |
| priority | A2 + A7, B3, M=0 | 00101 | ` 5` |
| 9 + 9 | A9, B9, M=0 | 10010 (OV) | ` F` |
| 0 − 9 | A0, B9, M=1 | 10111 | `-9` |
| missing A | (none), B0 | — (VA=0) | ` F` |

Rendered from the simulated circuit (same order, left to right, top to bottom):

![Figure 1 cases](images/figure1_cases.png)

---

## 5. Challenges and how they were addressed

1. **Sums of 16–18 looked like small numbers in 4 bits.** 9 + 9 = 18 = 1 0010₂ would wrap to 2. Widening the datapath to 5 bits keeps the "16" bit, and the range check uses it (OV includes R4).
2. **One bit, two meanings.** In 5-bit two's complement, R4 is a sign bit when subtracting but a magnitude bit when adding. Gating with M (NEG = M·R4, OV = ¬M·…) resolves this. Without the ¬M gate, the R3·(R2+R1) overflow term would fire on negative results such as −1 = 11111. Exhaustive testing of every R × M combination in `ResultLogic` confirms the gated version.
3. **"0" versus "no input".** Both give encoder output 0000. The validity bit V keeps them apart, and FAULT uses ¬VA + ¬VB.
4. **Showing a magnitude, not a two's-complement code.** A conditional negate (XOR with NEG, then add NEG) turns −5 = 11011 into 0101 for the decoder, using only gates.
5. **Letter F without a second decoder.** Instead of a separate "F" path and a multiplexer, FAULT is folded into the segment equations: ORed into a/e/f/g, ANDed (inverted) into b/c/d. That costs only a few extra gate inputs.
6. **Version differences.** The first version targeted Logisim-evolution and showed broken connections in Logisim 2.7.1, because the two versions place subcircuit pins differently. The final file gives every subcircuit its own symbol, with named pins 20 px apart, so its pins sit in the same place in both versions. It was tested in 2.7.1. Input pins are also set to non-tristate so they start at 0 rather than floating.
7. **Keeping a large gate-level design readable and correct.** Every gate-level sheet uses the same layout: input rails on the left, gates in columns by logic level, and outputs on the right. Joints are drawn only where a wire really connects. The main sheet uses named tunnels so the four stages read left to right like the block diagram.

---

## 6. How to use the circuit

1. Open `addsub.circ` in **Logisim 2.7.1**. Logisim-evolution also works: it shows a one-time notice about the older file format, and you just click OK.
2. Choose the Poke tool and click the switches A0..A9 and B0..B9. Several may be on at once: the lowest one wins. Set M to 0 to add or 1 to subtract.
3. Read the result on the two displays. The LEDs show the binary value at each stage.
4. Optional: Logisim 2.7.1 has no test-vector window, but in Logisim-evolution you can open *Simulate → Test Vector* on the `main` circuit and load `tests/main.txt` to replay all 844 system checks. Each subcircuit has a matching file in `tests/`.
