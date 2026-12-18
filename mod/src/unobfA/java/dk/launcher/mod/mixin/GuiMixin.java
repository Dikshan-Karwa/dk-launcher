package dk.launcher.mod.mixin;

import dk.launcher.mod.hud.Hud;
import dk.launcher.mod.ui.Crosshair;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** The crosshair and the scoreboard on the side. In 26.x the game's "Gui" drawing lives in "Hud". */
@Mixin(net.minecraft.client.gui.Hud.class)
public abstract class GuiMixin {
    @Inject(method = "extractCrosshair", at = @At("HEAD"), cancellable = true)
    private void dklauncher$crosshair(GuiGraphicsExtractor graphics, net.minecraft.client.DeltaTracker tracker, CallbackInfo info) {
        Minecraft client = Minecraft.getInstance();
        if (!Hud.active("crosshair") || client.getDebugOverlay().showDebugScreen()) {
            return;
        }
        info.cancel();
        if (!client.gui.hud.isHidden() && client.options.getCameraType().isFirstPerson()) {
            Crosshair.draw(graphics);
        }
    }

    @Inject(method = "extractScoreboardSidebar", at = @At("HEAD"), cancellable = true)
    private void dklauncher$scoreboard(GuiGraphicsExtractor graphics, net.minecraft.client.DeltaTracker tracker, CallbackInfo info) {
        if (Hud.active("scoreboard")) {
            info.cancel();
        }
    }
}
