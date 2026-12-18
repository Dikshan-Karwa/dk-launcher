package dk.launcher.mod;

import com.mojang.authlib.GameProfile;
import com.mojang.blaze3d.platform.InputConstants;
import dk.launcher.mod.hud.Hud;
import dk.launcher.mod.hud.HudModule;
import dk.launcher.mod.hud.HudModules;
import dk.launcher.mod.ui.HudEditorScreen;
import dk.launcher.mod.ui.ModMenuScreen;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.stream.Collectors;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Screenshot;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.input.MouseButtonInfo;
import dk.launcher.mod.hud.AutoGgModule;
import dk.launcher.mod.hud.BlockOutline;
import dk.launcher.mod.ui.PostFx;
import dk.launcher.mod.hud.Freelook;
import dk.launcher.mod.hud.HitboxesModule;
import dk.launcher.mod.hud.Tooltips;
import dk.launcher.mod.hud.Waypoints;
import java.util.List;
import net.minecraft.client.CameraType;
import net.minecraft.world.Difficulty;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.flag.FeatureFlags;
import net.minecraft.world.level.GameType;
import net.minecraft.world.level.LevelSettings;
import net.minecraft.world.level.WorldDataConfiguration;
import net.minecraft.world.level.gamerules.GameRules;
import net.minecraft.world.level.levelgen.WorldOptions;
import net.minecraft.world.level.levelgen.presets.WorldPresets;
import org.lwjgl.glfw.GLFW;

/** Developer check only: with -Ddklauncher.selftest, visits our screens, saves screenshots and quits. */
public final class SelfTest {
    private static final boolean ON = FabricLoader.getInstance().isDevelopmentEnvironment()
            && Boolean.getBoolean("dklauncher.selftest");
    private static int loadingFrames;
    private static int menuTicks;
    private static int worldTicks;
    private static int baseFov;
    private static int framesBefore;

    private SelfTest() {
    }

    public static void loadingFrame() {
        if (ON && ++loadingFrames == 20) {
            save("loading.png");
        }
    }

    static void tick(Minecraft client) {
        if (!ON || client.getOverlay() != null) {
            return;
        }
        client.options.pauseOnLostFocus = false;
        if (client.level == null) {
            menu(client);
        } else if (client.player != null) {
            world(client);
        }
    }

    private static void menu(Minecraft client) {
        if (menuTicks == 0 && !(client.screen instanceof TitleScreen)) {
            return;
        }
        switch (++menuTicks) {
            case 40 -> save("title.png");
            case 42 -> {
                int left = client.screen.width / 2 - 90;
                int y = Math.max(10, client.screen.height / 2 - 100) + 62;
                click(client, left + 40, y + 86);
            }
            case 47 -> {
                check("Options button opens the game's options ", client.screen instanceof OptionsScreen);
                client.screen.onClose();
            }
            case 50 -> {
                // Makes a skin mod do its lookup, so its log shows the order it tries sources in.
                GameProfile me = new GameProfile(UUID.nameUUIDFromBytes("OfflinePlayer:DK_Tester".getBytes(StandardCharsets.UTF_8)), "DK_Tester");
                client.getSkinManager().get(me);
                client.setScreen(new ModMenuScreen(client.screen));
            }
            case 77 -> {
                ModMenuScreen shown = (ModMenuScreen) client.screen;
                int[] over = shown.cardRect(HudModules.ALL.get(3).id);
                shown.debugHover(over[0] + over[2] / 2, over[1] + over[3] / 2);
            }
            case 78 -> save("tip.png");
            case 79 -> ((ModMenuScreen) client.screen).debugHover(-1, -1);
            case 80 -> save("menu.png");
            case 82 -> clickThroughMenu(client);
            case 83 -> ((ModMenuScreen) client.screen).debugSearch("zoom");
            case 84 -> {
                int[] gear = ((ModMenuScreen) client.screen).gearRect("zoom");
                click(client, gear[0] + gear[2] / 2, gear[1] + gear[3] / 2);
            }
            case 86 -> save("gear.png");
            case 87 -> {
                ModMenuScreen shown = (ModMenuScreen) client.screen;
                int[] shut = shown.popupDone();
                click(client, shut[0] + shut[2] / 2, shut[1] + shut[3] / 2);
                shown.debugSearch("quick");
            }
            case 88 -> {
                int[] quickGear = ((ModMenuScreen) client.screen).gearRect("quickmessages");
                click(client, quickGear[0] + quickGear[2] / 2, quickGear[1] + quickGear[3] / 2);
            }
            case 89 -> save("gear-quick.png");
            case 90 -> {
                ((ModMenuScreen) client.screen).debugSearch("");
                Hud.preset(HudModules.ALL.stream().filter(HudModule::drawsHud).map(module -> module.id).collect(Collectors.toSet()));
                client.setScreen(new HudEditorScreen(client.screen));
            }
            case 120 -> save("editor.png");
            case 130 -> client.createWorldOpenFlows().createFreshLevel("dk-selftest",
                    new LevelSettings("dk-selftest", GameType.CREATIVE, false, Difficulty.PEACEFUL, true,
                            new GameRules(FeatureFlags.DEFAULT_FLAGS), WorldDataConfiguration.DEFAULT),
                    new WorldOptions(1L, false, false), WorldPresets::createFlatWorldDimensions, new TitleScreen());
            default -> { }
        }
    }

    private static void world(Minecraft client) {
        switch (++worldTicks) {
            case 20 -> {
                client.setScreen(null);
                Hud.preset(java.util.Set.of("fps", "coordinates", "direction", "keystrokes", "armor", "held", "saturation"));
            }
            case 30 -> {
                baseFov = client.options.fov().get();
                Hud.setOn(HudModules.byId("zoom"), true);
                HudModules.byId("zoom").key.setDown(true);
            }
            case 45 -> check("Zoom narrows the view", client.options.fov().get() < baseFov);
            case 50 -> HudModules.byId("zoom").key.setDown(false);
            case 75 -> {
                check("Zoom puts the view back", client.options.fov().get() == baseFov);
                Hud.setOn(HudModules.byId("zoom"), false);
                Hud.setOn(HudModules.byId("fullbright"), true);
            }
            case 90 -> {
                check("Full Bright lights things up", client.player.hasEffect(MobEffects.NIGHT_VISION));
                Hud.setOn(HudModules.byId("fullbright"), false);
            }
            case 95 -> {
                check("Full Bright switches off cleanly", !client.player.hasEffect(MobEffects.NIGHT_VISION));
                Hud.setOn(HudModules.byId("autosprint"), true);
                client.options.keyUp.setDown(true);
            }
            case 105 -> {
                check("Auto Sprint holds the sprint key", client.options.keySprint.isDown());
                client.options.keyUp.setDown(false);
                Hud.setOn(HudModules.byId("autosprint"), false);
                Hud.setOn(HudModules.byId("togglesneak"), true);
            }
            case 115 -> {
                check("Toggle Sneak turns the game's option on", client.options.toggleCrouch().get());
                Hud.setOn(HudModules.byId("togglesneak"), false);
            }
            case 125 -> check("Toggle Sneak turns it off again", !client.options.toggleCrouch().get());
            case 130 -> Hud.setOn(HudModules.byId("hitboxes"), true);
            case 138 -> {
                check("Hitboxes turn on", HitboxesModule.shown(client));
                Hud.setOn(HudModules.byId("hitboxes"), false);
                Hud.setOn(HudModules.byId("timechanger"), true);
            }
            case 146 -> {
                check("Time Changer fixes the time", client.level.getDayTime() % 24000L == 6000L);
                Hud.setOn(HudModules.byId("timechanger"), false);
                Hud.setOn(HudModules.byId("freelook"), true);
                HudModules.byId("freelook").key.setDown(true);
            }
            case 152 -> {
                check("Freelook turns the camera loose", Freelook.active() && client.options.getCameraType() == CameraType.THIRD_PERSON_BACK);
                HudModules.byId("freelook").key.setDown(false);
            }
            case 158 -> {
                check("Freelook gives the view back", !Freelook.active() && client.options.getCameraType() == CameraType.FIRST_PERSON);
                Hud.setOn(HudModules.byId("freelook"), false);
                Hud.setOn(HudModules.byId("particles"), true);
            }
            case 164 -> {
                check("Particle Effects lowers the game's setting", client.options.particles().get().ordinal() > 0);
                Hud.setOn(HudModules.byId("particles"), false);
            }
            case 168 -> {
                check("Particle Effects puts it back", client.options.particles().get().ordinal() == 0);
                check("Auto GG knows a win", AutoGgModule.announcesWin("You won the game!") && !AutoGgModule.announcesWin("hello there"));
                ItemStack box = new ItemStack(Items.SHULKER_BOX);
                dk.launcher.mod.hud.ShulkerContents.put(box, new ItemStack(Items.DIAMOND, 5));
                check("Shulker Preview lists what is inside", Tooltips.contents(box).size() == 1 && Tooltips.contents(box).get(0).contains("5x"));
                Waypoints.add(client);
                boolean added = Waypoints.here(client).size() == 1;
                Waypoints.removeNearest(client);
                check("Waypoints add and remove", added && Waypoints.here(client).isEmpty());
                Hud.setOn(HudModules.byId("crosshair"), true);
                Hud.setOn(HudModules.byId("damage"), true);
            }
            case 170 -> {
                // Look down, so there is a block to outline and grass to take the colour from.
                client.player.setXRot(70.0F);
                Hud.setOn(HudModules.byId("blockoverlay"), true);
            }
            case 180 -> {
                check("Block Overlay recolours the outline", BlockOutline.recoloured > 0);
                save("outline.png");
            }
            case 182 -> {
                Hud.put(HudModules.byId("colorsaturation"), "amount", 0);
                Hud.setOn(HudModules.byId("colorsaturation"), true);
            }
            case 188 -> {
                check("Color Saturation at 0 makes the world grey (" + PostFx.sample[0] + " " + PostFx.sample[1] + " " + PostFx.sample[2]
                        + ", error " + PostFx.error + ")", PostFx.drawn > 0 && PostFx.error == 0
                        && Math.abs(PostFx.sample[0] - PostFx.sample[1]) < 3 && Math.abs(PostFx.sample[1] - PostFx.sample[2]) < 3);
                save("grey.png");
            }
            case 190 -> {
                framesBefore = PostFx.drawn;
                Hud.put(HudModules.byId("colorsaturation"), "amount", 130);
                Hud.setOn(HudModules.byId("motionblur"), true);
            }
            case 193 -> client.player.setYRot(client.player.getYRot() + 40.0F);
            case 194 -> save("blur.png");
            case 197 -> {
                check("Motion Blur draws without an error", PostFx.drawn > framesBefore && PostFx.error == 0);
                Hud.setOn(HudModules.byId("motionblur"), false);
                Hud.setOn(HudModules.byId("colorsaturation"), false);
                Hud.setOn(HudModules.byId("blockoverlay"), false);
                client.player.setXRot(0.0F);
            }
            case 200 -> save("world.png");
            case 210 -> KeyMapping.click(InputConstants.Type.KEYSYM.getOrCreate(GLFW.GLFW_KEY_RIGHT_SHIFT));
            case 215 -> check("Right Shift opens the menu", client.screen instanceof ModMenuScreen);
            case 240 -> save("menu-ingame.png");
            case 260 -> client.stop();
            default -> { }
        }
    }

    /** Clicks our menu where a player would, using the positions its layout produces. */
    private static void clickThroughMenu(Minecraft client) {
        ModMenuScreen menu = (ModMenuScreen) client.screen;
        HudModule fps = HudModules.ALL.get(0);
        boolean before = Hud.state(fps).on;
        int[] card = menu.cardRect(fps.id);
        click(client, card[0] + card[2] / 2, card[1] + card[3] / 2);
        check("clicking a card switches it", Hud.state(fps).on != before);
        click(client, card[0] + card[2] / 2, card[1] + card[3] / 2);
        check("clicking it again switches it back", Hud.state(fps).on == before);

        int[] gear = menu.gearRect(fps.id);
        click(client, gear[0] + gear[2] / 2, gear[1] + gear[3] / 2);
        int[] size = menu.sizeSegment(2);
        click(client, size[0] + size[2] / 2, size[1] + size[3] / 2);
        check("the gear changes the size", Hud.state(fps).scale == 2);
        int[] done = menu.popupDone();
        click(client, done[0] + done[2] / 2, done[1] + done[3] / 2);
        click(client, card[0] + card[2] / 2, card[1] + card[3] / 2);
        check("Done closes the gear box", Hud.state(fps).on != before);

        int[] rail = menu.railRect(1);
        click(client, rail[0] + rail[2] / 2, rail[1] + rail[3] / 2);
        check("Edit HUD opens the editor", client.screen instanceof HudEditorScreen);
        Screen editor = client.screen;
        Hud.state(fps).on = true;
        int[] at = Hud.bounds(fps, client, editor.width, editor.height, true);
        editor.mouseClicked(event(at[0] + 3, at[1] + 3), false);
        editor.mouseDragged(event(editor.width / 2.0, 40), 0, 0);
        editor.mouseReleased(event(editor.width / 2.0, 40));
        check("dragging moves a module", Hud.state(fps).x > 0.3F);
        editor.onClose();
        check("closing the editor returns to the menu", client.screen instanceof ModMenuScreen);

        check("every mod says what it does", HudModules.ALL.stream().noneMatch(module -> module.description().isEmpty()));
        menu = (ModMenuScreen) client.screen;
        menu.debugSearch("quick");
        int[] quickGear = menu.gearRect("quickmessages");
        click(client, quickGear[0] + quickGear[2] / 2, quickGear[1] + quickGear[3] / 2);
        check("Quick Messages opens four text boxes", menu.textBoxCount() == 4);
        int[] quickDone = menu.popupDone();
        click(client, quickDone[0] + quickDone[2] / 2, quickDone[1] + quickDone[3] / 2);
        check("closing the box removes the text boxes", menu.textBoxCount() == 0);
        menu.debugSearch("");
        HudModule quick = HudModules.byId("quickmessages");
        Hud.putText(quick, "m1", "my own words");
        check("Quick Messages keeps your own text", Hud.text(quick, "m1").equals("my own words") && Hud.text(quick, "m2").equals("Good luck!"));
        KeyMapping first = quick.extraKeys.get(0);
        ModMenuScreen.bind(first, GLFW.GLFW_KEY_J);
        check("a key can be changed from the menu", first.getTranslatedKeyMessage().getString().equalsIgnoreCase("J"));
        ModMenuScreen.bind(first, InputConstants.KEY_ESCAPE);
        check("Escape leaves a key unbound", first.isUnbound());
        Hud.reset();
    }

    private static MouseButtonEvent event(double x, double y) {
        return new MouseButtonEvent(x, y, new MouseButtonInfo(0, 0));
    }

    private static void click(Minecraft client, double x, double y) {
        client.screen.mouseClicked(event(x, y), false);
    }

    private static void check(String what, boolean passed) {
        System.out.println("DKTEST " + (passed ? "PASS " : "FAIL ") + what);
    }

    private static void save(String name) {
        Minecraft client = Minecraft.getInstance();
        // Queued, so it runs once the current frame has actually been drawn.
        client.schedule(() -> Screenshot.grab(client.gameDirectory, name, client.getMainRenderTarget(), 1, message -> { }));
    }
}
