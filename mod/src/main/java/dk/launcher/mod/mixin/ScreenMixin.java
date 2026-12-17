package dk.launcher.mod.mixin;

import dk.launcher.mod.DkConfig;
import dk.launcher.mod.ui.DkScreen;
import dk.launcher.mod.ui.Backdrop;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Replaces the spinning panorama with our picture, on the title screen and our own screens. */
@Mixin(Screen.class)
public abstract class ScreenMixin {
    @Inject(method = "renderPanorama", at = @At("HEAD"), cancellable = true)
    private void dklauncher$background(GuiGraphics graphics, float delta, CallbackInfo info) {
        if (!DkConfig.titleScreen()
                || !((Object) this instanceof TitleScreen || (Object) this instanceof DkScreen)) {
            return;
        }
        Backdrop.draw(graphics);
        info.cancel();
    }
}
