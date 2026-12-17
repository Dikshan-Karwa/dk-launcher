package dk.launcher.mod.mixin;

import dk.launcher.mod.hud.Hud;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.world.entity.LivingEntity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** Nametags: your own name shows above your head when you look at yourself from outside. */
@Mixin(LivingEntityRenderer.class)
public abstract class LivingEntityRendererMixin {
    @Inject(method = "shouldShowName(Lnet/minecraft/world/entity/LivingEntity;D)Z", at = @At("HEAD"), cancellable = true)
    private void dklauncher$ownName(LivingEntity entity, double distance, CallbackInfoReturnable<Boolean> info) {
        Minecraft client = Minecraft.getInstance();
        if (entity == client.player && Hud.active("nametags") && !client.options.getCameraType().isFirstPerson()) {
            info.setReturnValue(true);
        }
    }
}
