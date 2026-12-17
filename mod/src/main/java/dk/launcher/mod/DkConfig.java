package dk.launcher.mod;

import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;
import net.fabricmc.loader.api.FabricLoader;

/** On/off switches for our look, in config/dklauncher.properties. */
public final class DkConfig {
    private static final Path FILE = FabricLoader.getInstance().getConfigDir().resolve("dklauncher.properties");
    private static boolean titleScreen = true;
    private static boolean loadingScreen = true;

    static {
        if (Files.exists(FILE)) {
            Properties values = new Properties();
            try (Reader in = Files.newBufferedReader(FILE)) {
                values.load(in);
            } catch (IOException e) {
                System.err.println("[DK Launcher] Could not read dklauncher.properties: " + e);
            }
            titleScreen = Boolean.parseBoolean(values.getProperty("titleScreen", "true"));
            loadingScreen = Boolean.parseBoolean(values.getProperty("loadingScreen", "true"));
        } else {
            save();
        }
    }

    private DkConfig() {
    }

    public static boolean titleScreen() {
        return titleScreen;
    }

    public static boolean loadingScreen() {
        return loadingScreen;
    }

    public static void setTitleScreen(boolean on) {
        titleScreen = on;
        save();
    }

    public static void setLoadingScreen(boolean on) {
        loadingScreen = on;
        save();
    }

    private static void save() {
        Properties values = new Properties();
        values.setProperty("titleScreen", Boolean.toString(titleScreen));
        values.setProperty("loadingScreen", Boolean.toString(loadingScreen));
        try {
            Files.createDirectories(FILE.getParent());
            try (Writer out = Files.newBufferedWriter(FILE)) {
                values.store(out, "DK Launcher look. Set to false to switch off.");
            }
        } catch (IOException e) {
            System.err.println("[DK Launcher] Could not save dklauncher.properties: " + e);
        }
    }

    public static String version() {
        return FabricLoader.getInstance().getModContainer("dklauncher")
                .map(mod -> mod.getMetadata().getVersion().getFriendlyString()).orElse("");
    }
}
