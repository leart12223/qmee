# Logisim decimal adder / subtractor

A combinational circuit that adds or subtracts two decimal digits (0–9) and shows the result on a sign display and a digit display. Every block is built from basic gates.

- `addsub.circ` — the circuit (open in Logisim-evolution 3.9+). Circuits: `main`, `PriorityEncoder10to4`, `AddSub5`, `FullAdder`, `ResultLogic`, `SevenSegDecoder`.
- `REPORT.md` — design report: reasoning, block diagram, equations, test results, challenges.
- `tests/` — test-vector files for each circuit (Logisim *Simulate → Test Vector* format).
- `images/` — renders of every sheet and of the eight example cases.
- `tools/` — the generator and the test harness:
  - `gen_circ.py` builds `addsub.circ` from gate netlists.
  - `make_vectors.py` writes the expected results from Python reference models.
  - `TestRunner.java` simulates the vectors with Logisim's engine.
  - `check_conn.py` checks the wiring.
  - `Render.java` draws the PNGs.

To regenerate and test everything (needs Java 21 and Python 3):

```bash
curl -LO https://github.com/logisim-evolution/logisim-evolution/releases/download/v3.9.0/logisim-evolution-3.9.0-all.jar
```

```bash
tools/run_tests.sh logisim-evolution-3.9.0-all.jar
```
