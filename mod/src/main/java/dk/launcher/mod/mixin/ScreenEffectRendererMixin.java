package dk.launcher.mod.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import dk.launcher.mod.hud.Hud;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.ScreenEffectRenderer;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Low Fire: the flames on your screen when you burn sit lower. */
@Mixin(ScreenEffectRenderer.class)
public abstract class ScreenEffectRendererMixin {
    @Inject(method = "renderFire", at = @At("HEAD"))
    private static void dklauncher$lower(PoseStack pose, MultiBufferSource buffers, TextureAtlasSprite sprite, CallbackInfo info) {
        if (Hud.active("lowfire")) {
            pose.translate(0.0F, -Hud.value("lowfire", "lower") / 100.0F, 0.0F);
        }
    }
}
