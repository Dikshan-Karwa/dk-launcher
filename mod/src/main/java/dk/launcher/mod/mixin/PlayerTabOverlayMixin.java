package dk.launcher.mod.mixin;

import dk.launcher.mod.hud.Hud;
import dk.launcher.mod.ui.Ui;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.PlayerTabOverlay;
import net.minecraft.client.multiplayer.PlayerInfo;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Tab Ping: the number of milliseconds instead of the little bars. */
@Mixin(PlayerTabOverlay.class)
public abstract class PlayerTabOverlayMixin {
    @Inject(method = "renderPingIcon", at = @At("HEAD"), cancellable = true)
    private void dklauncher$number(GuiGraphics graphics, int width, int x, int y, PlayerInfo info, CallbackInfo callback) {
        if (!Hud.active("tabping")) {
            return;
        }
        callback.cancel();
        int ping = info.getLatency();
        int colour = ping <= 0 ? 0xFF8E96AB : ping < 100 ? 0xFF4DE08A : ping < 200 ? 0xFFE8D44D : ping < 400 ? 0xFFFFA64D : 0xFFFF6B6B;
        String text = ping <= 0 ? "?" : Integer.toString(ping);
        Minecraft client = Minecraft.getInstance();
        Ui.big(graphics, client.font, text, x + width - Math.round(client.font.width(text) * 0.75F) - 1, y + 2, 0.75F, colour);
    }
}
