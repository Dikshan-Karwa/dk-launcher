package dk.launcher.mod.compat;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.Minecraft;
import net.minecraft.core.RegistryAccess;
import net.minecraft.world.Difficulty;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.DataPackConfig;
import net.minecraft.world.level.GameRules;
import net.minecraft.world.level.GameType;
import net.minecraft.world.level.LevelSettings;
import net.minecraft.world.level.levelgen.presets.WorldPresets;

/** The few calls that differ inside 1.19: this is the copy for 1.19 to 1.19.2. */
public final class OldCalls {
    private OldCalls() {
    }

    /** Before 1.19.4 items were drawn through the game's model view stack, not a PoseStack. */
    static void item(PoseStack pose, ItemStack stack, int x, int y) {
        PoseStack view = RenderSystem.getModelViewStack();
        view.pushPose();
        view.mulPoseMatrix(pose.last().pose());
        RenderSystem.applyModelViewMatrix();
        Minecraft.getInstance().getItemRenderer().renderAndDecorateItem(stack, x, y);
        view.popPose();
        RenderSystem.applyModelViewMatrix();
    }

    /** There was no scissor helper yet; the window's real pixels are used. */
    static void scissorOn(int x1, int y1, int x2, int y2) {
        var window = Minecraft.getInstance().getWindow();
        double scale = window.getGuiScale();
        RenderSystem.enableScissor((int) (x1 * scale), (int) (window.getHeight() - y2 * scale),
                (int) ((x2 - x1) * scale), (int) ((y2 - y1) * scale));
    }

    static void scissorOff() {
        RenderSystem.disableScissor();
    }

    /** There was no getFps(): the debug string starts with the number. */
    public static int fps(Minecraft client) {
        try {
            return Integer.parseInt(client.fpsString.split(" ")[0]);
        } catch (RuntimeException e) {
            return 0;
        }
    }

    /** Developer self-test: a flat test world. */
    public static void world(Minecraft client) {
        RegistryAccess access = RegistryAccess.builtinCopy().freeze();
        client.createWorldOpenFlows().createFreshLevel("dk-selftest",
                new LevelSettings("dk-selftest", GameType.CREATIVE, false, Difficulty.PEACEFUL, true,
                        new GameRules(), DataPackConfig.DEFAULT),
                access, WorldPresets.createNormalWorldFromPreset(access, 1L, false, false));
    }
}
