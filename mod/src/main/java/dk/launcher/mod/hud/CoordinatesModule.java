package dk.launcher.mod.hud;

import dk.launcher.mod.ui.Ui;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.core.BlockPos;
import net.minecraft.world.item.Items;

/** X, Y and Z with a compass letter beside them and the biome underneath. */
final class CoordinatesModule extends HudModule {
    private static final String[] SHORT = {"S", "SW", "W", "NW", "N", "NE", "E", "SE"};
    private static final String[] AXIS = {"+Z", "-X +Z", "-X", "-X -Z", "-Z", "+X -Z", "+X", "+X +Z"};
    private static final int[] AXIS_COLOUR = {0xFFFF8A8A, 0xFF8AF0A8, 0xFF8AC4FF};

    CoordinatesModule() {
        super("coordinates", "Coordinates", Items.FILLED_MAP, Category.HUD, 0, 0.09F, true);
        with(new Setting.Toggle("direction", "Compass", true), new Setting.Toggle("biome", "Biome name", true));
    }

    private static BlockPos position(Minecraft client) {
        return client.player == null ? new BlockPos(128, 64, -52) : client.player.blockPosition();
    }

    private static int heading(Minecraft client) {
        return client.player == null ? 4 : Math.floorMod(Math.round(client.player.getYRot() / 45.0F), 8);
    }

    private String biome(Minecraft client) {
        String name = client.player == null ? "Plains" : HudModules.biomeName(client);
        return name.isEmpty() ? "" : name;
    }

    private String[] numbers(Minecraft client) {
        BlockPos at = position(client);
        return new String[] {Integer.toString(at.getX()), Integer.toString(at.getY()), Integer.toString(at.getZ())};
    }

    @Override
    public int width(Minecraft client, boolean sample) {
        int digits = 0;
        for (String each : numbers(client)) {
            digits = Math.max(digits, client.font.width(each));
        }
        int width = TextModule.LEFT + 10 + digits;
        if (flag("direction")) {
            width += 14 + Math.max(client.font.width(SHORT[heading(client)]) * 3 / 2, client.font.width(AXIS[heading(client)]));
        }
        if (flag("biome")) {
            width = Math.max(width, TextModule.LEFT + 8 + client.font.width(biome(client)));
        }
        return width + 7;
    }

    @Override
    public int height(Minecraft client, boolean sample) {
        return 4 + 3 * TextModule.LINE + (flag("biome") ? 14 : 2) + 2;
    }

    @Override
    public void draw(GuiGraphics graphics, Minecraft client, int colour, boolean background, boolean sample) {
        int width = width(client, sample);
        if (background) {
            Hud.panel(graphics, width, height(client, sample), colour);
        }
        String[] values = numbers(client);
        String[] letters = {"X", "Y", "Z"};
        int digits = 0;
        for (String each : values) {
            digits = Math.max(digits, client.font.width(each));
        }
        for (int i = 0; i < 3; i++) {
            int y = 4 + i * TextModule.LINE;
            graphics.drawString(client.font, letters[i], TextModule.LEFT, y, AXIS_COLOUR[i], true);
            graphics.drawString(client.font, values[i], TextModule.LEFT + 10, y, colour, true);
        }
        if (flag("direction")) {
            int heading = heading(client);
            int x = TextModule.LEFT + 10 + digits + 14;
            graphics.fill(x - 8, 6, x - 7, 4 + 3 * TextModule.LINE - 2, 0x26FFFFFF);
            Ui.big(graphics, client.font, SHORT[heading], x, 6, 1.5F, Ui.ACCENT);
            graphics.drawString(client.font, AXIS[heading], x, 22, 0xFF9AA2B8, true);
        }
        if (flag("biome")) {
            int y = 4 + 3 * TextModule.LINE + 3;
            graphics.fill(TextModule.LEFT, y + 2, TextModule.LEFT + 3, y + 5, Ui.TEAL);
            graphics.drawString(client.font, biome(client), TextModule.LEFT + 8, y, 0xFFC9D0E2, true);
        }
    }
}
