package dk.launcher.mod.hud;

import net.minecraft.util.Mth;

/** Block Overlay: the colour of the line around the block you look at. */
public final class BlockOutline {
    static final String[] NAMES = {"White", "Green", "Orange", "Blue", "Pink", "Red", "Rainbow"};
    private static final int[] RGB = {0xF3F4F8, 0x3EE08F, 0xFFB454, 0x6EC8FF, 0xFF7BA8, 0xFF5252};

    /** For the self-test: how many times an outline was recoloured. */
    public static int recoloured;

    private BlockOutline() {
    }

    /** The colour to draw with, as alpha, red, green, blue. The game's own colour when the mod is off. */
    public static int colour(int original) {
        // The thick black line of the high contrast setting stays black, or the contrast would be lost.
        if (!Hud.active("blockoverlay") || original == 0xFF000000) {
            return original;
        }
        recoloured++;
        int choice = Hud.value("blockoverlay", "colour");
        int rgb = choice >= 0 && choice < RGB.length ? RGB[choice]
                : Mth.hsvToRgb((System.currentTimeMillis() % 4000L) / 4000.0F, 0.75F, 1.0F) & 0xFFFFFF;
        return (Hud.value("blockoverlay", "opacity") * 255 / 100) << 24 | rgb;
    }
}
