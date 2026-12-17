package dk.launcher.mod.compat;

import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.Renderable;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.network.chat.Component;

/**
 * Before 1.21.6, Screen.render drew the background itself, over whatever a screen had drawn
 * before calling it. Our screens draw the background first, so this only draws the widgets.
 */
public abstract class OldRenderScreen extends OldInputScreen {
    protected OldRenderScreen(Component title) {
        super(title);
    }

    @Override
    public void render(GuiGraphics target, int x, int y, float delta) {
        for (GuiEventListener child : this.children()) {
            if (child instanceof Renderable widget) {
                widget.render(target, x, y, delta);
            }
        }
    }
}
