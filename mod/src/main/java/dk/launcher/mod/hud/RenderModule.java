package dk.launcher.mod.hud;

import net.minecraft.world.item.Item;

/** A mod that is only a switch: what it does lives in a mixin that asks Hud.active(id). */
final class RenderModule extends ToolModule {
    RenderModule(String id, String name, Item icon, Category category, Setting... options) {
        super(id, name, icon, category);
        if (options.length > 0) {
            with(options);
        }
    }
}
