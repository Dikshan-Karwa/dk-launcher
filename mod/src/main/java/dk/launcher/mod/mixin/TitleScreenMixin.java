package dk.launcher.mod.mixin;

import dk.launcher.mod.DkConfig;
import dk.launcher.mod.ui.TitleLayout;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Draws our title screen: picture, logo and the widgets. The game's copyright line stays. */
@Mixin(TitleScreen.class)
public abstract class TitleScreenMixin extends Screen {
    protected TitleScreenMixin(Component title) {
        super(title);
    }

    @Inject(method = "render", at = @At("HEAD"), cancellable = true)
    private void dklauncher$render(GuiGraphics graphics, int mouseX, int mouseY, float delta, CallbackInfo info) {
        if (!DkConfig.titleScreen()) {
            return;
        }
        this.renderPanorama(graphics, delta);
        TitleLayout.decorate(graphics, this.width, this.height);
        super.render(graphics, mouseX, mouseY, delta);
        info.cancel();
    }
}
