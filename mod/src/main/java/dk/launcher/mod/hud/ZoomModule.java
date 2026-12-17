package dk.launcher.mod.hud;

import dk.launcher.mod.mixin.OptionInstanceAccessor;
import net.minecraft.client.Minecraft;
import net.minecraft.world.item.Items;

/**
 * Hold the zoom key to narrow your field of view, and lower the mouse speed with it. The two game
 * options are put back as soon as the key is let go, or the game closes. Some servers do not
 * allow zoom mods.
 */
final class ZoomModule extends ToolModule {
    private boolean zooming;
    private double baseFov;
    private double baseSensitivity;
    private double fov;

    ZoomModule() {
        super("zoom", "Zoom", Items.SPYGLASS, Category.GAMEPLAY);
        hotkey(org.lwjgl.glfw.GLFW.GLFW_KEY_C, true);
        with(new Setting.Slider("level", "Zoom level", 2, 10, 1, "x", 4));
    }

    @SuppressWarnings("unchecked")
    private static void apply(Minecraft client, double fov, double sensitivity) {
        ((OptionInstanceAccessor<Integer>) (Object) client.options.fov()).dklauncher$setValue((int) Math.round(fov));
        ((OptionInstanceAccessor<Double>) (Object) client.options.sensitivity()).dklauncher$setValue(sensitivity);
    }

    private void restore(Minecraft client) {
        apply(client, this.baseFov, this.baseSensitivity);
        this.zooming = false;
    }

    @Override
    public void tick(Minecraft client) {
        boolean wanted = this.key != null && this.key.isDown() && client.screen == null && client.player != null;
        if (wanted) {
            if (!this.zooming) {
                this.zooming = true;
                this.baseFov = client.options.fov().get();
                this.baseSensitivity = client.options.sensitivity().get();
                this.fov = this.baseFov;
            }
            double target = Math.max(5.0, this.baseFov / setting("level"));
            this.fov += (target - this.fov) * 0.4;
            apply(client, this.fov, Math.max(0.01, this.baseSensitivity * this.fov / this.baseFov));
        } else if (this.zooming) {
            this.fov += (this.baseFov - this.fov) * 0.4;
            if (Math.abs(this.baseFov - this.fov) < 1.0) {
                restore(client);
            } else {
                apply(client, this.fov, Math.max(0.01, this.baseSensitivity * this.fov / this.baseFov));
            }
        }
    }

    @Override
    public void shutdown(Minecraft client) {
        if (this.zooming) {
            restore(client);
        }
    }

    @Override
    public void switched(Minecraft client, boolean on) {
        if (!on && this.zooming) {
            restore(client);
        }
    }
}
