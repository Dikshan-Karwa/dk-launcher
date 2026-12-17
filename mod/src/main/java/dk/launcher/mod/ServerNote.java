package dk.launcher.mod;

import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ServerData;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Keeps the current multiplayer server's address in a small file in the instance folder, so
 * the launcher can show it in Discord if the player switched that on. The mod sends nothing.
 */
final class ServerNote {
    private static final Path FILE = FabricLoader.getInstance().getGameDir().resolve("dk-server.txt");
    /** Null until the first tick, which also clears a file left behind by a crash. */
    private static String written;

    static void tick(Minecraft client) {
        ServerData server = client.level == null ? null : client.getCurrentServer();
        String address = server == null ? "" : server.ip;
        if (address.equals(written)) return;
        written = address;
        try {
            if (address.isEmpty()) Files.deleteIfExists(FILE);
            else Files.writeString(FILE, address);
        } catch (IOException ignored) {
            // Only the Discord status depends on this.
        }
    }
}
