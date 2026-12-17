package dk.launcher.mod.compat;

import net.minecraft.client.Minecraft;

/** Sends a chat line. 1.19.1 and 1.19.2 sign chat lines, which the game does inside this call. */
public final class OldSay {
    private OldSay() {
    }

    public static void say(Minecraft client, String text) {
        client.player.chatSigned(text, null);
    }
}
