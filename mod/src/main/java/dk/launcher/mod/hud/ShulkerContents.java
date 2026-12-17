package dk.launcher.mod.hud;

import java.util.List;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.ItemContainerContents;

/** What a container item holds. Before 1.20.5 it was stored differently: src/legacyItems has that copy. */
public final class ShulkerContents {
    private ShulkerContents() {
    }

    public static List<ItemStack> items(ItemStack stack) {
        ItemContainerContents held = stack.get(DataComponents.CONTAINER);
        return held == null ? List.of() : held.nonEmptyStream().toList();
    }

    /** Developer self-test: puts these items into a box. */
    public static void put(ItemStack box, ItemStack... items) {
        box.set(DataComponents.CONTAINER, ItemContainerContents.fromItems(List.of(items)));
    }
}
