package dk.launcher.mod.mixin;

import dk.launcher.mod.hud.Hud;
import dk.launcher.mod.ui.Crosshair;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Gui;
import net.minecraft.client.gui.GuiGraphics;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** The crosshair and the scoreboard on the side. */
@Mixin(Gui.class)
public abstract class GuiMixin {
    @Inject(method = "renderCrosshair", at = @At("HEAD"), cancellable = true)
    private void dklauncher$crosshair(GuiGraphics graphics, DeltaTracker delta, CallbackInfo info) {
        Minecraft client = Minecraft.getInstance();
        if (!Hud.active("crosshair") || client.getDebugOverlay().showDebugScreen()) {
            return;
        }
        info.cancel();
        if (!client.options.hideGui && client.options.getCameraType().isFirstPerson()) {
            Crosshair.draw(graphics);
        }
    }

    @Inject(method = "renderScoreboardSidebar", at = @At("HEAD"), cancellable = true)
    private void dklauncher$scoreboard(GuiGraphics graphics, DeltaTracker delta, CallbackInfo info) {
        if (Hud.active("scoreboard")) {
            info.cancel();
        }
    }
}
