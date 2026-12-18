package dk.launcher.mod.hud;

import java.util.List;
import java.util.function.Function;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;

/** The player's own items with their remaining durability or count. */
final class ItemListModule extends HudModule {
    private final Function<Minecraft, List<ItemStack>> stacks;
    private final Function<Minecraft, List<ItemStack>> sampleStacks;

    ItemListModule(String id, String name, Item icon, float x, float y,
            Function<Minecraft, List<ItemStack>> stacks, Function<Minecraft, List<ItemStack>> sample) {
        super(id, name, icon, Category.HUD, x, y, false);
        this.stacks = stacks;
        this.sampleStacks = sample;
    }

    private List<ItemStack> shown(Minecraft client, boolean sample) {
        List<ItemStack> now = this.stacks.apply(client).stream().filter(stack -> !stack.isEmpty()).toList();
        if (now.isEmpty() && sample) {
            try {
                return this.sampleStacks.apply(client);
            } catch (RuntimeException notReady) {
                // Before a world is loaded, newer versions cannot build item stacks yet: show nothing.
                return List.of();
            }
        }
        return now;
    }

    private static String label(ItemStack stack) {
        if (stack.isDamageableItem()) {
            return Integer.toString(stack.getMaxDamage() - stack.getDamageValue());
        }
        return Integer.toString(stack.getCount());
    }

    /** Green while the item is healthy, then amber, then red. */
    private static int tint(ItemStack stack, int normal) {
        if (!stack.isDamageableItem()) {
            return normal;
        }
        float left = 1.0F - stack.getDamageValue() / (float) stack.getMaxDamage();
        return left > 0.5F ? normal : left > 0.2F ? 0xFFFFC857 : 0xFFFF6B6B;
    }

    @Override
    public int width(Minecraft client, boolean sample) {
        int widest = 0;
        for (ItemStack stack : shown(client, sample)) {
            widest = Math.max(widest, client.font.width(label(stack)));
        }
        return widest == 0 ? 0 : 9 + 20 + widest + 7;
    }

    @Override
    public int height(Minecraft client, boolean sample) {
        List<ItemStack> list = shown(client, sample);
        return list.isEmpty() ? 0 : list.size() * 18 + 6;
    }

    @Override
    public void draw(GuiGraphics graphics, Minecraft client, int colour, boolean background, boolean sample) {
        List<ItemStack> list = shown(client, sample);
        if (list.isEmpty()) {
            return;
        }
        if (background) {
            Hud.panel(graphics, width(client, sample), height(client, sample), colour);
        }
        int y = 3;
        for (ItemStack stack : list) {
            graphics.renderItem(stack, 8, y);
            graphics.drawString(client.font, label(stack), 9 + 20, y + 5, tint(stack, colour), true);
            y += 18;
        }
    }
}
