import com.cburch.logisim.circuit.*;
import com.cburch.logisim.comp.*;
import com.cburch.logisim.data.*;
import com.cburch.logisim.file.*;
import com.cburch.logisim.instance.*;
import com.cburch.logisim.proj.Project;
import com.cburch.logisim.std.wiring.Pin;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.File;
import java.util.*;
import javax.imageio.ImageIO;

/** Render a circuit to PNG with Logisim's own drawing code.
 *  args: file.circ circuitName out.png scale [PIN=1,PIN=1,...] */
public class Render {
  public static void main(String[] a) throws Exception {
    LogisimFile file = new Loader(null).openLogisimFile(new File(a[0]));
    Project proj = new Project(file);
    Circuit circ = file.getCircuit(a[1]);
    double scale = Double.parseDouble(a[3]);
    CircuitState st = new CircuitState(proj, circ);
    Set<String> on = new HashSet<>();
    if (a.length > 4) on.addAll(Arrays.asList(a[4].split(",")));
    for (com.cburch.logisim.comp.Component c : circ.getNonWires())
      if (c.getFactory() instanceof Pin) {
        Instance p = ((InstanceComponent) c).getInstance();
        if (!Pin.FACTORY.isInputPin(p)) continue;
        String l = c.getAttributeSet().getValue(StdAttr.LABEL);
        InstanceState is = st.getInstanceState(p);
        Pin.FACTORY.setValue(is, on.contains(l + "=1") ? Value.TRUE : Value.FALSE);
        is.fireInvalidated();
      }
    st.getPropagator().propagate();
    BufferedImage tmp = new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB);
    Bounds b = circ.getBounds(tmp.getGraphics()).expand(20);
    int w = (int) Math.ceil(b.getWidth() * scale), h = (int) Math.ceil(b.getHeight() * scale);
    BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
    Graphics2D base = img.createGraphics();
    base.setColor(Color.WHITE); base.fillRect(0, 0, w, h);
    base.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
    base.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
    base.scale(scale, scale);
    base.translate(-b.getX(), -b.getY());
    Graphics g = base.create();
    ComponentDrawContext ctx = new ComponentDrawContext(new javax.swing.JPanel(), circ, st, base, g, false);
    circ.draw(ctx, null);
    ImageIO.write(img, "png", new File(a[2]));
    System.exit(0);
  }
}
