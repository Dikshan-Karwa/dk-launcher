package dk.launcher.mod.hud;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.debug.DebugScreenEntries;
import net.minecraft.client.gui.components.debug.DebugScreenEntryStatus;
import net.minecraft.world.item.Items;

/** Shows the boxes around mobs and players, the same as the game's own F3 + B. Some servers do not allow this. */
public final class HitboxesModule extends ToolModule {
    HitboxesModule() {
        super("hitboxes", "Hitboxes", Items.ARMOR_STAND, Category.VISUAL);
    }

    public static boolean shown(Minecraft client) {
        return client.debugEntries.getStatus(DebugScreenEntries.ENTITY_HITBOXES) == DebugScreenEntryStatus.ALWAYS_ON;
    }

    private static void show(Minecraft client, boolean on) {
        client.debugEntries.setStatus(DebugScreenEntries.ENTITY_HITBOXES, on ? DebugScreenEntryStatus.ALWAYS_ON : DebugScreenEntryStatus.NEVER);
    }

    @Override
    public void tick(Minecraft client) {
        if (!shown(client)) {
            show(client, true);
        }
    }

    @Override
    public void switched(Minecraft client, boolean on) {
        show(client, on);
    }
}
