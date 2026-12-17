package dk.launcher.mod.hud;

import java.util.List;
import java.util.function.Function;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.world.item.Item;

/**
 * A module that is a few lines of text. A line may hold a label and a value split by a tab;
 * the labels are drawn dim and lined up, the values in the module's colour.
 */
final class TextModule extends HudModule {
    static final int LEFT = 9;
    static final int LINE = 11;

    private final Function<Minecraft, List<String>> lines;
    private final List<String> sampleLines;

    TextModule(String id, String name, Item icon, Category category, float x, float y, boolean on,
            Function<Minecraft, List<String>> lines, String... sample) {
        super(id, name, icon, category, x, y, on);
        this.lines = lines;
        this.sampleLines = List.of(sample);
    }

    private List<String> text(Minecraft client, boolean sample) {
        List<String> now = this.lines.apply(client);
        return now.isEmpty() && sample ? this.sampleLines : now;
    }

    private static int labelWidth(Minecraft client, List<String> shown) {
        int widest = 0;
        for (String line : shown) {
            int tab = line.indexOf('\t');
            if (tab >= 0) {
                widest = Math.max(widest, client.font.width(line.substring(0, tab)));
            }
        }
        return widest;
    }

    @Override
    public int width(Minecraft client, boolean sample) {
        List<String> shown = text(client, sample);
        int labels = labelWidth(client, shown);
        int widest = 0;
        for (String line : shown) {
            int tab = line.indexOf('\t');
            widest = Math.max(widest, tab < 0 ? client.font.width(line) : labels + 6 + client.font.width(line.substring(tab + 1)));
        }
        return widest == 0 ? 0 : widest + LEFT + 6;
    }

    @Override
    public int height(Minecraft client, boolean sample) {
        int count = text(client, sample).size();
        return count == 0 ? 0 : count * LINE + 7;
    }

    @Override
    public void draw(GuiGraphics graphics, Minecraft client, int colour, boolean background, boolean sample) {
        List<String> shown = text(client, sample);
        if (shown.isEmpty()) {
            return;
        }
        if (background) {
            Hud.panel(graphics, width(client, sample), height(client, sample), colour);
        }
        int labels = labelWidth(client, shown);
        int y = 4;
        for (String line : shown) {
            int tab = line.indexOf('\t');
            if (tab < 0) {
                graphics.drawString(client.font, line, LEFT, y, colour, true);
            } else {
                graphics.drawString(client.font, line.substring(0, tab), LEFT, y, 0xFF9AA2B8, true);
                graphics.drawString(client.font, line.substring(tab + 1), LEFT + labels + 6, y, colour, true);
            }
            y += LINE;
        }
    }
}
