package dk.launcher.mod.hud;

import com.mojang.blaze3d.platform.InputConstants;
import java.util.function.BiFunction;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.world.item.Items;

/**
 * Four keys, with no key chosen until you pick them in the mod menu (or the game's Controls), that
 * each send a chat message you write yourself.
 */
final class QuickMessagesModule extends ToolModule {
    private static final String[] FIRST = {"gg", "Good luck!", "Thanks!", "Hello!"};
    private final KeyMapping[] keys = new KeyMapping[4];

    QuickMessagesModule() {
        super("quickmessages", "Quick Messages", Items.WRITTEN_BOOK, Category.GAMEPLAY);
        with(new Setting.Text("m1", "Message 1", FIRST[0], 100), new Setting.Text("m2", "Message 2", FIRST[1], 100),
                new Setting.Text("m3", "Message 3", FIRST[2], 100), new Setting.Text("m4", "Message 4", FIRST[3], 100));
    }

    @Override
    public void registerKeys(BiFunction<String, Integer, KeyMapping> factory) {
        for (int i = 0; i < this.keys.length; i++) {
            this.keys[i] = factory.apply("key.dklauncher.quick" + (i + 1), InputConstants.UNKNOWN.getValue());
        }
    }

    @Override
    public void tick(Minecraft client) {
        for (int i = 0; i < this.keys.length; i++) {
            while (this.keys[i] != null && this.keys[i].consumeClick()) {
                String text = Hud.text(this, "m" + (i + 1)).trim();
                if (!text.isEmpty() && client.player != null && client.screen == null) {
                    client.player.connection.sendChat(text);
                }
            }
        }
    }
}
