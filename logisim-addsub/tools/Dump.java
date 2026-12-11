import com.cburch.logisim.file.*;
import com.cburch.logisim.circuit.*;
import com.cburch.logisim.comp.*;
import com.cburch.logisim.data.*;
import com.cburch.logisim.instance.*;
import java.io.File;
public class Dump {
  public static void main(String[] a) throws Exception {
    Loader loader = new Loader(null);
    LogisimFile f = loader.openLogisimFile(new File(a[0]));
    for (Circuit c : f.getCircuits()) {
      System.out.println("CIRCUIT " + c.getName());
      for (Component comp : c.getNonWires()) {
        StringBuilder sb = new StringBuilder("COMP " + comp.getFactory().getName() + " " + comp.getLocation());
        Object lbl = null;
        try { lbl = comp.getAttributeSet().getValue(StdAttr.LABEL); } catch (Exception e) {}
        sb.append(" label=" + lbl + " bounds=" + comp.getBounds());
        int i = 0;
        for (EndData e : comp.getEnds()) {
          String tip = "";
          if (comp instanceof InstanceComponent) {
            java.lang.reflect.Method m = InstanceComponent.class.getDeclaredMethod("getPorts"); m.setAccessible(true); @SuppressWarnings("unchecked") java.util.List<Port> ps = (java.util.List<Port>) m.invoke(comp);
            if (i < ps.size()) { String t = ps.get(i).getToolTip()==null?"":ps.get(i).getToolTip().toString(); tip = t; }
          }
          sb.append(" | " + e.getLocation() + (e.isInput()?" in":"") + (e.isOutput()?" out":"") + " w=" + e.getWidth().getWidth() + " [" + tip + "]");
          i++;
        }
        System.out.println(sb);
      }
      for (Wire w : c.getWires()) System.out.println("WIRE " + w.getEnd0() + " " + w.getEnd1());
    }
    System.exit(0);
  }
}
