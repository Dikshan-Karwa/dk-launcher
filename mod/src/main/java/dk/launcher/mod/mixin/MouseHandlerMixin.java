package dk.launcher.mod.mixin;

import dk.launcher.mod.hud.Stats;
import net.minecraft.client.Minecraft;
import net.minecraft.client.MouseHandler;
import net.minecraft.client.input.MouseButtonInfo;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Counts clicks for the CPS display. It only reads them. */
@Mixin(MouseHandler.class)
public abstract class MouseHandlerMixin {
    @Inject(method = "onButton", at = @At("HEAD"))
    private void dklauncher$count(long window, MouseButtonInfo button, int action, CallbackInfo info) {
        if (action == 1 && Minecraft.getInstance().screen == null) {
            Stats.click(button.button());
        }
    }
}
