package dk.launcher.mod.hud;

import java.util.List;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.world.item.Item;

/**
 * One feature that can be switched on or off. Most draw something on the screen; the rest
 * (see ToolModule) change how the game feels. All of it is client-side and visible to the
 * player; some servers do not allow some of them, so each one can be switched off.
 */
public abstract class HudModule {
    public final String id;
    public final String name;
    public final Item icon;
    public final Category category;
    final float defaultX;
    final float defaultY;
    final boolean defaultOn;

    /** GLFW key code, or 0 for none. Hold keys act while held; the others switch the mod. */
    public int defaultKey;
    public boolean holdKey;
    public KeyMapping key;
    /** More keys of this mod, filled in when they are registered. The menu lets you change them. */
    public final List<KeyMapping> extraKeys = new java.util.ArrayList<>();
    private List<Setting> settings = List.of();

    HudModule(String id, String name, Item icon, Category category, float defaultX, float defaultY, boolean defaultOn) {
        this.id = id;
        this.name = name;
        this.icon = icon;
        this.category = category;
        this.defaultX = defaultX;
        this.defaultY = defaultY;
        this.defaultOn = defaultOn;
    }

    @SuppressWarnings("unchecked")
    <T extends HudModule> T with(Setting... options) {
        this.settings = List.of(options);
        return (T) this;
    }

    @SuppressWarnings("unchecked")
    <T extends HudModule> T hotkey(int glfwKey, boolean hold) {
        this.defaultKey = glfwKey;
        this.holdKey = hold;
        return (T) this;
    }

    public List<Setting> settings() {
        return this.settings;
    }

    /** One sentence saying what the mod does. */
    public String description() {
        return Descriptions.of(this.id);
    }

    /** False for mods that only change behaviour. */
    public boolean drawsHud() {
        return true;
    }

    protected final int setting(String name) {
        return Hud.setting(this, name);
    }

    protected final boolean flag(String name) {
        return Hud.setting(this, name) != 0;
    }

    /** The mod's key was pressed. By default that switches the mod on or off. */
    public void pressed(Minecraft client) {
        Hud.setOn(this, !Hud.state(this).on);
    }

    /** For mods with more keys than the one above. */
    public void registerKeys(java.util.function.BiFunction<String, Integer, KeyMapping> factory) {
    }

    public void tickStart(Minecraft client) {
    }

    public void tick(Minecraft client) {
    }

    /** Called when the mod is switched on or off, and with false when the game closes. */
    public void switched(Minecraft client, boolean on) {
    }

    /** Called once as the game closes, for whatever must be put back. */
    public void shutdown(Minecraft client) {
    }

    /** Size before scaling. Zero width means there is nothing to show right now. */
    public abstract int width(Minecraft client, boolean sample);

    public abstract int height(Minecraft client, boolean sample);

    /** Draws at 0,0. With sample true, shows example values where there are no real ones. */
    public abstract void draw(GuiGraphics graphics, Minecraft client, int colour, boolean background, boolean sample);
}
