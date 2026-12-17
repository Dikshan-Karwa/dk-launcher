package dk.launcher.mod.hud;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.world.item.Items;
import org.lwjgl.glfw.GLFW;

/** Press N to mark where you stand; hold sneak and press N to remove the nearest mark. The nearest ones are listed. */
final class WaypointsModule extends HudModule {
    private final TextModule list = new TextModule("waypoints", "Waypoints", Items.LODESTONE, Category.HUD, 0.5F, 0.02F, false,
            WaypointsModule::lines, "Home\t120 m  >", "Mine\t342 m  ^");

    WaypointsModule() {
        super("waypoints", "Waypoints", Items.LODESTONE, Category.HUD, 0.5F, 0.02F, false);
        hotkey(GLFW.GLFW_KEY_N, false);
        with(new Setting.Slider("shown", "Shown at once", 1, 5, 1, "", 3));
    }

    private static List<String> lines(Minecraft client) {
        if (client.player == null || client.level == null) {
            return List.of();
        }
        List<Waypoints.Point> near = new ArrayList<>(Waypoints.here(client));
        near.sort(Comparator.comparingDouble(point -> Waypoints.distance(client, point)));
        List<String> lines = new ArrayList<>();
        for (Waypoints.Point point : near.stream().limit(Hud.value("waypoints", "shown")).toList()) {
            lines.add(point.name + "\t" + String.format(Locale.ROOT, "%.0f m  %s", Waypoints.distance(client, point), Waypoints.arrow(client, point)));
        }
        return lines;
    }

    @Override
    public void pressed(Minecraft client) {
        if (client.player == null || client.screen != null || !Hud.state(this).on) {
            return;
        }
        if (client.options.keyShift.isDown()) {
            Waypoints.removeNearest(client);
        } else {
            Waypoints.add(client);
        }
    }

    @Override
    public int width(Minecraft client, boolean sample) {
        return this.list.width(client, sample);
    }

    @Override
    public int height(Minecraft client, boolean sample) {
        return this.list.height(client, sample);
    }

    @Override
    public void draw(GuiGraphics graphics, Minecraft client, int colour, boolean background, boolean sample) {
        this.list.draw(graphics, client, colour, background, sample);
    }
}
