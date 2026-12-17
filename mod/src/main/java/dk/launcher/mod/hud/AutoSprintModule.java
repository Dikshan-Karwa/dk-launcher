package dk.launcher.mod.hud;

import net.minecraft.client.Minecraft;
import net.minecraft.world.item.Items;

/** Holds the sprint key for you while you walk forward. */
final class AutoSprintModule extends ToolModule {
    private boolean held;

    AutoSprintModule() {
        super("autosprint", "Auto Sprint", Items.GOLDEN_BOOTS, Category.GAMEPLAY);
    }

    @Override
    public void tickStart(Minecraft client) {
        boolean walking = client.player != null && client.screen == null && client.options.keyUp.isDown()
                && !client.player.isShiftKeyDown();
        if (walking) {
            client.options.keySprint.setDown(true);
            this.held = true;
        } else if (this.held) {
            client.options.keySprint.setDown(false);
            this.held = false;
        }
    }

    @Override
    public void switched(Minecraft client, boolean on) {
        if (!on && this.held) {
            client.options.keySprint.setDown(false);
            this.held = false;
        }
    }
}
