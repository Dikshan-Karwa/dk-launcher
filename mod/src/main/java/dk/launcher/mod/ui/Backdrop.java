package dk.launcher.mod.ui;

import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.resources.Identifier;

/** Our picture behind the title screen and our own menus. */
public final class Backdrop {
    private static final Identifier PICTURE = Identifier.fromNamespaceAndPath("dklauncher", "textures/gui/title.png");

    private Backdrop() {
    }

    public static void draw(GuiGraphics graphics) {
        // Cover the window without stretching the 16:9 picture.
        float scale = Math.max(graphics.guiWidth() / 1280.0F, graphics.guiHeight() / 720.0F);
        int width = (int) Math.ceil(1280 * scale);
        int height = (int) Math.ceil(720 * scale);
        Gfx.picture(graphics, PICTURE, (graphics.guiWidth() - width) / 2,
                (graphics.guiHeight() - height) / 2, width, height, 0xFFFFFFFF);
    }
}
