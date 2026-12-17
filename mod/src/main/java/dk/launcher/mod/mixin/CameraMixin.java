package dk.launcher.mod.mixin;

import dk.launcher.mod.hud.Freelook;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArgs;
import org.spongepowered.asm.mixin.injection.invoke.arg.Args;
import net.minecraft.client.Camera;

/** Points the camera where freelook says, before it is moved back for the third person view. */
@Mixin(Camera.class)
public abstract class CameraMixin {
    @ModifyArgs(method = "setup", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/Camera;setRotation(FF)V", ordinal = 0))
    private void dklauncher$look(Args args) {
        if (Freelook.active()) {
            args.set(0, Freelook.yaw());
            args.set(1, Freelook.pitch());
        }
    }
}
