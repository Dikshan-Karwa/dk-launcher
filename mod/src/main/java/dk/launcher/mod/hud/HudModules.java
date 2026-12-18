package dk.launcher.mod.hud;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Util;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.item.PrimedTnt;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

/** Every mod, in the order the menu shows them. */
public final class HudModules {
    private static final String[] COMPASS = {"South", "South-West", "West", "North-West", "North", "North-East", "East", "South-East"};
    private static final String[] AXIS = {"+Z", "-X +Z", "-X", "-X -Z", "-Z", "+X -Z", "+X", "+X +Z"};
    private static final DateTimeFormatter CLOCK_24 = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter CLOCK_12 = DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH);

    public static final List<HudModule> ALL = create();

    private HudModules() {
    }

    public static HudModule byId(String id) {
        for (HudModule module : ALL) {
            if (module.id.equals(id)) {
                return module;
            }
        }
        return null;
    }

    /** The name of the biome the player stands in, or nothing. */
    static String biomeName(Minecraft client) {
        if (client.player == null || client.level == null) {
            return "";
        }
        return client.level.getBiome(client.player.blockPosition()).unwrapKey()
                .map(key -> Component.translatable(Util.makeDescriptionId("biome", key.identifier())).getString())
                .orElse("");
    }

    private static List<HudModule> create() {
        List<HudModule> list = new ArrayList<>();
        list.add(new TextModule("fps", "FPS", Items.ENDER_EYE, Category.HUD, 0, 0.01F, true,
                client -> List.of("FPS\t" + client.getFps()), "FPS\t240"));
        list.add(new CoordinatesModule());
        list.add(new TextModule("direction", "Direction", Items.COMPASS, Category.HUD, 0, 0.30F, true, client -> {
            if (client.player == null) {
                return List.of();
            }
            int index = Math.floorMod(Math.round(client.player.getYRot() / 45.0F), 8);
            return List.of("Facing\t" + COMPASS[index] + "  " + AXIS[index]);
        }, "Facing\tNorth  -Z"));
        list.add(new TextModule("biome", "Biome", Items.OAK_SAPLING, Category.HUD, 0, 0.37F, false, client -> {
            String name = biomeName(client);
            return name.isEmpty() ? List.of() : List.of("Biome\t" + name);
        }, "Biome\tPlains"));
        list.add(new TextModule("day", "Day Counter", Items.DAYLIGHT_DETECTOR, Category.HUD, 0, 0.44F, false,
                client -> client.level == null ? List.of() : List.of("Day\t" + client.level.getDayTime() / 24000L), "Day\t12"));
        list.add(new TextModule("speed", "Speed", Items.FEATHER, Category.HUD, 0, 0.51F, false,
                client -> client.player == null ? List.of() : List.of(String.format(Locale.ROOT, "Speed\t%.1f b/s", Stats.speed())),
                "Speed\t4.3 b/s"));
        list.add(new TextModule("ping", "Ping", Items.ENDER_PEARL, Category.HUD, 0, 0.58F, false, client -> {
            if (client.player == null || client.getCurrentServer() == null || client.getConnection() == null) {
                return List.of();
            }
            PlayerInfo info = client.getConnection().getPlayerInfo(client.player.getUUID());
            return info == null ? List.of() : List.of("Ping\t" + info.getLatency() + " ms");
        }, "Ping\t42 ms"));
        list.add(new TextModule("tps", "Server TPS", Items.REPEATER, Category.HUD, 0, 0.65F, false,
                client -> client.level == null || Stats.tps() < 0 ? List.of()
                        : List.of(String.format(Locale.ROOT, "TPS\t%.1f", Stats.tps())), "TPS\t20.0"));
        list.add(new TextModule("server", "Server Address", Items.NAME_TAG, Category.HUD, 1, 0.23F, false,
                client -> client.level == null || client.getCurrentServer() == null ? List.of()
                        : List.of("Server\t" + client.getCurrentServer().ip), "Server\tplay.example.net"));
        list.add(new TextModule("memory", "Memory Usage", Items.REDSTONE, Category.HUD, 1, 0.30F, false, client -> {
            Runtime runtime = Runtime.getRuntime();
            long used = (runtime.totalMemory() - runtime.freeMemory()) >> 20;
            return List.of("Memory\t" + used + " / " + (runtime.maxMemory() >> 20) + " MB");
        }, "Memory\t812 / 4096 MB"));
        list.add(new TextModule("clock", "Clock", Items.CLOCK, Category.HUD, 1, 0.02F, false,
                client -> List.of("Time\t" + LocalTime.now().format(Hud.flag("clock", "hour24") ? CLOCK_24 : CLOCK_12)),
                "Time\t6:30 PM").with(new Setting.Toggle("hour24", "24-hour clock", false)));
        list.add(new TextModule("session", "Session Time", Items.CAMPFIRE, Category.HUD, 1, 0.09F, false, client -> {
            long seconds = Stats.sessionSeconds();
            return List.of(String.format(Locale.ROOT, "Playing\t%d:%02d:%02d", seconds / 3600, seconds / 60 % 60, seconds % 60));
        }, "Playing\t1:05:12"));
        list.add(new TextModule("packs", "Resource Packs", Items.BOOKSHELF, Category.HUD, 1, 0.16F, false,
                client -> client.getResourcePackRepository().getSelectedPacks().stream()
                        .filter(pack -> pack.getId().startsWith("file/"))
                        .map(pack -> pack.getTitle().getString()).limit(4).toList(), "My Pack"));
        list.add(new TextModule("effects", "Potion Effects", Items.POTION, Category.HUD, 1, 0.41F, false, client -> {
            if (client.player == null) {
                return List.of();
            }
            return client.player.getActiveEffects().stream().filter(MobEffectInstance::isVisible).map(HudModules::effect).toList();
        }, "Speed 2\t2:30", "Night Vision\t7:12"));
        list.add(new TextModule("saturation", "Saturation", Items.COOKED_BEEF, Category.HUD, 1, 0.50F, false,
                client -> client.player == null ? List.of()
                        : List.of(String.format(Locale.ROOT, "Saturation\t%.1f", client.player.getFoodData().getSaturationLevel())),
                "Saturation\t4.2"));
        list.add(new ItemListModule("armor", "Armor Status", Items.IRON_CHESTPLATE, 1, 0.68F,
                client -> client.player == null ? List.of() : List.of(
                        client.player.getItemBySlot(EquipmentSlot.HEAD), client.player.getItemBySlot(EquipmentSlot.CHEST),
                        client.player.getItemBySlot(EquipmentSlot.LEGS), client.player.getItemBySlot(EquipmentSlot.FEET)),
                client -> List.of(new ItemStack(Items.IRON_HELMET), new ItemStack(Items.IRON_CHESTPLATE),
                        new ItemStack(Items.IRON_LEGGINGS), new ItemStack(Items.IRON_BOOTS))));
        list.add(new ItemListModule("held", "Held Item", Items.IRON_PICKAXE, 0.84F, 1,
                client -> client.player == null ? List.of() : List.of(client.player.getMainHandItem()),
                client -> List.of(new ItemStack(Items.IRON_PICKAXE))));
        list.add(new KeystrokesModule(0, 0.92F));
        list.add(new TextModule("cps", "CPS Counter", Items.LEVER, Category.HUD, 0.1F, 1, false,
                client -> List.of("CPS\tL " + Stats.clicksPerSecond(true) + "  R " + Stats.clicksPerSecond(false)), "CPS\tL 7  R 3"));
        list.add(new TextModule("combo", "Combo Counter", Items.IRON_SWORD, Category.HUD, 0.5F, 0.55F, false, client -> {
            int hits = Stats.combo();
            return hits == 0 ? List.of() : List.of("Combo\t" + hits);
        }, "Combo\t7"));
        list.add(new TextModule("durability", "Durability Warning", Items.ANVIL, Category.HUD, 0.5F, 0.63F, false,
                HudModules::lowDurability, "Iron Pickaxe\t12 left").with(new Setting.Slider("below", "Warn below", 5, 50, 5, "%", 15)));
        list.add(new TextModule("tnt", "TNT Timer", Items.TNT, Category.HUD, 0.5F, 0.48F, false, client -> {
            if (client.player == null || client.level == null) {
                return List.of();
            }
            List<PrimedTnt> near = client.level.getEntitiesOfClass(PrimedTnt.class, client.player.getBoundingBox().inflate(48));
            if (near.isEmpty()) {
                return List.of();
            }
            int soonest = near.stream().mapToInt(PrimedTnt::getFuse).min().orElse(0);
            return List.of(String.format(Locale.ROOT, "TNT\t%.1fs", soonest / 20.0) + (near.size() > 1 ? "  x" + near.size() : ""));
        }, "TNT\t2.3s  x4"));
        list.add(new TextModule("active", "Active Modules", Items.WRITABLE_BOOK, Category.HUD, 1, 0.55F, false,
                client -> ALL.stream().filter(module -> module.drawsHud() || module.category == Category.GAMEPLAY)
                        .filter(module -> !module.id.equals("active") && Hud.state(module).on).map(module -> module.name).limit(12).toList(),
                "FPS", "Coordinates", "Keystrokes"));
        list.add(new TextModule("damage", "Damage Indicator", Items.DIAMOND_SWORD, Category.HUD, 0.5F, 0.40F, false, client -> {
            String dealt = Stats.damageDealt();
            return dealt == null ? List.of() : List.of("Damage\t" + dealt);
        }, "Damage\t-6.0  (3.0 hearts)"));
        list.add(new WaypointsModule());
        list.add(new RenderModule("bossbar", "Hide Boss Bar", Items.WITHER_SKELETON_SKULL, Category.VISUAL));
        list.add(new RenderModule("scoreboard", "Hide Scoreboard", Items.OAK_SIGN, Category.VISUAL));
        list.add(new RenderModule("crosshair", "Crosshair", Items.TARGET, Category.VISUAL,
                new Setting.Choice("style", "Style", 0, "Cross", "Dot", "Plus", "Ring"),
                new Setting.Choice("colour", "Colour", 0, Hud.COLOUR_NAMES),
                new Setting.Slider("size", "Size", 1, 12, 1, "", 5),
                new Setting.Slider("gap", "Gap", 0, 8, 1, "", 2),
                new Setting.Slider("thickness", "Thickness", 1, 3, 1, "", 1),
                new Setting.Toggle("outline", "Outline", true)));
        list.add(new RenderModule("tabping", "Tab Ping", Items.LIGHTNING_ROD, Category.VISUAL));
        list.add(new RenderModule("lowfire", "Low Fire", Items.FLINT_AND_STEEL, Category.VISUAL,
                new Setting.Slider("lower", "Lower by", 0, 60, 5, "%", 25)));
        list.add(new RenderModule("hurtshake", "Remove Hurt Shake", Items.TOTEM_OF_UNDYING, Category.VISUAL));
        list.add(new RenderModule("smallitems", "Small Items", Items.WOODEN_SWORD, Category.VISUAL,
                new Setting.Slider("size", "Size", 40, 100, 5, "%", 75)));
        list.add(new RenderModule("shield", "Shield", Items.SHIELD, Category.VISUAL,
                new Setting.Slider("lower", "Lower by", 0, 40, 5, "%", 15)));
        list.add(new RenderModule("nametags", "Nametags", Items.PLAYER_HEAD, Category.VISUAL));
        list.add(new RenderModule("shulker", "Shulker Preview", Items.SHULKER_BOX, Category.VISUAL));
        list.add(new RenderModule("blockoverlay", "Block Overlay", Items.GLASS, Category.VISUAL,
                new Setting.Choice("colour", "Colour", 1, BlockOutline.NAMES),
                new Setting.Slider("opacity", "Opacity", 20, 100, 10, "%", 80)));
        list.add(new RenderModule("motionblur", "Motion Blur", Items.PHANTOM_MEMBRANE, Category.VISUAL,
                new Setting.Slider("strength", "Strength", 10, 90, 10, "%", 50)));
        list.add(new RenderModule("colorsaturation", "Color Saturation", Items.PAINTING, Category.VISUAL,
                new Setting.Slider("amount", "Amount", 0, 200, 10, "%", 130)));
        list.add(new ParticlesModule());
        list.add(new HitboxesModule());
        list.add(new TimeChangerModule());
        list.add(new FreelookModule());
        list.add(new AutoGgModule());
        list.add(new QuickMessagesModule());
        list.add(new AutoSprintModule());
        list.add(new ToggleSneakModule());
        list.add(new ZoomModule());
        list.add(new FullBrightModule());
        return List.copyOf(list);
    }

    private static List<String> lowDurability(Minecraft client) {
        if (client.player == null) {
            return List.of();
        }
        int limit = Hud.setting(byId("durability"), "below");
        List<String> low = new ArrayList<>();
        for (ItemStack stack : List.of(client.player.getMainHandItem(), client.player.getItemBySlot(EquipmentSlot.HEAD),
                client.player.getItemBySlot(EquipmentSlot.CHEST), client.player.getItemBySlot(EquipmentSlot.LEGS),
                client.player.getItemBySlot(EquipmentSlot.FEET))) {
            if (stack.isDamageableItem() && !stack.isEmpty()) {
                int left = stack.getMaxDamage() - stack.getDamageValue();
                if (left * 100 <= stack.getMaxDamage() * limit) {
                    low.add(stack.getHoverName().getString() + "\t" + left + " left");
                }
            }
        }
        return low;
    }

    private static String effect(MobEffectInstance effect) {
        String name = effect.getEffect().value().getDisplayName().getString();
        if (effect.getAmplifier() > 0) {
            name += " " + (effect.getAmplifier() + 1);
        }
        if (effect.isInfiniteDuration()) {
            return name;
        }
        int seconds = effect.getDuration() / 20;
        return String.format(Locale.ROOT, "%s\t%d:%02d", name, seconds / 60, seconds % 60);
    }
}
