package dk.launcher.mod.hud;

import java.util.ArrayList;
import java.util.List;
import net.minecraft.core.NonNullList;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.world.ContainerHelper;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.entity.BlockEntityType;

/** What a container item holds, for the game before 1.20.5, which kept it in NBT data. */
public final class ShulkerContents {
    private ShulkerContents() {
    }

    public static List<ItemStack> items(ItemStack stack) {
        CompoundTag tag = BlockItem.getBlockEntityData(stack);
        if (tag == null || !tag.contains("Items", 9)) {
            return List.of();
        }
        NonNullList<ItemStack> all = NonNullList.withSize(27, ItemStack.EMPTY);
        ContainerHelper.loadAllItems(tag, all);
        List<ItemStack> found = new ArrayList<>();
        for (ItemStack item : all) {
            if (!item.isEmpty()) {
                found.add(item);
            }
        }
        return found;
    }

    /** Developer self-test: puts these items into a box. */
    public static void put(ItemStack box, ItemStack... items) {
        NonNullList<ItemStack> all = NonNullList.withSize(27, ItemStack.EMPTY);
        for (int i = 0; i < items.length; i++) {
            all.set(i, items[i]);
        }
        BlockItem.setBlockEntityData(box, BlockEntityType.SHULKER_BOX, ContainerHelper.saveAllItems(new CompoundTag(), all));
    }
}
