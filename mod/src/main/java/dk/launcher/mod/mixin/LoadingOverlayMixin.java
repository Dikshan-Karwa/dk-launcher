package dk.launcher.mod.mixin;

import dk.launcher.mod.DkConfig;
import dk.launcher.mod.SelfTest;
import dk.launcher.mod.ui.Gfx;
import dk.launcher.mod.ui.LoadingLogo;
import dk.launcher.mod.ui.Ui;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.LoadingOverlay;
import net.minecraft.util.Util;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Draws our loading screen over the default one. Only plain rectangles are used, because
 * textures and fonts are not ready during the first load.
 */
@Mixin(LoadingOverlay.class)
public abstract class LoadingOverlayMixin {
    @Shadow private float currentProgress;
    @Shadow private long fadeOutStart;
    @Shadow private long fadeInStart;
    @Shadow @org.spongepowered.asm.mixin.Final private boolean fadeIn;

    @Inject(method = "render", at = @At("TAIL"))
    private void dklauncher$draw(GuiGraphics graphics, int mouseX, int mouseY, float delta, CallbackInfo info) {
        if (!DkConfig.loadingScreen()) {
            return;
        }
        // Same timing as the default screen, so the menu still fades in behind it.
        long now = Util.getMillis();
        float alpha = 1.0F;
        if (this.fadeOutStart > -1L) {
            alpha = net.minecraft.util.Mth.clamp(2.0F - (now - this.fadeOutStart) / 1000.0F, 0.0F, 1.0F);
        } else if (this.fadeIn && this.fadeInStart > -1L) {
            alpha = net.minecraft.util.Mth.clamp((now - this.fadeInStart) / 500.0F, 0.0F, 1.0F);
        }
        int a = (int) (alpha * 255.0F) << 24;
        if (alpha < 0.02F) {
            return;
        }
        int width = graphics.guiWidth();
        int height = graphics.guiHeight();
        Gfx.raise(graphics);
        boolean picture = LoadingLogo.ready();
        graphics.fill(0, 0, width, height, a | (picture ? LoadingLogo.BACKGROUND : 0x0D0F14));

        int barWidth = Math.min(width / 2, 240);
        int x = (width - barWidth) / 2;
        int y;
        if (picture) {
            int size = Math.min(height / 2, width / 2);
            int top = height / 2 - size * 3 / 5;
            LoadingLogo.draw(graphics, (width - size) / 2, top, size, a);
            y = top + size + 6;
        } else {
            int block = Math.max(3, height / 45);
            int left = width / 2 - block * 11 / 2;
            int top = height / 2 - block * 6;
            Ui.logo(graphics, left, top, block, a);
            y = top + block * 9;
        }
        graphics.fill(x, y, x + barWidth, y + 4, a | 0x262A36);
        graphics.fill(x, y, x + (int) (barWidth * net.minecraft.util.Mth.clamp(this.currentProgress, 0.0F, 1.0F)), y + 4, a | 0x3EE08F);
        Gfx.lower(graphics);
        SelfTest.loadingFrame();
    }
}
