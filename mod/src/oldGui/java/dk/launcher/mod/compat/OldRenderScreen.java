package dk.launcher.mod.compat;

import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.gui.components.Renderable;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.network.chat.Component;

/**
 * Before 1.20 screens drew through a PoseStack. Our screens draw the background first, so this
 * only draws the widgets and hands our screens the same GuiGraphics stand-in as everywhere else.
 */
public abstract class OldRenderScreen extends OldInputScreen {
    protected OldRenderScreen(Component title) {
        super(title);
    }

    @Override
    public void render(PoseStack pose, int x, int y, float delta) {
        for (GuiEventListener child : this.children()) {
            if (child instanceof Renderable widget) {
                widget.render(pose, x, y, delta);
            }
        }
    }
}
