import com.cburch.logisim.circuit.*;
import com.cburch.logisim.comp.*;
import com.cburch.logisim.data.*;
import com.cburch.logisim.file.*;
import com.cburch.logisim.instance.*;
import com.cburch.logisim.proj.Project;
import com.cburch.logisim.std.wiring.Pin;
import java.io.*;
import java.util.*;

/** Runs a test-vector file against a circuit with Logisim's own simulator
 *  (inputs are driven, the circuit is propagated, outputs are compared).
 *  Vector format: first line = pin labels, then rows of 0/1/x (x = don't care). */
public class TestRunner {
  public static void main(String[] args) throws Exception {
    Loader loader = new Loader(null);
    LogisimFile file = loader.openLogisimFile(new File(args[0]));
    Project proj = new Project(file);
    Circuit circ = file.getCircuit(args[1]);
    Map<String, Instance> pins = new HashMap<>();
    for (Component c : circ.getNonWires())
      if (c.getFactory() instanceof Pin) {
        Object l = c.getAttributeSet().getValue(StdAttr.LABEL);
        pins.put(l.toString(), ((InstanceComponent) c).getInstance());
      }
    BufferedReader br = new BufferedReader(new FileReader(args[2]));
    String[] head = br.readLine().trim().split("\\s+");
    for (String h : head) if (!pins.containsKey(h)) throw new RuntimeException("no pin " + h);
    CircuitState st = new CircuitState(proj, circ);
    String line; int n = 0, fail = 0;
    while ((line = br.readLine()) != null) {
      line = line.trim();
      if (line.isEmpty() || line.startsWith("#")) continue;
      String[] v = line.split("\\s+");
      for (int i = 0; i < head.length; i++) {
        Instance p = pins.get(head[i]);
        if (Pin.FACTORY.isInputPin(p))
          { InstanceState is = st.getInstanceState(p); Pin.FACTORY.setValue(is, v[i].equals("1") ? Value.TRUE : Value.FALSE); is.fireInvalidated(); }
      }
      st.getPropagator().propagate();
      n++;
      StringBuilder err = new StringBuilder();
      for (int i = 0; i < head.length; i++) {
        Instance p = pins.get(head[i]);
        if (Pin.FACTORY.isInputPin(p) || v[i].equals("x")) continue;
        Value got = Pin.FACTORY.getValue(st.getInstanceState(p));
        String gs = got.toString();
        if (!gs.equals(v[i])) err.append(" " + head[i] + "=" + gs + "(exp " + v[i] + ")");
      }
      if (err.length() > 0) {
        fail++;
        if (fail <= 10) System.out.println("FAIL row " + n + ": " + line + "  ->" + err);
      }
    }
    System.out.println(args[1] + ": " + (n - fail) + "/" + n + " vectors passed");
    System.exit(fail == 0 ? 0 : 1);
  }
}
