package dk.launcher.mod.mixin;

import dk.launcher.mod.hud.Freelook;
import net.minecraft.client.Minecraft;
import net.minecraft.world.entity.Entity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** While freelook is held, mouse movement turns the camera instead of the player. */
@Mixin(Entity.class)
public abstract class EntityMixin {
    @Inject(method = "turn", at = @At("HEAD"), cancellable = true)
    private void dklauncher$freelook(double yRot, double xRot, CallbackInfo info) {
        if (Freelook.active() && (Object) this == Minecraft.getInstance().player) {
            Freelook.turn(yRot, xRot);
            info.cancel();
        }
    }
}
