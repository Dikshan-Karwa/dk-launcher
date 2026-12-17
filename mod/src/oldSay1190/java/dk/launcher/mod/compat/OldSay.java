package dk.launcher.mod.compat;

import net.minecraft.client.Minecraft;

/** Sends a chat line. 1.19 had one plain method for it. */
public final class OldSay {
    private OldSay() {
    }

    public static void say(Minecraft client, String text) {
        client.player.chat(text);
    }
}
