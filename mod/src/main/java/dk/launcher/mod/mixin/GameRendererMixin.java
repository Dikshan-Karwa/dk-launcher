package dk.launcher.mod.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import dk.launcher.mod.hud.Hud;
import net.minecraft.client.renderer.GameRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Remove Hurt Shake, and the picture effects applied once the world is drawn. */
@Mixin(GameRenderer.class)
public abstract class GameRendererMixin {
    @Inject(method = "renderLevel", at = @At("TAIL"))
    private void dklauncher$effects(CallbackInfo info) {
        dk.launcher.mod.ui.PostFx.apply();
    }

    @Inject(method = "bobHurt", at = @At("HEAD"), cancellable = true)
    private void dklauncher$noShake(PoseStack pose, float partialTick, CallbackInfo info) {
        if (Hud.active("hurtshake")) {
            info.cancel();
        }
    }
}
