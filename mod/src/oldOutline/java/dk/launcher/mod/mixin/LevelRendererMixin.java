package dk.launcher.mod.mixin;

import dk.launcher.mod.hud.BlockOutline;
import net.minecraft.client.renderer.LevelRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArgs;
import org.spongepowered.asm.mixin.injection.invoke.arg.Args;

/** Block Overlay before 1.21.2: the outline colour was four separate numbers. */
@Mixin(LevelRenderer.class)
public abstract class LevelRendererMixin {
    @ModifyArgs(method = "renderHitOutline", at = @At(value = "INVOKE",
            target = "Lnet/minecraft/client/renderer/LevelRenderer;renderShape(Lcom/mojang/blaze3d/vertex/PoseStack;Lcom/mojang/blaze3d/vertex/VertexConsumer;Lnet/minecraft/world/phys/shapes/VoxelShape;DDDFFFF)V"))
    private void dklauncher$outline(Args args) {
        // The game draws a black line that is 40% solid.
        int colour = BlockOutline.colour(0x66000000);
        if (colour != 0x66000000) {
            args.set(6, ((colour >> 16) & 255) / 255.0F);
            args.set(7, ((colour >> 8) & 255) / 255.0F);
            args.set(8, (colour & 255) / 255.0F);
            args.set(9, (colour >>> 24) / 255.0F);
        }
    }
}
