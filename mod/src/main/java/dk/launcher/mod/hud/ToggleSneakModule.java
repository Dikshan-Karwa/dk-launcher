package dk.launcher.mod.hud;

import net.minecraft.client.Minecraft;
import net.minecraft.world.item.Items;

/** Turns on the game's own "Sneak: Toggle" option while it is switched on. */
final class ToggleSneakModule extends ToolModule {
    ToggleSneakModule() {
        super("togglesneak", "Toggle Sneak", Items.LEATHER_BOOTS, Category.GAMEPLAY);
    }

    @Override
    public void tick(Minecraft client) {
        if (!client.options.toggleCrouch().get()) {
            client.options.toggleCrouch().set(true);
        }
    }

    @Override
    public void switched(Minecraft client, boolean on) {
        client.options.toggleCrouch().set(on);
    }
}
