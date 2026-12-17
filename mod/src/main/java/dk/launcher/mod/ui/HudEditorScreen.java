package dk.launcher.mod.ui;

import dk.launcher.mod.hud.Hud;
import dk.launcher.mod.hud.HudModule;
import dk.launcher.mod.hud.HudModules;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.MouseButtonEvent;

/** Drag the switched-on modules where you want them; scroll over one to resize it. */
public final class HudEditorScreen extends DkScreen {
    private static final int SNAP = 5;

    private HudModule dragging;
    private double grabX;
    private double grabY;

    public HudEditorScreen(Screen parent) {
        super("Edit HUD", parent);
    }

    @Override
    public void renderBackground(GuiGraphics graphics, int mouseX, int mouseY, float delta) {
        if (this.minecraft.level == null) {
            this.renderPanorama(graphics, delta);
        }
        graphics.fill(0, 0, this.width, this.height, 0x50000000);
    }

    private HudModule under(double x, double y) {
        HudModule found = null;
        for (HudModule module : HudModules.ALL) {
            if (!Hud.state(module).on) {
                continue;
            }
            int[] b = Hud.bounds(module, this.minecraft, this.width, this.height, true);
            if (Ui.inside(x, y, b[0], b[1], b[2], b[3])) {
                found = module;
            }
        }
        return found;
    }

    private int doneX() {
        return this.width / 2 - 64;
    }

    private int buttonsY() {
        return this.height - 34;
    }

    @Override
    public void render(GuiGraphics graphics, int mouseX, int mouseY, float delta) {
        HudModule hovered = this.dragging != null ? this.dragging : under(mouseX, mouseY);
        for (HudModule module : HudModules.ALL) {
            if (!Hud.state(module).on) {
                continue;
            }
            int[] b = Hud.bounds(module, this.minecraft, this.width, this.height, true);
            if (b[2] <= 0) {
                continue;
            }
            Hud.draw(module, graphics, this.minecraft, b, true);
            boolean hot = module == hovered;
            Ui.ring(graphics, b[0] - 2, b[1] - 2, b[2] + 4, b[3] + 4, 5, hot ? Ui.ACCENT : 0x66FFFFFF);
            if (hot) {
                int tag = this.font.width(module.name) + 10;
                int tagY = b[1] >= 18 ? b[1] - 17 : b[1] + b[3] + 4;
                Ui.rounded(graphics, b[0] - 2, tagY, tag, 13, 4, Ui.ACCENT);
                graphics.drawString(this.font, module.name, b[0] + 3, tagY + 3, Ui.INK, false);
            }
        }
        String hint = "Drag to move   -   Scroll over a module to resize";
        int hintW = this.font.width(hint) + 20;
        Ui.rounded(graphics, (this.width - hintW) / 2, 10, hintW, 18, 7, 0xC00B0E15);
        Ui.ring(graphics, (this.width - hintW) / 2, 10, hintW, 18, 7, Ui.LINE);
        Ui.centred(graphics, this.font, hint, this.width / 2, 15, Ui.TEXT);
        Ui.chip(graphics, this.font, "Done", doneX(), buttonsY(), 60, 20, true, mouseX, mouseY);
        Ui.chip(graphics, this.font, "Reset", doneX() + 68, buttonsY(), 60, 20, false, mouseX, mouseY);
        super.render(graphics, mouseX, mouseY, delta);
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubled) {
        if (event.button() != 0) {
            return super.mouseClicked(event, doubled);
        }
        if (Ui.inside(event.x(), event.y(), doneX(), buttonsY(), 60, 20)) {
            this.onClose();
            return true;
        }
        if (Ui.inside(event.x(), event.y(), doneX() + 68, buttonsY(), 60, 20)) {
            Hud.reset();
            return true;
        }
        HudModule module = under(event.x(), event.y());
        if (module != null) {
            int[] b = Hud.bounds(module, this.minecraft, this.width, this.height, true);
            this.dragging = module;
            this.grabX = event.x() - b[0];
            this.grabY = event.y() - b[1];
        }
        return true;
    }

    @Override
    public boolean mouseDragged(MouseButtonEvent event, double dragX, double dragY) {
        if (this.dragging == null) {
            return false;
        }
        int[] b = Hud.bounds(this.dragging, this.minecraft, this.width, this.height, true);
        Hud.State state = Hud.state(this.dragging);
        state.x = fraction(event.x() - this.grabX, this.width - b[2]);
        state.y = fraction(event.y() - this.grabY, this.height - b[3]);
        return true;
    }

    /** Position as a share of the free space, snapping to the edges and the centre. */
    private static float fraction(double position, int free) {
        if (free <= 0 || position < SNAP) {
            return 0;
        }
        if (position > free - SNAP) {
            return 1;
        }
        if (Math.abs(position - free / 2.0) < SNAP) {
            return 0.5F;
        }
        return (float) (position / free);
    }

    @Override
    public boolean mouseReleased(MouseButtonEvent event) {
        if (this.dragging != null) {
            this.dragging = null;
            Hud.save();
        }
        return true;
    }

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY, double horizontal, double vertical) {
        HudModule module = under(mouseX, mouseY);
        if (module != null && vertical != 0) {
            Hud.State state = Hud.state(module);
            state.scale = net.minecraft.util.Mth.clamp(state.scale + (vertical > 0 ? 1 : -1), 0, Hud.SCALES.length - 1);
            Hud.save();
        }
        return true;
    }

    @Override
    public void onClose() {
        Hud.save();
        super.onClose();
    }
}
