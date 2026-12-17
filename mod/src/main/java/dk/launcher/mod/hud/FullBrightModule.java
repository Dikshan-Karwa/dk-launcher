package dk.launcher.mod.hud;

import net.minecraft.client.Minecraft;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.item.Items;

/**
 * Makes everything bright by giving you a quiet, client-side night vision effect that no one else
 * sees. Some servers do not allow brightness mods.
 */
final class FullBrightModule extends ToolModule {
    private boolean applied;

    FullBrightModule() {
        super("fullbright", "Full Bright", Items.LANTERN, Category.GAMEPLAY);
        hotkey(org.lwjgl.glfw.GLFW.GLFW_KEY_B, false);
    }

    @Override
    public void tick(Minecraft client) {
        if (client.player == null) {
            this.applied = false;
            return;
        }
        MobEffectInstance current = client.player.getEffect(MobEffects.NIGHT_VISION);
        // A real potion that lasts a while is left alone.
        if (current != null && !this.applied && current.getDuration() > 1200) {
            return;
        }
        if (current == null || current.getDuration() < 1000) {
            client.player.addEffect(new MobEffectInstance(MobEffects.NIGHT_VISION, 2400, 0, true, false, false));
            this.applied = true;
        }
    }

    @Override
    public void switched(Minecraft client, boolean on) {
        if (!on && this.applied && client.player != null) {
            client.player.removeEffectNoUpdate(MobEffects.NIGHT_VISION);
        }
        if (!on) {
            this.applied = false;
        }
    }
}
