package dk.launcher.mod.ui;

import java.util.function.Consumer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.input.InputWithModifiers;
import net.minecraft.network.chat.Component;

/** Our dark glass button. Works with the keyboard and narrator like the game's own. */
public final class DkButton extends AbstractButton {
    private final Consumer<InputWithModifiers> action;

    public DkButton(int x, int y, int width, int height, String text, Consumer<InputWithModifiers> action) {
        super(x, y, width, height, Component.literal(text));
        this.action = action;
    }

    @Override
    public void onPress(InputWithModifiers input) {
        this.action.accept(input);
    }

    @Override
    protected void updateWidgetNarration(NarrationElementOutput output) {
        this.defaultButtonNarrationText(output);
    }

    @Override
    protected void extractContents(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        boolean lit = this.active && (this.isHovered() || this.isFocused());
        Ui.rounded(graphics, getX(), getY() + 1, getWidth(), getHeight(), 5, 0x38000000);
        Ui.roundedGradient(graphics, getX(), getY(), getWidth(), getHeight(), 5,
                lit ? 0xF02B3652 : 0xE61E2537, lit ? 0xF0192238 : 0xE6131A29);
        Ui.ring(graphics, getX(), getY(), getWidth(), getHeight(), 5, lit ? Ui.fade(Ui.ACCENT, 0.7F) : Ui.LINE);
        Ui.centred(graphics, Minecraft.getInstance().font, getMessage().getString(), getX() + getWidth() / 2,
                getY() + (getHeight() - 8) / 2, this.active ? Ui.TEXT : 0xFF6A7080);
    }
}
