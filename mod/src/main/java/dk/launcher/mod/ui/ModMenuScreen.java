package dk.launcher.mod.ui;

import com.mojang.blaze3d.platform.InputConstants;
import dk.launcher.mod.DkConfig;
import dk.launcher.mod.hud.Category;
import dk.launcher.mod.hud.Descriptions;
import dk.launcher.mod.hud.Hud;
import dk.launcher.mod.hud.HudModule;
import dk.launcher.mod.hud.HudModules;
import dk.launcher.mod.hud.Setting;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.BooleanSupplier;
import java.util.stream.Collectors;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

/** The mod menu: a tile for everything that can be switched on or off, with a settings box for each. */
public final class ModMenuScreen extends DkScreen {
    private enum Tab {
        ALL("All"), HUD("HUD"), VISUAL("Visual"), GAMEPLAY("Gameplay"), PRESETS("Presets");

        final String label;

        Tab(String label) {
            this.label = label;
        }
    }

    private enum Kind { BACKGROUND, COLOUR, SIZE, SETTING, KEY }

    private record Card(String id, String name, Item icon, Tab tab, BooleanSupplier on, Runnable click, HudModule module, String info) {
    }

    private record Row(Kind kind, String label, Setting setting, KeyMapping mapping) {
    }

    private static final int RAIL = 74;
    private static final int CARD_H = 44;
    private static final int GAP = 6;
    private static final int MIN_CARD = 128;
    private static final int POPUP_W = 240;
    private static final int ROW_H = 22;

    private Tab tab = Tab.ALL;
    private String search = "";
    private float scroll;
    private float shown;
    private HudModule editing;
    private List<String> about = List.of();
    private final Map<String, EditBox> boxes = new HashMap<>();
    private KeyMapping listening;
    private int fakeX = -1;
    private int fakeY = -1;
    private int dragging = -1;
    private long lastFrame = System.nanoTime();
    private final Map<String, float[]> motion = new HashMap<>();
    private EditBox searchBox;
    private int left;
    private int top;
    private int panelW;
    private int panelH;
    private int gridL;
    private int gridT;
    private int gridR;
    private int gridB;
    private int cols;
    private int cardW;

    public ModMenuScreen(Screen parent) {
        super("DK mods", parent);
    }

    @Override
    protected void init() {
        layout();
        this.searchBox = new EditBox(this.font, 0, 0, 100, 22, Component.literal("Search mods"));
        this.searchBox.setBordered(false);
        this.searchBox.setHint(Component.literal("Search mods..."));
        this.searchBox.setValue(this.search);
        this.searchBox.setResponder(text -> {
            this.search = text;
            this.scroll = 0;
        });
        this.addRenderableWidget(this.searchBox);
        layout();
        buildTextBoxes();
    }

    private void layout() {
        this.panelW = Math.min(540, this.width - 16);
        this.panelH = Math.min(336, this.height - 16);
        this.left = (this.width - this.panelW) / 2;
        this.top = (this.height - this.panelH) / 2;
        this.gridL = this.left + RAIL + 10;
        this.gridR = this.left + this.panelW - 12;
        this.gridT = this.top + 64;
        this.gridB = this.top + this.panelH - 10;
        this.cols = Math.max(1, (this.gridR - this.gridL + GAP) / (MIN_CARD + GAP));
        this.cardW = (this.gridR - this.gridL - (this.cols - 1) * GAP) / this.cols;
        if (this.searchBox != null) {
            int fieldX = fieldX();
            this.searchBox.setX(fieldX + 22);
            this.searchBox.setY(this.top + 17);
            this.searchBox.setWidth(resetX() - 8 - fieldX - 26);
        }
    }

    private int fieldX() {
        return this.left + RAIL + 92;
    }

    private int resetX() {
        return this.left + this.panelW - 8 - 22 - 6 - 52;
    }

    private int closeX() {
        return this.left + this.panelW - 8 - 22;
    }

    private static Tab tabOf(Category category) {
        return switch (category) {
            case HUD -> Tab.HUD;
            case VISUAL -> Tab.VISUAL;
            case GAMEPLAY -> Tab.GAMEPLAY;
        };
    }

    private List<Card> allCards() {
        List<Card> all = new ArrayList<>();
        for (HudModule module : HudModules.ALL) {
            all.add(new Card(module.id, module.name, module.icon, tabOf(module.category), () -> Hud.state(module).on,
                    () -> Hud.setOn(module, !Hud.state(module).on), module, module.description()));
        }
        all.add(new Card("title", "Title Screen", Items.PAINTING, Tab.VISUAL, DkConfig::titleScreen,
                () -> DkConfig.setTitleScreen(!DkConfig.titleScreen()), null, Descriptions.of("title")));
        all.add(new Card("loading", "Loading Screen", Items.GLOWSTONE, Tab.VISUAL, DkConfig::loadingScreen,
                () -> DkConfig.setLoadingScreen(!DkConfig.loadingScreen()), null, Descriptions.of("loading")));
        all.add(preset("none", "All off", Items.BARRIER, Set.of()));
        all.add(preset("basics", "Basics", Items.BOOK, Set.of("fps", "coordinates", "direction")));
        all.add(preset("combat", "Combat info", Items.IRON_SWORD, Set.of("fps", "ping", "cps", "keystrokes", "armor", "effects")));
        all.add(preset("everything", "Everything", Items.CHEST,
                HudModules.ALL.stream().filter(HudModule::drawsHud).map(module -> module.id).collect(Collectors.toSet())));
        return all;
    }

    private static Card preset(String id, String name, Item icon, Set<String> ids) {
        return new Card(id, name, icon, Tab.PRESETS, () -> false, () -> Hud.preset(ids), null, Descriptions.of(id));
    }

    private List<Card> cards() {
        String wanted = this.search.toLowerCase(Locale.ROOT);
        return allCards().stream()
                .filter(card -> this.tab == Tab.ALL ? card.tab() != Tab.PRESETS : card.tab() == this.tab)
                .filter(card -> card.name().toLowerCase(Locale.ROOT).contains(wanted))
                .toList();
    }

    private int count(Tab of) {
        return (int) allCards().stream().filter(card -> of == Tab.ALL ? card.tab() != Tab.PRESETS : card.tab() == of).count();
    }

    private int maxScroll(int count) {
        int rows = (count + this.cols - 1) / this.cols;
        return Math.max(0, rows * (CARD_H + GAP) - GAP - (this.gridB - this.gridT));
    }

    /** Left, top, width and height of the tile at this place in the grid. */
    private int[] cardAt(int index) {
        return new int[] {this.gridL + (index % this.cols) * (this.cardW + GAP),
            this.gridT + (index / this.cols) * (CARD_H + GAP) - Math.round(this.shown), this.cardW, CARD_H};
    }

    private int[] railAt(int index) {
        return new int[] {this.left + 6, this.top + 52 + index * 42, RAIL - 12, 38};
    }

    private int tabX(int index) {
        int x = this.gridL;
        for (int i = 0; i < index; i++) {
            x += tabWidth(Tab.values()[i]) + 4;
        }
        return x;
    }

    private int tabWidth(Tab each) {
        return this.font.width(each.label + " " + count(each)) + 18;
    }

    // ---- Drawing ----

    @Override
    public void render(GuiGraphics graphics, int mouseX, int mouseY, float delta) {
        layout();
        if (this.fakeX >= 0) {
            mouseX = this.fakeX;
            mouseY = this.fakeY;
        }
        long now = System.nanoTime();
        float dt = Math.min(0.1F, (now - this.lastFrame) / 1.0e9F);
        this.lastFrame = now;
        this.scroll = net.minecraft.util.Mth.clamp(this.scroll, 0.0F, (float) maxScroll(cards().size()));
        this.shown += (this.scroll - this.shown) * Math.min(1.0F, dt * 16.0F);
        int hoverX = this.editing == null ? mouseX : -1;
        int hoverY = this.editing == null ? mouseY : -1;

        Ui.rounded(graphics, this.left - 2, this.top - 1, this.panelW + 4, this.panelH + 5, 9, 0x30000000);
        Ui.rounded(graphics, this.left - 1, this.top, this.panelW + 2, this.panelH + 3, 8, 0x40000000);
        Ui.roundedGradient(graphics, this.left, this.top, this.panelW, this.panelH, 7, Ui.PANEL_TOP, Ui.PANEL_BOTTOM);
        Ui.ring(graphics, this.left, this.top, this.panelW, this.panelH, 7, 0x2EFFFFFF);
        drawRail(graphics, hoverX, hoverY);
        drawHeader(graphics, hoverX, hoverY);

        List<Card> cards = cards();
        for (Tab each : Tab.values()) {
            int x = tabX(each.ordinal());
            boolean selected = this.tab == each;
            Ui.chip(graphics, this.font, each.label + " " + count(each), x, this.top + 40, tabWidth(each), 16, selected, hoverX, hoverY);
        }

        graphics.enableScissor(this.gridL - 2, this.gridT, this.gridR + 2, this.gridB);
        for (int i = 0; i < cards.size(); i++) {
            int[] at = cardAt(i);
            if (at[1] + CARD_H >= this.gridT && at[1] <= this.gridB) {
                drawCard(graphics, cards.get(i), at, hoverX, hoverY, dt);
            }
        }
        if (cards.isEmpty()) {
            Ui.centred(graphics, this.font, "Nothing found", (this.gridL + this.gridR) / 2, this.gridT + 30, Ui.MUTED);
        }
        graphics.disableScissor();

        int hidden = maxScroll(cards.size());
        if (hidden > 0) {
            int view = this.gridB - this.gridT;
            int bar = Math.max(18, view * view / (view + hidden));
            int barTop = this.gridT + (int) ((view - bar) * (this.shown / hidden));
            Ui.rounded(graphics, this.gridR + 4, barTop, 3, bar, 1, 0x55FFFFFF);
        }

        super.render(graphics, mouseX, mouseY, delta);
        if (this.editing == null && mouseY >= this.gridT && mouseY < this.gridB) {
            for (int i = 0; i < cards.size(); i++) {
                int[] at = cardAt(i);
                if (Ui.inside(mouseX, mouseY, at[0], at[1], at[2], at[3])) {
                    drawTip(graphics, cards.get(i).info(), mouseX, mouseY);
                    break;
                }
            }
        }
        if (this.editing != null) {
            drawPopup(graphics, mouseX, mouseY);
        }
    }

    private void drawRail(GuiGraphics graphics, int hoverX, int hoverY) {
        Ui.rounded(graphics, this.left, this.top, RAIL, this.panelH, 7, Ui.RAIL);
        graphics.fill(this.left + RAIL - 8, this.top, this.left + RAIL, this.top + this.panelH, Ui.RAIL);
        graphics.fill(this.left + RAIL, this.top + 8, this.left + RAIL + 1, this.top + this.panelH - 8, 0x1CFFFFFF);
        Ui.badge(graphics, this.left + (RAIL - 30) / 2, this.top + 10, 30);
        String[] labels = {"Mods", "Edit HUD", "Options"};
        for (int i = 0; i < 3; i++) {
            int[] at = railAt(i);
            boolean selected = i == 0;
            boolean hover = Ui.inside(hoverX, hoverY, at[0], at[1], at[2], at[3]);
            if (selected || hover) {
                Ui.rounded(graphics, at[0], at[1], at[2], at[3], 5, selected ? 0xFF171E2D : 0xFF121826);
            }
            if (selected) {
                Ui.rounded(graphics, at[0], at[1] + 8, 2, at[3] - 16, 1, Ui.ACCENT);
            }
            int colour = selected ? Ui.ACCENT : hover ? Ui.TEXT : Ui.MUTED;
            glyph(graphics, i, at[0] + (at[2] - 14) / 2, at[1] + 6, colour);
            Ui.centred(graphics, this.font, labels[i], at[0] + at[2] / 2, at[1] + 24, selected ? Ui.TEXT : colour);
        }
        Ui.big(graphics, this.font, "v" + DkConfig.version(), this.left + 10, this.top + this.panelH - 14, 0.75F, 0xFF59627A);
    }

    private static void glyph(GuiGraphics graphics, int which, int x, int y, int colour) {
        switch (which) {
            case 0 -> {
                graphics.fill(x, y, x + 6, y + 6, colour);
                graphics.fill(x + 8, y, x + 14, y + 6, colour);
                graphics.fill(x, y + 8, x + 6, y + 14, colour);
                graphics.fill(x + 8, y + 8, x + 14, y + 14, colour);
            }
            case 1 -> {
                graphics.fill(x + 6, y + 1, x + 8, y + 13, colour);
                graphics.fill(x + 1, y + 6, x + 13, y + 8, colour);
                graphics.fill(x + 5, y + 1, x + 9, y + 2, colour);
                graphics.fill(x + 5, y + 12, x + 9, y + 13, colour);
                graphics.fill(x + 1, y + 5, x + 2, y + 9, colour);
                graphics.fill(x + 12, y + 5, x + 13, y + 9, colour);
            }
            default -> {
                graphics.fill(x, y + 2, x + 14, y + 4, colour);
                graphics.fill(x, y + 7, x + 14, y + 9, colour);
                graphics.fill(x, y + 12, x + 14, y + 14, colour);
                graphics.fill(x + 8, y + 1, x + 11, y + 5, Ui.TEXT);
                graphics.fill(x + 3, y + 6, x + 6, y + 10, Ui.TEXT);
                graphics.fill(x + 9, y + 11, x + 12, y + 15, Ui.TEXT);
            }
        }
    }

    private void drawHeader(GuiGraphics graphics, int hoverX, int hoverY) {
        int x = this.left + RAIL + 14;
        Ui.big(graphics, this.font, "Mods", x, this.top + 13, 1.4F, Ui.TEXT);
        String number = Integer.toString(count(Tab.ALL));
        int pillX = x + Math.round(this.font.width("Mods") * 1.4F) + 6;
        Ui.rounded(graphics, pillX, this.top + 14, this.font.width(number) + 8, 12, 5, 0xFF1F2738);
        graphics.drawString(this.font, number, pillX + 4, this.top + 16, Ui.ACCENT, false);

        int fx = fieldX();
        int fw = resetX() - 8 - fx;
        Ui.rounded(graphics, fx, this.top + 10, fw, 22, 5, 0xFF0D111B);
        Ui.ring(graphics, fx, this.top + 10, fw, 22, 5, this.searchBox != null && this.searchBox.isFocused() ? Ui.fade(Ui.ACCENT, 0.7F) : Ui.LINE);
        Ui.ring(graphics, fx + 7, this.top + 16, 7, 7, 3, Ui.MUTED);
        graphics.fill(fx + 13, this.top + 22, fx + 15, this.top + 24, Ui.MUTED);
        Ui.chip(graphics, this.font, "Reset", resetX(), this.top + 10, 52, 22, false, hoverX, hoverY);
        Ui.chip(graphics, this.font, "X", closeX(), this.top + 10, 22, 22, false, hoverX, hoverY);
    }

    private void drawCard(GuiGraphics graphics, Card card, int[] at, int mouseX, int mouseY, float dt) {
        boolean on = card.on().getAsBoolean();
        boolean preset = card.tab() == Tab.PRESETS;
        float[] state = this.motion.computeIfAbsent(card.id(), id -> new float[] {0.0F, on ? 1.0F : 0.0F});
        boolean hover = Ui.inside(mouseX, mouseY, at[0], at[1], at[2], at[3]) && mouseY >= this.gridT && mouseY < this.gridB;
        float rate = Math.min(1.0F, dt * 14.0F);
        state[0] += ((hover ? 1.0F : 0.0F) - state[0]) * rate;
        state[1] += ((on ? 1.0F : 0.0F) - state[1]) * rate;
        int x = at[0];
        int y = at[1];
        int w = at[2];

        Ui.rounded(graphics, x, y + 1, w, CARD_H, 6, 0x30000000);
        Ui.rounded(graphics, x, y, w, CARD_H, 6, Ui.mix(Ui.CARD, Ui.CARD_HOVER, state[0]));
        if (state[1] > 0.02F) {
            Ui.rounded(graphics, x, y, w, CARD_H, 6, Ui.fade(Ui.ACCENT, 0.07F * state[1]));
        }
        Ui.ring(graphics, x, y, w, CARD_H, 6, Ui.mix(Ui.mix(Ui.LINE, 0x44FFFFFF, state[0]), Ui.fade(Ui.ACCENT, 0.55F), state[1]));

        Ui.rounded(graphics, x + 7, y + 8, 28, 28, 7, Ui.mix(0xFF1A2031, 0xFF173B2D, state[1]));
        Ui.ring(graphics, x + 7, y + 8, 28, 28, 7, Ui.mix(0x1AFFFFFF, Ui.fade(Ui.ACCENT, 0.6F), state[1]));
        Gfx.push(graphics);
        Gfx.place(graphics, x + 11, y + 12, 1.25F);
        graphics.renderItem(new ItemStack(card.icon()), 0, 0);
        Gfx.pop(graphics);

        graphics.drawString(this.font, this.font.plainSubstrByWidth(card.name(), w - 44 - (card.module() != null ? 14 : 4)),
                x + 42, y + 9, Ui.TEXT, false);
        String note = preset ? "Preset" : on ? "On" : "Off";
        int noteColour = preset ? Ui.MUTED : on ? Ui.ACCENT : Ui.MUTED;
        graphics.drawString(this.font, note, x + 42, y + 24, noteColour, false);
        if (card.module() != null && card.module().key != null && card.module().defaultKey != 0) {
            String keyName = card.module().key.getTranslatedKeyMessage().getString();
            int kx = x + 42 + this.font.width(note) + 6;
            int kw = this.font.width(keyName) + 8;
            Ui.rounded(graphics, kx, y + 22, kw, 12, 3, 0xFF232B3E);
            graphics.drawString(this.font, keyName, kx + 4, y + 24, 0xFFC4CBDD, false);
        }
        if (preset) {
            graphics.drawString(this.font, "Apply", x + w - 8 - this.font.width("Apply"), y + 28, Ui.ACCENT, false);
        } else {
            Ui.toggle(graphics, x + w - 30, y + 28, state[1]);
        }
        if (card.module() != null && gear(card.module())) {
            boolean gear = Ui.inside(mouseX, mouseY, x + w - 17, y + 3, 14, 14);
            graphics.drawString(this.font, "⚙", x + w - 14, y + 6, gear ? Ui.ACCENT : 0xFF8590AA, false);
        }
    }

    // ---- The settings box ----

    private List<Row> rows() {
        List<Row> rows = new ArrayList<>();
        if (this.editing.drawsHud()) {
            rows.add(new Row(Kind.BACKGROUND, "Background", null, null));
            rows.add(new Row(Kind.COLOUR, "Colour", null, null));
            rows.add(new Row(Kind.SIZE, "Size", null, null));
        }
        for (Setting each : this.editing.settings()) {
            rows.add(new Row(Kind.SETTING, each.label, each, null));
        }
        if (this.editing.key != null) {
            rows.add(new Row(Kind.KEY, "Key", null, this.editing.key));
        }
        for (KeyMapping extra : this.editing.extraKeys) {
            rows.add(new Row(Kind.KEY, this.font.plainSubstrByWidth(Component.translatable(extra.getName()).getString(), 90), null, extra));
        }
        return rows;
    }

    private int[] popupBox() {
        int h = headH() + rows().size() * rowH() + 36;
        return new int[] {this.left + (this.panelW - POPUP_W) / 2, this.top + (this.panelH - h) / 2, POPUP_W, h};
    }

    /** Rows squeeze together a little when there are many and the window is small. */
    private int rowH() {
        int fit = (this.height - 8 - headH() - 36) / Math.max(1, rows().size());
        return Math.max(18, Math.min(ROW_H, fit));
    }

    /** Height of the title and the sentence under it, before the first row. */
    private int headH() {
        return 30 + (this.about.isEmpty() ? 0 : this.about.size() * 10 + 4);
    }

    private int[] doneRect(int[] box) {
        return new int[] {box[0] + (box[2] - 90) / 2, box[1] + box[3] - 28, 90, 20};
    }

    /** Where the control of a row is. Switch, colour squares, size steps, list or slider track. */
    private int[] control(int[] box, int index, Row row) {
        int y = box[1] + headH() + index * rowH();
        int right = box[0] + box[2] - 12;
        return switch (row.kind()) {
            case BACKGROUND -> new int[] {right - 22, y + 5, 22, 12};
            case COLOUR -> new int[] {right - 80, y + 3, 80, 16};
            case SIZE -> new int[] {right - 136, y + 3, 136, 16};
            case KEY -> new int[] {right - 104, y + 3, 104, 16};
            case SETTING -> {
                Setting setting = row.setting();
                if (setting instanceof Setting.Choice) {
                    yield new int[] {right - 104, y + 3, 104, 16};
                } else if (setting instanceof Setting.Text) {
                    yield new int[] {right - 120, y + 3, 120, 16};
                } else if (setting instanceof Setting.Slider) {
                    yield new int[] {right - 32 - 76, y + 8, 76, 6};
                }
                yield new int[] {right - 22, y + 5, 22, 12};
            }
        };
    }

    private void drawPopup(GuiGraphics graphics, int mouseX, int mouseY) {
        int[] box = popupBox();
        Hud.State state = Hud.state(this.editing);
        Gfx.raise(graphics);
        Ui.rounded(graphics, this.left, this.top, this.panelW, this.panelH, 7, 0xC4040509);
        Ui.rounded(graphics, box[0] - 1, box[1] + 1, box[2] + 2, box[3] + 2, 9, 0x44000000);
        Ui.roundedGradient(graphics, box[0], box[1], box[2], box[3], 8, 0xFF1C2333, 0xFF121722);
        Ui.ring(graphics, box[0], box[1], box[2], box[3], 8, 0x33FFFFFF);
        graphics.drawString(this.font, this.editing.name, box[0] + 12, box[1] + 10, Ui.TEXT, false);
        graphics.fill(box[0] + 12, box[1] + 22, box[0] + 12 + Math.min(40, this.font.width(this.editing.name)), box[1] + 23, Ui.ACCENT);
        for (int k = 0; k < this.about.size(); k++) {
            graphics.drawString(this.font, this.about.get(k), box[0] + 12, box[1] + 28 + k * 10, Ui.MUTED, false);
        }

        List<Row> rows = rows();
        for (int i = 0; i < rows.size(); i++) {
            Row row = rows.get(i);
            int[] c = control(box, i, row);
            graphics.drawString(this.font, row.label(), box[0] + 12, box[1] + headH() + i * rowH() + 7, 0xFFC4CBDD, false);
            switch (row.kind()) {
                case BACKGROUND -> Ui.toggle(graphics, c[0], c[1], state.background ? 1.0F : 0.0F);
                case COLOUR -> {
                    for (int k = 0; k < Hud.COLOURS.length; k++) {
                        int sx = c[0] + k * 16;
                        Ui.rounded(graphics, sx, c[1] + 2, 12, 12, 4, Hud.COLOURS[k]);
                        if (state.colour == k) {
                            Ui.ring(graphics, sx - 2, c[1], 16, 16, 5, 0xFFFFFFFF);
                        }
                    }
                }
                case SIZE -> {
                    for (int k = 0; k < Hud.SCALES.length; k++) {
                        Ui.chip(graphics, this.font, Math.round(Hud.SCALES[k] * 100) + "%", c[0] + k * 34, c[1], 32, 16,
                                state.scale == k, mouseX, mouseY);
                    }
                }
                case SETTING -> drawSetting(graphics, row.setting(), c, mouseX, mouseY);
                case KEY -> {
                    boolean waiting = this.listening == row.mapping();
                    Ui.chip(graphics, this.font, waiting ? "Press a key..." : row.mapping().getTranslatedKeyMessage().getString(),
                            c[0], c[1], c[2], c[3], waiting, mouseX, mouseY);
                }
            }
        }
        int[] done = doneRect(box);
        Ui.chip(graphics, this.font, "Done", done[0], done[1], done[2], done[3], true, mouseX, mouseY);
        Gfx.lower(graphics);
    }

    private void drawSetting(GuiGraphics graphics, Setting setting, int[] c, int mouseX, int mouseY) {
        int value = Hud.setting(this.editing, setting.key);
        if (setting instanceof Setting.Toggle) {
            Ui.toggle(graphics, c[0], c[1], value != 0 ? 1.0F : 0.0F);
        } else if (setting instanceof Setting.Choice choice) {
            Ui.chip(graphics, this.font, choice.options[Math.floorMod(value, choice.options.length)],
                    c[0], c[1], c[2], c[3], false, mouseX, mouseY);
        } else if (setting instanceof Setting.Text text) {
            EditBox field = this.boxes.get(text.key);
            Ui.rounded(graphics, c[0], c[1], c[2], c[3], 4, 0xFF0D111B);
            Ui.ring(graphics, c[0], c[1], c[2], c[3], 4, field != null && field.isFocused() ? Ui.fade(Ui.ACCENT, 0.7F) : Ui.LINE);
            if (field != null) {
                field.render(graphics, mouseX, mouseY, 0.0F);
            }
        } else if (setting instanceof Setting.Slider slider) {
            Ui.rounded(graphics, c[0], c[1], c[2], c[3], 3, 0xFF262E42);
            float t = (value - slider.min) / (float) (slider.max - slider.min);
            Ui.rounded(graphics, c[0], c[1], Math.max(4, Math.round(c[2] * t)), c[3], 3, Ui.ACCENT);
            Ui.rounded(graphics, c[0] + Math.round((c[2] - 6) * t), c[1] - 2, 6, 10, 3, 0xFFFFFFFF);
            graphics.drawString(this.font, value + slider.unit, c[0] + c[2] + 8, c[1] - 1, Ui.TEXT, false);
        }
    }

    private void clickPopup(double x, double y) {
        int[] box = popupBox();
        Hud.State state = Hud.state(this.editing);
        List<Row> rows = rows();
        KeyMapping before = this.listening;
        this.listening = null;
        for (int i = 0; i < rows.size(); i++) {
            Row row = rows.get(i);
            int[] c = control(box, i, row);
            switch (row.kind()) {
                case KEY -> {
                    if (Ui.inside(x, y, c[0], c[1], c[2], c[3])) {
                        this.listening = before == row.mapping() ? null : row.mapping();
                        return;
                    }
                }
                case BACKGROUND -> {
                    if (Ui.inside(x, y, c[0] - 6, c[1] - 4, c[2] + 12, c[3] + 8)) {
                        state.background = !state.background;
                        Hud.save();
                        return;
                    }
                }
                case COLOUR -> {
                    for (int k = 0; k < Hud.COLOURS.length; k++) {
                        if (Ui.inside(x, y, c[0] + k * 16 - 2, c[1], 16, 16)) {
                            state.colour = k;
                            Hud.save();
                            return;
                        }
                    }
                }
                case SIZE -> {
                    for (int k = 0; k < Hud.SCALES.length; k++) {
                        if (Ui.inside(x, y, c[0] + k * 34, c[1], 32, 16)) {
                            state.scale = k;
                            Hud.save();
                            return;
                        }
                    }
                }
                case SETTING -> {
                    if (clickSetting(row.setting(), c, i, x, y)) {
                        return;
                    }
                }
            }
        }
        int[] done = doneRect(box);
        if (Ui.inside(x, y, done[0], done[1], done[2], done[3]) || !Ui.inside(x, y, box[0], box[1], box[2], box[3])) {
            closeEditor();
        }
    }

    private void openEditor(HudModule module) {
        this.editing = module;
        this.about = wrap(module.description(), POPUP_W - 24);
        this.listening = null;
        this.setFocused(null);
        buildTextBoxes();
    }

    private void closeEditor() {
        for (EditBox field : this.boxes.values()) {
            this.removeWidget(field);
        }
        this.boxes.clear();
        this.setFocused(null);
        this.listening = null;
        this.editing = null;
        this.about = List.of();
        this.dragging = -1;
        Hud.save();
    }

    /** One text field for each text setting in the open box. The box draws them itself, above its own background. */
    private void buildTextBoxes() {
        this.boxes.clear();
        if (this.editing == null) {
            return;
        }
        int[] box = popupBox();
        List<Row> rows = rows();
        for (int i = 0; i < rows.size(); i++) {
            if (rows.get(i).setting() instanceof Setting.Text text) {
                int[] c = control(box, i, rows.get(i));
                EditBox field = new EditBox(this.font, c[0] + 5, c[1] + 4, c[2] - 10, 10, Component.literal(text.label));
                field.setBordered(false);
                field.setMaxLength(text.maxLength);
                field.setValue(Hud.text(this.editing, text.key));
                HudModule module = this.editing;
                String key = text.key;
                field.setResponder(value -> {
                    Hud.putText(module, key, value);
                    Hud.save();
                });
                this.boxes.put(text.key, field);
                this.addWidget(field);
            }
        }
    }

    private boolean textBoxUnder(double x, double y) {
        int[] box = popupBox();
        List<Row> rows = rows();
        for (int i = 0; i < rows.size(); i++) {
            if (rows.get(i).setting() instanceof Setting.Text) {
                int[] c = control(box, i, rows.get(i));
                if (Ui.inside(x, y, c[0], c[1], c[2], c[3])) {
                    return true;
                }
            }
        }
        return false;
    }

    /** Splits a sentence into lines no wider than this. */
    private List<String> wrap(String text, int width) {
        List<String> lines = new ArrayList<>();
        StringBuilder line = new StringBuilder();
        for (String word : text.split(" ")) {
            if (word.isEmpty()) {
                continue;
            }
            String next = line.length() == 0 ? word : line + " " + word;
            if (line.length() > 0 && this.font.width(next) > width) {
                lines.add(line.toString());
                line = new StringBuilder(word);
            } else {
                line = new StringBuilder(next);
            }
        }
        if (line.length() > 0) {
            lines.add(line.toString());
        }
        return lines;
    }

    /** The small note that shows what a tile does while the mouse is over it. */
    private void drawTip(GuiGraphics graphics, String text, int mouseX, int mouseY) {
        if (text == null || text.isEmpty()) {
            return;
        }
        List<String> lines = wrap(text, 170);
        int w = 12;
        for (String each : lines) {
            w = Math.max(w, this.font.width(each) + 12);
        }
        int h = lines.size() * 10 + 8;
        int x = Math.min(mouseX + 10, this.width - w - 4);
        int y = mouseY + 16;
        if (y + h > this.height - 4) {
            y = mouseY - h - 6;
        }
        Gfx.raise(graphics);
        Ui.rounded(graphics, x + 1, y + 2, w, h, 5, 0x66000000);
        Ui.rounded(graphics, x, y, w, h, 5, 0xF2141A28);
        Ui.ring(graphics, x, y, w, h, 5, 0x33FFFFFF);
        for (int k = 0; k < lines.size(); k++) {
            graphics.drawString(this.font, lines.get(k), x + 6, y + 5 + k * 10, 0xFFC4CBDD, false);
        }
        Gfx.lower(graphics);
    }

    /** Gives a key its new place and keeps it, the same way the game's Controls screen does. */
    public static void bind(KeyMapping mapping, int code) {
        mapping.setKey(code == InputConstants.KEY_ESCAPE ? InputConstants.UNKNOWN : InputConstants.Type.KEYSYM.getOrCreate(code));
        KeyMapping.resetMapping();
        net.minecraft.client.Minecraft.getInstance().options.save();
    }

    private boolean clickSetting(Setting setting, int[] c, int index, double x, double y) {
        if (setting instanceof Setting.Toggle toggle) {
            if (Ui.inside(x, y, c[0] - 6, c[1] - 4, c[2] + 12, c[3] + 8)) {
                Hud.put(this.editing, toggle.key, Hud.setting(this.editing, toggle.key) == 0 ? 1 : 0);
                Hud.save();
                return true;
            }
        } else if (setting instanceof Setting.Choice choice) {
            if (Ui.inside(x, y, c[0], c[1], c[2], c[3])) {
                Hud.put(this.editing, choice.key, (Hud.setting(this.editing, choice.key) + 1) % choice.options.length);
                Hud.save();
                return true;
            }
        } else if (setting instanceof Setting.Slider slider) {
            if (Ui.inside(x, y, c[0] - 4, c[1] - 6, c[2] + 8, c[3] + 12)) {
                this.dragging = index;
                slide(slider, c, x);
                return true;
            }
        }
        return false;
    }

    private void slide(Setting.Slider slider, int[] c, double x) {
        float t = net.minecraft.util.Mth.clamp((float) ((x - c[0]) / c[2]), 0.0F, 1.0F);
        int steps = Math.round(t * (slider.max - slider.min) / slider.step);
        Hud.put(this.editing, slider.key, Math.min(slider.max, slider.min + steps * slider.step));
    }

    // ---- Input ----

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubled) {
        double x = event.x();
        double y = event.y();
        if (event.button() != 0) {
            return super.mouseClicked(event, doubled);
        }
        if (this.editing != null) {
            if (textBoxUnder(x, y)) {
                this.listening = null;
                return super.mouseClicked(event, doubled);
            }
            this.setFocused(null);
            clickPopup(x, y);
            return true;
        }
        if (Ui.inside(x, y, railAt(1)[0], railAt(1)[1], railAt(1)[2], railAt(1)[3])) {
            this.minecraft.setScreen(new HudEditorScreen(this));
            return true;
        }
        if (Ui.inside(x, y, railAt(2)[0], railAt(2)[1], railAt(2)[2], railAt(2)[3])) {
            this.minecraft.setScreen(new OptionsScreen(this, this.minecraft.options));
            return true;
        }
        if (Ui.inside(x, y, resetX(), this.top + 10, 52, 22)) {
            Hud.reset();
            DkConfig.setTitleScreen(true);
            DkConfig.setLoadingScreen(true);
            return true;
        }
        if (Ui.inside(x, y, closeX(), this.top + 10, 22, 22)) {
            this.onClose();
            return true;
        }
        for (Tab each : Tab.values()) {
            if (Ui.inside(x, y, tabX(each.ordinal()), this.top + 40, tabWidth(each), 16)) {
                this.tab = each;
                this.scroll = 0;
                this.shown = 0;
                return true;
            }
        }
        if (y >= this.gridT && y < this.gridB) {
            List<Card> cards = cards();
            for (int i = 0; i < cards.size(); i++) {
                int[] at = cardAt(i);
                if (!Ui.inside(x, y, at[0], at[1], at[2], at[3])) {
                    continue;
                }
                Card card = cards.get(i);
                if (card.module() != null && hasGear(card) && Ui.inside(x, y, at[0] + at[2] - 18, at[1] + 2, 16, 16)) {
                    openEditor(card.module());
                } else {
                    card.click().run();
                }
                return true;
            }
        }
        return super.mouseClicked(event, doubled);
    }

    private static boolean hasGear(Card card) {
        return gear(card.module());
    }

    /** Whether the mod has anything to change: HUD look, its own settings or keys. */
    private static boolean gear(HudModule module) {
        return module.drawsHud() || !module.settings().isEmpty() || module.key != null || !module.extraKeys.isEmpty();
    }

    @Override
    public boolean mouseDragged(MouseButtonEvent event, double dragX, double dragY) {
        if (this.editing != null && this.dragging >= 0) {
            List<Row> rows = rows();
            if (this.dragging < rows.size() && rows.get(this.dragging).setting() instanceof Setting.Slider slider) {
                slide(slider, control(popupBox(), this.dragging, rows.get(this.dragging)), event.x());
            }
            return true;
        }
        return super.mouseDragged(event, dragX, dragY);
    }

    @Override
    public boolean mouseReleased(MouseButtonEvent event) {
        if (this.dragging >= 0) {
            this.dragging = -1;
            Hud.save();
            return true;
        }
        return super.mouseReleased(event);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        int code = event.key();
        if (this.listening != null) {
            bind(this.listening, code);
            this.listening = null;
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY, double horizontal, double vertical) {
        if (this.editing == null) {
            this.scroll = net.minecraft.util.Mth.clamp(this.scroll - (float) (vertical * 30), 0.0F, (float) maxScroll(cards().size()));
        }
        return true;
    }

    // ---- Where things are, for the developer self-test ----

    public void debugSearch(String text) {
        this.searchBox.setValue(text);
    }

    public int[] cardRect(String id) {
        List<Card> cards = cards();
        for (int i = 0; i < cards.size(); i++) {
            if (cards.get(i).id().equals(id)) {
                return cardAt(i);
            }
        }
        return null;
    }

    public int[] gearRect(String id) {
        int[] at = cardRect(id);
        return new int[] {at[0] + at[2] - 18, at[1] + 2, 16, 16};
    }

    public int[] railRect(int index) {
        return railAt(index);
    }

    public int[] sizeSegment(int index) {
        int[] box = popupBox();
        int[] c = control(box, 2, rows().get(2));
        return new int[] {c[0] + index * 34, c[1], 32, 16};
    }

    /** Pretends the mouse is here, so the self-test can see the note that shows on hover. -1 stops it. */
    public void debugHover(int x, int y) {
        this.fakeX = x;
        this.fakeY = y;
    }

    public int textBoxCount() {
        return this.boxes.size();
    }

    public int[] popupDone() {
        return doneRect(popupBox());
    }
}
