package dk.launcher.mod.hud;

import net.minecraft.client.Minecraft;
import net.minecraft.server.level.ParticleStatus;
import net.minecraft.world.item.Items;

/** Uses the game's own particle setting, and puts the old value back when switched off. */
final class ParticlesModule extends ToolModule {
    ParticlesModule() {
        super("particles", "Particle Effects", Items.BLAZE_POWDER, Category.VISUAL);
        with(new Setting.Choice("amount", "Amount", 0, "Reduced", "Minimal"));
    }

    private int wanted() {
        return 1 + setting("amount");
    }

    @Override
    public void tick(Minecraft client) {
        if (client.options.particles().get().ordinal() != wanted()) {
            client.options.particles().set(ParticleStatus.values()[wanted()]);
        }
    }

    @Override
    public void switched(Minecraft client, boolean on) {
        if (on) {
            Hud.put(this, "before", client.options.particles().get().ordinal());
            client.options.particles().set(ParticleStatus.values()[wanted()]);
        } else {
            client.options.particles().set(ParticleStatus.values()[Hud.setting(this, "before")]);
        }
    }
}
