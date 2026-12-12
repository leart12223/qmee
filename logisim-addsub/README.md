# Logisim decimal adder / subtractor

A combinational circuit that adds or subtracts two decimal digits (0–9) and shows the result on a sign display and a digit display. It uses only concepts from the course labs: the Lab 3 half adder, full adder and adder-subtractor, the Lecture 6 priority encoder, the Mini Project 2 BCD to 7-segment decoder, and Lab 1 gates.

- `addsub.circ`: the circuit, for Logisim 2.7.1. Its circuits are `main`, `HA`, `FA`, `AddSub4`, `PriorityEncoder`, `ResultCheck`, `Complement`, `BCD7Seg` and `DisplayControl`.
- `REPORT.md`: the design report, with the design process, block diagram, equations, test results and challenges.
- `tests/`: test-vector files for each circuit.
- `images/`: drawings of every sheet and of the eight example cases.
- `tools/`: the generator and the test harness.
  - `gen_circ.py` builds `addsub.circ` from gate netlists.
  - `make_vectors.py` writes the expected results from Python reference models.
  - `TestRunner.java` runs the vectors in Logisim's simulator.
  - `check_conn.py` checks the wiring.
  - `Render.java` draws the PNGs.

To regenerate and test everything (needs Java and Python 3), download Logisim 2.7.1:

```bash
curl -L -o logisim-generic-2.7.1.jar https://sourceforge.net/projects/circuit/files/2.7.x/2.7.1/logisim-generic-2.7.1.jar/download
```

Then run the tests:

```bash
tools/run_tests.sh logisim-generic-2.7.1.jar
```
