package dk.launcher.mod.hud;

import java.util.Locale;
import net.minecraft.client.Minecraft;
import net.minecraft.world.item.Items;

/**
 * Says a short message in chat a moment after the server announces a win. It stays quiet for half
 * a minute after each one. Some servers do not allow automatic chat.
 */
public final class AutoGgModule extends ToolModule {
    private static final String[] MESSAGES = {"gg", "GG", "Good game!"};
    private static final String[] SIGNS = {"you won", "winner:", "winner!", "victory!", "has won the game", "won the game"};
    private static long sayAt;
    private static long last;

    AutoGgModule() {
        super("autogg", "Auto GG", Items.BREAD, Category.GAMEPLAY);
        with(new Setting.Choice("message", "Message", 0, MESSAGES), new Setting.Slider("delay", "Wait", 1, 5, 1, "s", 2));
    }

    /** Whether a line the server sent announces a win. */
    public static boolean announcesWin(String line) {
        String lower = line.toLowerCase(Locale.ROOT);
        for (String sign : SIGNS) {
            if (lower.contains(sign)) {
                return true;
            }
        }
        return false;
    }

    public static void heard(String line) {
        long now = System.currentTimeMillis();
        if (Hud.active("autogg") && announcesWin(line) && now - last > 30_000 && sayAt == 0) {
            sayAt = now + Hud.value("autogg", "delay") * 1000L;
        }
    }

    @Override
    public void tick(Minecraft client) {
        if (sayAt != 0 && System.currentTimeMillis() >= sayAt) {
            sayAt = 0;
            last = System.currentTimeMillis();
            if (client.player != null) {
                client.player.connection.sendChat(MESSAGES[Math.floorMod(setting("message"), MESSAGES.length)]);
            }
        }
    }
}
