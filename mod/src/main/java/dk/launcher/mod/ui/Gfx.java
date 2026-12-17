package dk.launcher.mod.ui;

import java.util.function.Consumer;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.resources.Identifier;

/**
 * The drawing calls that differ between game versions. Older versions use their own copy of this
 * file: src/drawPose (1.21.2 to 1.21.5) and src/drawFlat (1.21 and 1.21.1).
 */
public final class Gfx {
    private Gfx() {
    }

    /** Draws this on top of the game's own HUD every frame. */
    public static void showHud(Consumer<GuiGraphics> hud) {
        HudElementRegistry.addLast(Identifier.fromNamespaceAndPath("dklauncher", "hud"),
                (graphics, delta) -> hud.accept(graphics));
    }

    /** Remembers where drawing happens and at what size; pop goes back to that. */
    public static void push(GuiGraphics graphics) {
        graphics.pose().pushMatrix();
    }

    public static void pop(GuiGraphics graphics) {
        graphics.pose().popMatrix();
    }

    /** Draws what follows from this point, this many times as large. */
    public static void place(GuiGraphics graphics, float x, float y, float scale) {
        graphics.pose().translate(x, y);
        graphics.pose().scale(scale, scale);
    }

    /** What is drawn until lower() covers everything drawn before it, item pictures included. */
    public static void raise(GuiGraphics graphics) {
        graphics.nextStratum();
    }

    public static void lower(GuiGraphics graphics) {
    }

    /** A whole picture stretched to this size. The colour's top byte fades it. */
    public static void picture(GuiGraphics graphics, Identifier picture, int x, int y, int width, int height, int colour) {
        graphics.blit(RenderPipelines.GUI_TEXTURED, picture, x, y, 0.0F, 0.0F, width, height, width, height, colour);
    }
}
