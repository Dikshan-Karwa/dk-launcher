package dk.launcher.mod.hud;

import dk.launcher.mod.ui.Gfx;
import dk.launcher.mod.ui.Ui;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.world.item.Items;

/** Key caps for the movement keys and mouse buttons that light up, and fade out, as they are used. */
final class KeystrokesModule extends HudModule {
    private final float[] glow = new float[7];
    private long last = System.nanoTime();

    KeystrokesModule(float x, float y) {
        super("keystrokes", "Keystrokes", Items.STONE_BUTTON, Category.HUD, x, y, false);
        with(new Setting.Toggle("mouse", "Mouse buttons", true), new Setting.Toggle("cps", "Clicks per second", true),
                new Setting.Toggle("space", "Space bar", true));
    }

    @Override
    public int width(Minecraft client, boolean sample) {
        return 64;
    }

    @Override
    public int height(Minecraft client, boolean sample) {
        return 44 + (flag("mouse") ? 22 : 0) + (flag("space") ? 12 : 0) - (flag("mouse") || flag("space") ? 2 : 0);
    }

    @Override
    public void draw(GuiGraphics graphics, Minecraft client, int colour, boolean background, boolean sample) {
        long now = System.nanoTime();
        float step = Math.min(0.1F, (now - this.last) / 1.0e9F);
        this.last = now;
        KeyMapping[] keys = {client.options.keyUp, client.options.keyLeft, client.options.keyDown,
            client.options.keyRight, client.options.keyAttack, client.options.keyUse, client.options.keyJump};
        for (int i = 0; i < keys.length; i++) {
            float target = keys[i].isDown() ? 1.0F : 0.0F;
            this.glow[i] += (target - this.glow[i]) * Math.min(1.0F, step * (target > this.glow[i] ? 30.0F : 9.0F));
        }
        cap(graphics, client, "W", 22, 0, 20, 20, this.glow[0], colour, background, null);
        cap(graphics, client, "A", 0, 22, 20, 20, this.glow[1], colour, background, null);
        cap(graphics, client, "S", 22, 22, 20, 20, this.glow[2], colour, background, null);
        cap(graphics, client, "D", 44, 22, 20, 20, this.glow[3], colour, background, null);
        int y = 44;
        if (flag("mouse")) {
            cap(graphics, client, "LMB", 0, y, 31, 20, this.glow[4], colour, background,
                    flag("cps") ? Integer.toString(Stats.clicksPerSecond(true)) : null);
            cap(graphics, client, "RMB", 33, y, 31, 20, this.glow[5], colour, background,
                    flag("cps") ? Integer.toString(Stats.clicksPerSecond(false)) : null);
            y += 22;
        }
        if (flag("space")) {
            float t = this.glow[6];
            Ui.rounded(graphics, 0, y, 64, 10, 3, Ui.mix(background ? 0xA00E121B : 0x400E121B, Ui.fade(colour, 0.92F), t));
            Ui.ring(graphics, 0, y, 64, 10, 3, Ui.mix(Ui.LINE, 0x00000000, t));
            graphics.fill(20, y + 4, 44, y + 6, Ui.mix(0xFFB6BDD0, Ui.INK, t));
        }
    }

    private static void cap(GuiGraphics graphics, Minecraft client, String label, int x, int y, int w, int h,
            float lit, int colour, boolean background, String small) {
        Ui.rounded(graphics, x, y, w, h, 3, Ui.mix(background ? 0xA00E121B : 0x400E121B, Ui.fade(colour, 0.92F), lit));
        Ui.ring(graphics, x, y, w, h, 3, Ui.mix(Ui.LINE, 0x00000000, lit));
        int text = Ui.mix(0xFFE8ECF6, Ui.INK, lit);
        if (small == null) {
            graphics.drawString(client.font, label, x + (w - client.font.width(label)) / 2, y + 6, text, false);
            return;
        }
        graphics.drawString(client.font, label, x + (w - client.font.width(label)) / 2, y + 3, text, false);
        Gfx.push(graphics);
        Gfx.place(graphics, x + w / 2.0F - client.font.width(small) * 0.75F / 2.0F, y + 12, 0.75F);
        graphics.drawString(client.font, small, 0, 0, Ui.mix(0xFF8E96AB, Ui.INK, lit), false);
        Gfx.pop(graphics);
    }
}
