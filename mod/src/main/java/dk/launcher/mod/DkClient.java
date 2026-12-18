package dk.launcher.mod;

import com.mojang.blaze3d.platform.InputConstants;
import dk.launcher.mod.hud.Hud;
import dk.launcher.mod.hud.HudModule;
import dk.launcher.mod.hud.HudModules;
import dk.launcher.mod.hud.AutoGgModule;
import dk.launcher.mod.hud.Stats;
import dk.launcher.mod.hud.Tooltips;
import dk.launcher.mod.ui.Gfx;
import dk.launcher.mod.ui.ModMenuScreen;
import dk.launcher.mod.ui.TitleLayout;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientLifecycleEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents;
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.fabricmc.fabric.api.event.Event;
import net.fabricmc.fabric.api.event.player.AttackEntityCallback;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.resources.Identifier;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.LivingEntity;
import org.lwjgl.glfw.GLFW;

public final class DkClient implements ClientModInitializer {
    private static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(Identifier.fromNamespaceAndPath("dklauncher", "main"));

    private static KeyMapping key(String name, int code) {
        return KeyBindingHelper.registerKeyBinding(new KeyMapping(name, InputConstants.Type.KEYSYM, code, CATEGORY));
    }

    @Override
    public void onInitializeClient() {
        dk.launcher.mod.ui.WindowIcon.install();
        KeyMapping menu = key("key.dklauncher.menu", GLFW.GLFW_KEY_RIGHT_SHIFT);
        for (HudModule module : HudModules.ALL) {
            if (module.defaultKey != 0) {
                module.key = key("key.dklauncher." + module.id, module.defaultKey);
            }
            module.registerKeys((name, code) -> {
                KeyMapping extra = key(name, code);
                module.extraKeys.add(extra);
                return extra;
            });
        }

        ClientTickEvents.START_CLIENT_TICK.register(client -> {
            for (HudModule module : HudModules.ALL) {
                if (Hud.state(module).on) {
                    module.tickStart(client);
                }
            }
        });
        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            Stats.tick(client);
            ServerNote.tick(client);
            while (menu.consumeClick()) {
                if (client.screen == null) {
                    client.setScreen(new ModMenuScreen(null));
                }
            }
            for (HudModule module : HudModules.ALL) {
                if (module.key != null && !module.holdKey) {
                    while (module.key.consumeClick()) {
                        if (client.screen == null) {
                            module.pressed(client);
                        }
                    }
                }
                if (Hud.state(module).on) {
                    module.tick(client);
                }
            }
            SelfTest.tick(client);
        });
        ClientLifecycleEvents.CLIENT_STOPPING.register(client -> HudModules.ALL.forEach(module -> module.shutdown(client)));
        AttackEntityCallback.EVENT.register((player, level, hand, entity, hit) -> {
            if (level.isClientSide() && entity instanceof LivingEntity) {
                Stats.hit((LivingEntity) entity);
            }
            return InteractionResult.PASS;
        });

        Gfx.showHud(Hud::render);
        Tooltips.register();
        ClientReceiveMessageEvents.GAME.register((message, overlay) -> AutoGgModule.heard(message.getString()));

        // Runs after other mods have added their title screen buttons.
        Identifier late = Identifier.fromNamespaceAndPath("dklauncher", "late");
        ScreenEvents.AFTER_INIT.addPhaseOrdering(Event.DEFAULT_PHASE, late);
        ScreenEvents.AFTER_INIT.register(late, (client, screen, width, height) -> {
            if (screen instanceof TitleScreen && DkConfig.titleScreen()) {
                TitleLayout.apply(screen, width, height);
            }
        });
    }
}
