package dk.launcher.mod.hud;

import net.minecraft.client.Minecraft;
import net.minecraft.world.item.Items;
import org.lwjgl.glfw.GLFW;

/** Hold the key (V) to look around your character without turning it. Some servers do not allow freelook. */
final class FreelookModule extends ToolModule {
    FreelookModule() {
        super("freelook", "Freelook", Items.RECOVERY_COMPASS, Category.GAMEPLAY);
        hotkey(GLFW.GLFW_KEY_V, true);
    }

    @Override
    public void tick(Minecraft client) {
        if (this.key != null && this.key.isDown() && client.screen == null && client.player != null) {
            Freelook.start(client);
        } else {
            Freelook.stop(client);
        }
    }

    @Override
    public void switched(Minecraft client, boolean on) {
        if (!on) {
            Freelook.stop(client);
        }
    }

    @Override
    public void shutdown(Minecraft client) {
        Freelook.stop(client);
    }
}
