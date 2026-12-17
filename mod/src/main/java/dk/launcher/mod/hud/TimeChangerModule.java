package dk.launcher.mod.hud;

import net.minecraft.client.Minecraft;
import net.minecraft.world.item.Items;

/** Fixes the time of day you see. Only on your screen: the server's time does not change. */
final class TimeChangerModule extends ToolModule {
    private static final long[] TIMES = {0, 1000, 6000, 12000, 14000, 18000};

    TimeChangerModule() {
        super("timechanger", "Time Changer", Items.SUNFLOWER, Category.VISUAL);
        with(new Setting.Choice("time", "Time of day", 2, "Sunrise", "Morning", "Noon", "Sunset", "Night", "Midnight"));
    }

    @Override
    public void tick(Minecraft client) {
        if (client.level == null) {
            return;
        }
        long target = TIMES[Math.floorMod(setting("time"), TIMES.length)];
        if (client.level.getDayTime() % 24000L != target) {
            client.level.setTimeFromServer(client.level.getGameTime(), target, false);
        }
    }
}
