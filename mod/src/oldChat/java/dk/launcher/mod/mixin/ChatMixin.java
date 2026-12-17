package dk.launcher.mod.mixin;

import dk.launcher.mod.hud.AutoGgModule;
import net.minecraft.client.gui.components.ChatComponent;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** 1.19 to 1.19.2 have no Fabric event for chat the game receives, so Auto GG listens here. */
@Mixin(ChatComponent.class)
public abstract class ChatMixin {
    @Inject(method = "addMessage(Lnet/minecraft/network/chat/Component;)V", at = @At("HEAD"))
    private void dklauncher$heard(Component message, CallbackInfo info) {
        AutoGgModule.heard(message.getString());
    }
}
