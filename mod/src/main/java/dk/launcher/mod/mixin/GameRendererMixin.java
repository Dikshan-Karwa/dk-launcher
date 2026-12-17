package dk.launcher.mod.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import dk.launcher.mod.hud.Hud;
import net.minecraft.client.renderer.GameRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Remove Hurt Shake: the camera no longer tilts when you take damage. */
@Mixin(GameRenderer.class)
public abstract class GameRendererMixin {
    @Inject(method = "bobHurt", at = @At("HEAD"), cancellable = true)
    private void dklauncher$noShake(PoseStack pose, float partialTick, CallbackInfo info) {
        if (Hud.active("hurtshake")) {
            info.cancel();
        }
    }
}
