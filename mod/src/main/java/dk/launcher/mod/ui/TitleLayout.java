package dk.launcher.mod.ui;

import dk.launcher.mod.DkConfig;
import java.util.ArrayList;
import java.util.List;
import net.fabricmc.fabric.api.client.screen.v1.Screens;
import net.minecraft.SharedConstants;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.contents.TranslatableContents;

/**
 * Our title screen. The game's buttons are hidden, not removed, and ours press them, so
 * everything behind them (warnings, bans, other mods' screens) behaves as before.
 */
public final class TitleLayout {
    private static final int WIDE = 180;
    private static final int HALF = 87;

    private TitleLayout() {
    }

    private static int logoTop(int height) {
        return Math.max(10, height / 2 - 100);
    }

    public static void apply(Screen screen, int width, int height) {
        List<AbstractWidget> widgets = Screens.getButtons(screen);
        List<DkButton> ours = new ArrayList<>();
        int left = width / 2 - WIDE / 2;
        int right = left + WIDE - HALF;
        int y = logoTop(height) + 62;
        replace(widgets, ours, "menu.singleplayer", "Singleplayer", left, y, WIDE, 22);
        replace(widgets, ours, "menu.multiplayer", "Multiplayer", left, y + 26, WIDE, 22);
        boolean modList = replace(widgets, ours, "modmenu.title", "Mod list", right, y + 52, HALF, 20);
        replace(widgets, ours, "menu.online", "Realms", left, y + 52, modList ? HALF : WIDE, 20);
        replace(widgets, ours, "menu.options", "Options", left, y + 76, HALF, 20);
        ours.add(new DkButton(right, y + 76, HALF, 20, "DK mods",
                input -> Minecraft.getInstance().setScreen(new ModMenuScreen(screen))));
        replace(widgets, ours, "menu.quit", "Quit Game", left, y + 104, WIDE, 20);
        replace(widgets, ours, "options.language", "Language", 6, 6, 62, 18);
        replace(widgets, ours, "options.accessibility", "Accessibility", 72, 6, 80, 18);
        // Newer versions add a Friends icon button of their own. It does not fit our layout, so it is hidden.
        for (AbstractWidget widget : widgets) {
            if (widget.getClass().getSimpleName().equals("FriendsButton")) {
                widget.visible = false;
            }
        }
        widgets.addAll(ours);
    }

    private static boolean replace(List<AbstractWidget> widgets, List<DkButton> ours, String key, String text,
            int x, int y, int width, int height) {
        for (AbstractWidget widget : widgets) {
            if (widget instanceof AbstractButton original && original.visible
                    && original.getMessage().getContents() instanceof TranslatableContents contents
                    && contents.getKey().equals(key)) {
                original.visible = false;
                DkButton button = new DkButton(x, y, width, height, text, original::onPress);
                button.active = original.active;
                ours.add(button);
                return true;
            }
        }
        return false;
    }

    /** Our logo, the player's name and the version line, drawn behind the buttons. */
    public static void decorate(GuiGraphics graphics, int width, int height) {
        Minecraft client = Minecraft.getInstance();
        int top = logoTop(height);
        Ui.badge(graphics, width / 2 - 20, top - 2, 40);
        Gfx.push(graphics);
        Gfx.place(graphics, width / 2.0F, top + 41, 1.5F);
        graphics.drawString(client.font, "DK LAUNCHER", -client.font.width("DK LAUNCHER") / 2, 0, Ui.TEXT, true);
        Gfx.pop(graphics);

        String name = client.getUser().getName();
        int chip = client.font.width(name) + 24;
        Ui.round(graphics, width - chip - 6, 6, chip, 18, 0xD812141B);
        graphics.fill(width - chip + 2, 12, width - chip + 8, 18, Ui.ACCENT);
        graphics.drawString(client.font, name, width - chip + 12, 11, Ui.TEXT, false);

        graphics.drawString(client.font, "Minecraft " + SharedConstants.getCurrentVersion().name()
                + "  |  DK Launcher " + DkConfig.version(), 4, height - 10, Ui.TEXT, true);
    }
}
