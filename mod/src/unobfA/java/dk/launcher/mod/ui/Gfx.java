package dk.launcher.mod.ui;

import java.util.function.Consumer;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.resources.Identifier;

/**
 * The drawing calls that differ between game versions. This copy is for Minecraft 26.1 to 26.3, which draws
 * through "extract" calls on a GuiGraphicsExtractor.
 */
public final class Gfx {
    private Gfx() {
    }

    /** Draws this on top of the game's own HUD every frame. */
    public static void showHud(Consumer<GuiGraphicsExtractor> hud) {
        HudElementRegistry.addLast(Identifier.fromNamespaceAndPath("dklauncher", "hud"), (graphics, tickCounter) -> hud.accept(graphics));
    }

    /** Remembers where drawing happens and at what size; pop goes back to that. */
    public static void push(GuiGraphicsExtractor graphics) {
        graphics.pose().pushMatrix();
    }

    public static void pop(GuiGraphicsExtractor graphics) {
        graphics.pose().popMatrix();
    }

    /** Draws what follows from this point, this many times as large. */
    public static void place(GuiGraphicsExtractor graphics, float x, float y, float scale) {
        graphics.pose().translate(x, y);
        graphics.pose().scale(scale, scale);
    }

    /** What is drawn until lower() covers everything drawn before it, item pictures included. */
    public static void raise(GuiGraphicsExtractor graphics) {
        graphics.nextStratum();
    }

    public static void lower(GuiGraphicsExtractor graphics) {
    }

    /** A whole picture stretched to this size. The colour's top byte fades it. */
    public static void picture(GuiGraphicsExtractor graphics, Identifier picture, int x, int y, int width, int height, int colour) {
        graphics.blit(RenderPipelines.GUI_TEXTURED, picture, x, y, 0.0F, 0.0F, width, height, width, height, colour);
    }
}
