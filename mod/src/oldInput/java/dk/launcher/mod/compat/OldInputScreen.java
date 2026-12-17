package dk.launcher.mod.compat;

import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Before 1.21.9 the game passed mouse input as plain numbers. Our screens keep the newer form. */
public abstract class OldInputScreen extends Screen {
    protected OldInputScreen(Component title) {
        super(title);
    }

    public boolean mouseClicked(MouseButtonEvent event, boolean doubled) {
        return super.mouseClicked(event.x(), event.y(), event.button());
    }

    public boolean mouseDragged(MouseButtonEvent event, double dragX, double dragY) {
        return super.mouseDragged(event.x(), event.y(), event.button(), dragX, dragY);
    }

    public boolean mouseReleased(MouseButtonEvent event) {
        return super.mouseReleased(event.x(), event.y(), event.button());
    }

    @Override
    public final boolean mouseClicked(double x, double y, int button) {
        return mouseClicked(event(x, y, button), false);
    }

    @Override
    public final boolean mouseDragged(double x, double y, int button, double dragX, double dragY) {
        return mouseDragged(event(x, y, button), dragX, dragY);
    }

    @Override
    public final boolean mouseReleased(double x, double y, int button) {
        return mouseReleased(event(x, y, button));
    }

    private static MouseButtonEvent event(double x, double y, int button) {
        return new MouseButtonEvent(x, y, new MouseButtonInfo(button, 0));
    }
}
