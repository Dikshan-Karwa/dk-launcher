package dk.launcher.mod.ui;

import dk.launcher.mod.hud.Hud;
import net.minecraft.client.gui.GuiGraphics;

/** Draws the crosshair chosen in the Crosshair mod's settings, in place of the game's. */
public final class Crosshair {
    private Crosshair() {
    }

    private static void bar(GuiGraphics graphics, int x1, int y1, int x2, int y2, int colour, boolean outline) {
        if (outline) {
            graphics.fill(x1 - 1, y1 - 1, x2 + 1, y2 + 1, 0xB0000000);
        }
        graphics.fill(x1, y1, x2, y2, colour);
    }

    public static void draw(GuiGraphics graphics) {
        int style = Hud.value("crosshair", "style");
        int colour = Hud.COLOURS[Math.floorMod(Hud.value("crosshair", "colour"), Hud.COLOURS.length)];
        int size = Hud.value("crosshair", "size");
        int gap = Hud.value("crosshair", "gap");
        int thick = Hud.value("crosshair", "thickness");
        boolean outline = Hud.flag("crosshair", "outline");
        int cx = graphics.guiWidth() / 2;
        int cy = graphics.guiHeight() / 2;
        int a = -(thick / 2);
        int b = a + thick;
        switch (style) {
            case 1 -> bar(graphics, cx + a, cy + a, cx + b + 1, cy + b + 1, colour, outline);
            case 2 -> {
                bar(graphics, cx - gap - size, cy + a, cx + gap + size + 1, cy + b, colour, outline);
                bar(graphics, cx + a, cy - gap - size, cx + b, cy + gap + size + 1, colour, outline);
            }
            case 3 -> {
                int r = size + gap + 1;
                Ui.ring(graphics, cx - r, cy - r, r * 2 + 1, r * 2 + 1, r, colour);
                bar(graphics, cx, cy, cx + 1, cy + 1, colour, false);
            }
            default -> {
                bar(graphics, cx - gap - size, cy + a, cx - gap, cy + b, colour, outline);
                bar(graphics, cx + gap + 1, cy + a, cx + gap + size + 1, cy + b, colour, outline);
                bar(graphics, cx + a, cy - gap - size, cx + b, cy - gap, colour, outline);
                bar(graphics, cx + a, cy + gap + 1, cx + b, cy + gap + size + 1, colour, outline);
            }
        }
    }
}
