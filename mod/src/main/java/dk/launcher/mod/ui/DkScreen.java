package dk.launcher.mod.ui;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Base of our screens: dims the game behind, or shows our picture when there is no world. */
public abstract class DkScreen extends Screen {
    protected final Screen parent;

    protected DkScreen(String title, Screen parent) {
        super(Component.literal(title));
        this.parent = parent;
    }

    @Override
    public void renderBackground(GuiGraphics graphics, int mouseX, int mouseY, float delta) {
        if (Minecraft.getInstance().level == null) {
            this.renderPanorama(graphics, delta);
        }
        graphics.fill(0, 0, this.width, this.height, 0x70000000);
    }

    @Override
    public void onClose() {
        Minecraft.getInstance().setScreen(this.parent);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
