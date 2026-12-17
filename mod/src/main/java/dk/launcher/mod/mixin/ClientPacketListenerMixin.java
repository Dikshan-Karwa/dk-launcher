package dk.launcher.mod.mixin;

import dk.launcher.mod.hud.Stats;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.network.protocol.game.ClientboundSetTimePacket;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Reads the server's tick count for the TPS display. */
@Mixin(ClientPacketListener.class)
public abstract class ClientPacketListenerMixin {
    @Inject(method = "handleSetTime", at = @At("TAIL"))
    private void dklauncher$time(ClientboundSetTimePacket packet, CallbackInfo info) {
        Stats.serverTime(packet.gameTime());
    }
}
