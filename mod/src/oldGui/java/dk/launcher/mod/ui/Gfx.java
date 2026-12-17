package dk.launcher.mod.ui;

import java.util.function.Consumer;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import com.mojang.blaze3d.systems.RenderSystem;
import dk.launcher.mod.compat.GuiGraphics;
import net.minecraft.resources.ResourceLocation;

/** The drawing calls of 1.19 to 1.19.4. See src/main for what each one is for. */
public final class Gfx {
    private Gfx() {
    }

    public static void showHud(Consumer<GuiGraphics> hud) {
        HudRenderCallback.EVENT.register((pose, delta) -> hud.accept(new GuiGraphics(pose)));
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
        RenderSystem.enableBlend();
        graphics.setColor(1.0F, 1.0F, 1.0F, (colour >>> 24) / 255.0F);
        graphics.blit(picture, x, y, 0.0F, 0.0F, width, height, width, height);
        graphics.setColor(1.0F, 1.0F, 1.0F, 1.0F);
        RenderSystem.disableBlend();
    }
}
