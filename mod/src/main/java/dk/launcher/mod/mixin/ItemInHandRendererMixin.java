package dk.launcher.mod.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import dk.launcher.mod.hud.Hud;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.renderer.ItemInHandRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Small Items makes what you hold smaller; Shield holds the shield lower. */
@Mixin(ItemInHandRenderer.class)
public abstract class ItemInHandRendererMixin {
    @Inject(method = "renderArmWithItem", at = @At("HEAD"))
    private void dklauncher$hand(AbstractClientPlayer player, float partialTick, float pitch, InteractionHand hand,
            float swing, ItemStack stack, float equip, PoseStack pose, SubmitNodeCollector collector, int light, CallbackInfo info) {
        if (stack.is(Items.SHIELD) && Hud.active("shield")) {
            pose.translate(0.0F, -Hud.value("shield", "lower") / 100.0F, 0.0F);
        }
        if (!stack.isEmpty() && Hud.active("smallitems")) {
            float scale = Hud.value("smallitems", "size") / 100.0F;
            pose.scale(scale, scale, scale);
        }
    }
}
