package dk.launcher.mod.hud;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.world.item.Item;

/** A mod with nothing to draw on the HUD: it works through ticks and keys. */
abstract class ToolModule extends HudModule {
    ToolModule(String id, String name, Item icon, Category category) {
        super(id, name, icon, category, 0, 0, false);
    }

    @Override
    public final boolean drawsHud() {
        return false;
    }

    @Override
    public final int width(Minecraft client, boolean sample) {
        return 0;
    }

    @Override
    public final int height(Minecraft client, boolean sample) {
        return 0;
    }

    @Override
    public final void draw(GuiGraphics graphics, Minecraft client, int colour, boolean background, boolean sample) {
    }
}
