package dk.launcher.mod.hud;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import com.google.gson.reflect.TypeToken;
import dk.launcher.mod.ui.Gfx;
import dk.launcher.mod.ui.Ui;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;

/** Which modules are on, where they are, and drawing them. Saved in config/dklauncher-hud.json. */
public final class Hud {
    public static final int[] COLOURS = {0xFFF3F4F8, 0xFF3EE08F, 0xFFFFB454, 0xFF6EC8FF, 0xFFFF7BA8};
    public static final String[] COLOUR_NAMES = {"White", "Green", "Orange", "Blue", "Pink"};
    public static final float[] SCALES = {0.75F, 1.0F, 1.25F, 1.5F};

    /** Saved settings of one module. x and y are fractions of the free space, so corners stay corners. */
    public static final class State {
        public boolean on;
        public float x;
        public float y;
        public boolean background = true;
        public int colour;
        public int scale = 1;
        /** Values of the mod's own settings, by key. */
        public Map<String, Integer> values = new HashMap<>();
        /** Values of the mod's text settings, by key. */
        public Map<String, String> texts = new HashMap<>();
    }

    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final Map<String, State> STATES = new HashMap<>();
    private static boolean loaded;

    private Hud() {
    }

    private static Path file() {
        return FabricLoader.getInstance().getConfigDir().resolve("dklauncher-hud.json");
    }

    private static void load() {
        if (loaded) {
            return;
        }
        loaded = true;
        try {
            if (Files.exists(file())) {
                Map<String, State> saved = GSON.fromJson(Files.readString(file()), new TypeToken<Map<String, State>>() { }.getType());
                if (saved != null) {
                    saved.forEach((id, state) -> {
                        if (state != null) {
                            state.x = net.minecraft.util.Mth.clamp(state.x, 0.0F, 1.0F);
                            state.y = net.minecraft.util.Mth.clamp(state.y, 0.0F, 1.0F);
                            state.colour = Math.floorMod(state.colour, COLOURS.length);
                            state.scale = Math.floorMod(state.scale, SCALES.length);
                            if (state.values == null) {
                                state.values = new HashMap<>();
                            }
                            if (state.texts == null) {
                                state.texts = new HashMap<>();
                            }
                            STATES.put(id, state);
                        }
                    });
                }
            }
        } catch (IOException | JsonParseException e) {
            System.err.println("[DK Launcher] Could not read dklauncher-hud.json: " + e);
        }
    }

    public static State state(HudModule module) {
        load();
        return STATES.computeIfAbsent(module.id, id -> defaults(module));
    }

    private static State defaults(HudModule module) {
        State state = new State();
        state.on = module.defaultOn;
        state.x = module.defaultX;
        state.y = module.defaultY;
        return state;
    }

    public static void save() {
        try {
            Files.createDirectories(file().getParent());
            Files.writeString(file(), GSON.toJson(STATES));
        } catch (IOException e) {
            System.err.println("[DK Launcher] Could not save dklauncher-hud.json: " + e);
        }
    }

    public static void reset() {
        load();
        for (HudModule module : HudModules.ALL) {
            setOn(module, false);
            STATES.put(module.id, defaults(module));
            if (defaults(module).on) {
                module.switched(Minecraft.getInstance(), true);
            }
        }
        save();
    }

    /** Switches on exactly these modules. */
    public static void preset(Set<String> ids) {
        for (HudModule module : HudModules.ALL) {
            setOn(module, ids.contains(module.id));
        }
    }

    /** Switches a module on or off and lets it tidy up or start. */
    public static void setOn(HudModule module, boolean on) {
        State state = state(module);
        if (state.on == on) {
            return;
        }
        state.on = on;
        save();
        module.switched(Minecraft.getInstance(), on);
    }

    /** The saved value of one of a module's settings, or its starting value. */
    public static int setting(HudModule module, String key) {
        Integer saved = state(module).values.get(key);
        if (saved != null) {
            return saved;
        }
        for (Setting each : module.settings()) {
            if (each.key.equals(key)) {
                return each.fallback();
            }
        }
        return 0;
    }

    /** Changes a setting. Call save() afterwards, once, when a drag ends. */
    public static void put(HudModule module, String key, int value) {
        state(module).values.put(key, value);
    }

    /** The saved text of one of a module's text settings, or its starting text. */
    public static String text(HudModule module, String key) {
        String saved = state(module).texts.get(key);
        if (saved != null) {
            return saved;
        }
        for (Setting each : module.settings()) {
            if (each instanceof Setting.Text text && each.key.equals(key)) {
                return text.first;
            }
        }
        return "";
    }

    /** Changes a text setting. Call save() afterwards. */
    public static void putText(HudModule module, String key, String value) {
        state(module).texts.put(key, value);
    }

    /** Whether the mod with this id is switched on. For code that hooks into the game. */
    public static boolean active(String moduleId) {
        HudModule module = HudModules.byId(moduleId);
        return module != null && state(module).on;
    }

    public static int value(String moduleId, String key) {
        HudModule module = HudModules.byId(moduleId);
        return module == null ? 0 : setting(module, key);
    }

    public static boolean flag(String moduleId, String key) {
        HudModule module = HudModules.byId(moduleId);
        return module != null && setting(module, key) != 0;
    }

    /** The soft dark plate behind a module, with a stripe of its colour on the left. */
    static void panel(GuiGraphics graphics, int width, int height, int accent) {
        Ui.rounded(graphics, 0, 0, width, height, 4, 0x9E0B0E15);
        graphics.fill(5, 1, width - 5, 2, 0x16FFFFFF);
        graphics.fill(3, 5, 5, height - 5, Ui.fade(accent, 0.95F));
    }

    /** Screen rectangle of a module: left, top, width, height. Width 0 when it shows nothing. */
    public static int[] bounds(HudModule module, Minecraft client, int screenWidth, int screenHeight, boolean sample) {
        State state = state(module);
        float scale = SCALES[state.scale];
        int width = Math.round(module.width(client, sample) * scale);
        int height = Math.round(module.height(client, sample) * scale);
        int x = Math.round(state.x * Math.max(0, screenWidth - width));
        int y = Math.round(state.y * Math.max(0, screenHeight - height));
        return new int[] {x, y, width, height};
    }

    public static void draw(HudModule module, GuiGraphics graphics, Minecraft client, int[] bounds, boolean sample) {
        State state = state(module);
        float scale = SCALES[state.scale];
        Gfx.push(graphics);
        Gfx.place(graphics, bounds[0], bounds[1], scale);
        module.draw(graphics, client, COLOURS[state.colour], state.background, sample);
        Gfx.pop(graphics);
    }

    /** The in-game overlay. */
    public static void render(GuiGraphics graphics) {
        Minecraft client = Minecraft.getInstance();
        if (client.options.hideGui || client.getDebugOverlay().showDebugScreen()) {
            return;
        }
        for (HudModule module : HudModules.ALL) {
            if (state(module).on) {
                int[] bounds = bounds(module, client, graphics.guiWidth(), graphics.guiHeight(), false);
                if (bounds[2] > 0) {
                    draw(module, graphics, client, bounds, false);
                }
            }
        }
    }
}
