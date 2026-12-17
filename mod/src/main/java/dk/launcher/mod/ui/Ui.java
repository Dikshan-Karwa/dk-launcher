package dk.launcher.mod.ui;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.resources.Identifier;

/** Shared colours and drawing for our screens. */
public final class Ui {
    public static final int ACCENT = 0xFF3EE08F;
    public static final int ACCENT_DEEP = 0xFF19A86A;
    public static final int TEAL = 0xFF2BC4D9;
    public static final int TEXT = 0xFFF3F4F8;
    public static final int MUTED = 0xFF8E96AB;
    public static final int INK = 0xFF03230F;
    public static final int PANEL = 0xF00D0F14;
    public static final int PANEL_TOP = 0xF4161C29;
    public static final int PANEL_BOTTOM = 0xF40A0D14;
    public static final int RAIL = 0xF4090C12;
    public static final int CARD = 0xFF151B28;
    public static final int CARD_HOVER = 0xFF1E2636;
    public static final int BAR = 0xFF222A3B;
    public static final int LINE = 0x22FFFFFF;

    /** 5x7 letters D and K, one bit per block. */
    private static final int[] D = {0b11110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b11110};
    private static final int[] K = {0b10001, 0b10010, 0b10100, 0b11000, 0b10100, 0b10010, 0b10001};

    private static final Identifier BADGE = Identifier.fromNamespaceAndPath("dklauncher", "textures/gui/logo.png");

    private Ui() {
    }

    /** Our logo as a square picture. Not for the loading screen, where pictures are not ready yet. */
    public static void badge(GuiGraphics graphics, int left, int top, int size) {
        Gfx.picture(graphics, BADGE, left, top, size, size, 0xFFFFFFFF);
    }

    /** Between two colours, channel by channel. t is 0 to 1. */
    public static int mix(int from, int to, float t) {
        float f = net.minecraft.util.Mth.clamp(t, 0.0F, 1.0F);
        int a = (int) (((from >>> 24) & 255) + (((to >>> 24) & 255) - ((from >>> 24) & 255)) * f);
        int r = (int) (((from >> 16) & 255) + (((to >> 16) & 255) - ((from >> 16) & 255)) * f);
        int g = (int) (((from >> 8) & 255) + (((to >> 8) & 255) - ((from >> 8) & 255)) * f);
        int b = (int) ((from & 255) + ((to & 255) - (from & 255)) * f);
        return a << 24 | r << 16 | g << 8 | b;
    }

    /** The same colour, this much as opaque as before. */
    public static int fade(int colour, float factor) {
        int a = (int) (((colour >>> 24) & 255) * net.minecraft.util.Mth.clamp(factor, 0.0F, 1.0F));
        return a << 24 | (colour & 0xFFFFFF);
    }

    /** How far in the corner of a rounded rectangle this row starts. */
    private static int inset(int row, int radius) {
        double dy = radius - row - 0.5;
        return (int) Math.round(radius - Math.sqrt(Math.max(0.0, radius * radius - dy * dy)));
    }

    /** A rectangle with round corners, drawn row by row so see-through colours do not overlap. */
    public static void rounded(GuiGraphics graphics, int x, int y, int w, int h, int radius, int colour) {
        int r = Math.min(radius, Math.min(w, h) / 2);
        if (r <= 0) {
            graphics.fill(x, y, x + w, y + h, colour);
            return;
        }
        for (int i = 0; i < r; i++) {
            int in = inset(i, r);
            graphics.fill(x + in, y + i, x + w - in, y + i + 1, colour);
            graphics.fill(x + in, y + h - 1 - i, x + w - in, y + h - i, colour);
        }
        graphics.fill(x, y + r, x + w, y + h - r, colour);
    }

    /** A rounded rectangle that fades from one colour at the top to another at the bottom. */
    public static void roundedGradient(GuiGraphics graphics, int x, int y, int w, int h, int radius, int top, int bottom) {
        int r = Math.min(radius, Math.min(w, h) / 2);
        for (int i = 0; i < h; i++) {
            int in = i < r ? inset(i, r) : i >= h - r ? inset(h - 1 - i, r) : 0;
            graphics.fill(x + in, y + i, x + w - in, y + i + 1, mix(top, bottom, i / (float) Math.max(1, h - 1)));
        }
    }

    /** A thin outline that follows the rounded corners. */
    public static void ring(GuiGraphics graphics, int x, int y, int w, int h, int radius, int colour) {
        int r = Math.min(radius, Math.min(w, h) / 2);
        if (r <= 0) {
            graphics.fill(x, y, x + w, y + 1, colour);
            graphics.fill(x, y + h - 1, x + w, y + h, colour);
            graphics.fill(x, y + 1, x + 1, y + h - 1, colour);
            graphics.fill(x + w - 1, y + 1, x + w, y + h - 1, colour);
            return;
        }
        graphics.fill(x + inset(0, r), y, x + w - inset(0, r), y + 1, colour);
        graphics.fill(x + inset(0, r), y + h - 1, x + w - inset(0, r), y + h, colour);
        for (int i = 1; i < r; i++) {
            int in = inset(i, r);
            int run = Math.max(1, inset(i - 1, r) - in);
            graphics.fill(x + in, y + i, x + in + run, y + i + 1, colour);
            graphics.fill(x + w - in - run, y + i, x + w - in, y + i + 1, colour);
            graphics.fill(x + in, y + h - 1 - i, x + in + run, y + h - i, colour);
            graphics.fill(x + w - in - run, y + h - 1 - i, x + w - in, y + h - i, colour);
        }
        graphics.fill(x, y + r, x + 1, y + h - r, colour);
        graphics.fill(x + w - 1, y + r, x + w, y + h - r, colour);
    }

    /** Older name of rounded(), with the small corner. */
    public static void round(GuiGraphics graphics, int x, int y, int w, int h, int colour) {
        rounded(graphics, x, y, w, h, 3, colour);
    }

    public static boolean inside(double mouseX, double mouseY, int x, int y, int w, int h) {
        return mouseX >= x && mouseX < x + w && mouseY >= y && mouseY < y + h;
    }

    public static void centred(GuiGraphics graphics, Font font, String text, int centreX, int y, int colour) {
        graphics.drawString(font, text, centreX - font.width(text) / 2, y, colour, false);
    }

    /** Text this many times as large, with its top left corner at x, y. */
    public static void big(GuiGraphics graphics, Font font, String text, int x, int y, float scale, int colour) {
        Gfx.push(graphics);
        Gfx.place(graphics, x, y, scale);
        graphics.drawString(font, text, 0, 0, colour, false);
        Gfx.pop(graphics);
    }

    /** A rounded button for screens that handle their own clicks. */
    public static void chip(GuiGraphics graphics, Font font, String text, int x, int y, int w, int h,
            boolean selected, double mouseX, double mouseY) {
        boolean hover = inside(mouseX, mouseY, x, y, w, h);
        if (selected) {
            roundedGradient(graphics, x, y, w, h, 4, ACCENT, ACCENT_DEEP);
        } else {
            rounded(graphics, x, y, w, h, 4, hover ? CARD_HOVER : CARD);
            ring(graphics, x, y, w, h, 4, hover ? 0x44FFFFFF : LINE);
        }
        centred(graphics, font, text, x + w / 2, y + (h - 8) / 2, selected ? INK : TEXT);
    }

    /** A small on/off switch, 22 by 12. t is 0 for off, 1 for on, and anything between while it moves. */
    public static void toggle(GuiGraphics graphics, int x, int y, float t) {
        rounded(graphics, x, y, 22, 12, 6, mix(0xFF2A3144, ACCENT_DEEP, t));
        ring(graphics, x, y, 22, 12, 6, mix(0x22FFFFFF, fade(ACCENT, 0.8F), t));
        int knob = x + 2 + Math.round(10 * net.minecraft.util.Mth.clamp(t, 0.0F, 1.0F));
        rounded(graphics, knob, y + 2, 8, 8, 4, mix(0xFF9099B0, 0xFFFFFFFF, t));
    }

    /** The block letters "DK", 11 blocks wide and 7 high. */
    public static void logo(GuiGraphics graphics, int left, int top, int block, int alpha) {
        letter(graphics, D, left, top, block, alpha | (ACCENT & 0xFFFFFF));
        letter(graphics, K, left + block * 6, top, block, alpha | (TEXT & 0xFFFFFF));
    }

    private static void letter(GuiGraphics graphics, int[] rows, int left, int top, int block, int colour) {
        for (int row = 0; row < rows.length; row++) {
            for (int column = 0; column < 5; column++) {
                if ((rows[row] & (1 << (4 - column))) != 0) {
                    int x = left + column * block;
                    int y = top + row * block;
                    graphics.fill(x, y, x + block, y + block, colour);
                }
            }
        }
    }
}
