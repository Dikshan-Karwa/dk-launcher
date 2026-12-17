package dk.launcher.mod.compat;

import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiComponent;
import net.minecraft.world.item.ItemStack;

/** The few calls that differ inside 1.19: this is the copy for 1.19.4. */
final class OldCalls {
    private OldCalls() {
    }

    static void item(PoseStack pose, ItemStack stack, int x, int y) {
        Minecraft.getInstance().getItemRenderer().renderAndDecorateItem(pose, stack, x, y);
    }

    static void scissorOn(int x1, int y1, int x2, int y2) {
        GuiComponent.enableScissor(x1, y1, x2, y2);
    }

    static void scissorOff() {
        GuiComponent.disableScissor();
    }
}
