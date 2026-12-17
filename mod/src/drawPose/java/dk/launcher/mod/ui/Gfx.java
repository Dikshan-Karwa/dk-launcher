package dk.launcher.mod.ui;

import java.util.function.Consumer;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.resources.ResourceLocation;

/** The drawing calls of 1.21.2 to 1.21.5. See src/main for what each one is for. */
public final class Gfx {
    private Gfx() {
    }

    public static void showHud(Consumer<GuiGraphics> hud) {
        HudRenderCallback.EVENT.register((graphics, delta) -> hud.accept(graphics));
    }

    public static void push(GuiGraphics graphics) {
        graphics.pose().pushPose();
    }

    public static void pop(GuiGraphics graphics) {
        graphics.pose().popPose();
    }

    public static void place(GuiGraphics graphics, float x, float y, float scale) {
        graphics.pose().translate(x, y, 0.0F);
        graphics.pose().scale(scale, scale, 1.0F);
    }

    public static void raise(GuiGraphics graphics) {
        graphics.pose().pushPose();
        graphics.pose().translate(0.0F, 0.0F, 400.0F);
    }

    public static void lower(GuiGraphics graphics) {
        graphics.pose().popPose();
    }

    public static void picture(GuiGraphics graphics, ResourceLocation picture, int x, int y, int width, int height, int colour) {
        graphics.blit(RenderType::guiTextured, picture, x, y, 0.0F, 0.0F, width, height, width, height, colour);
    }
}
