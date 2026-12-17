package dk.launcher.mod.hud;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import net.fabricmc.fabric.api.client.item.v1.ItemTooltipCallback;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;

/** Shows what is inside a shulker box in its tooltip. */
public final class Tooltips {
    private static final int MOST_LINES = 8;

    private Tooltips() {
    }

    public static void register() {
        ItemTooltipCallback.EVENT.register((stack, context, flag, lines) -> {
            if (Hud.active("shulker")) {
                for (String line : contents(stack)) {
                    lines.add(Component.literal(line).withStyle(ChatFormatting.GRAY));
                }
            }
        });
    }

    /** One line for each kind of item inside, with how many. Empty for anything that holds nothing. */
    public static List<String> contents(ItemStack stack) {
        Map<String, Integer> counts = new LinkedHashMap<>();
        for (ItemStack item : ShulkerContents.items(stack)) {
            counts.merge(item.getHoverName().getString(), item.getCount(), Integer::sum);
        }
        if (counts.isEmpty()) {
            return List.of();
        }
        List<String> lines = new ArrayList<>();
        for (Map.Entry<String, Integer> entry : counts.entrySet()) {
            if (lines.size() == MOST_LINES) {
                lines.add("  and " + (counts.size() - MOST_LINES) + " more kinds");
                break;
            }
            lines.add("  " + entry.getValue() + "x " + entry.getKey());
        }
        return lines;
    }
}
