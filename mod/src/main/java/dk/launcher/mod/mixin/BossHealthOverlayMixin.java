package dk.launcher.mod.mixin;

import dk.launcher.mod.hud.Hud;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.BossHealthOverlay;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Hide Boss Bar. */
@Mixin(BossHealthOverlay.class)
public abstract class BossHealthOverlayMixin {
    @Inject(method = "render", at = @At("HEAD"), cancellable = true)
    private void dklauncher$hide(GuiGraphics graphics, CallbackInfo info) {
        if (Hud.active("bossbar")) {
            info.cancel();
        }
    }
}
