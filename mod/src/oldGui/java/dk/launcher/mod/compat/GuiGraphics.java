package dk.launcher.mod.compat;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiComponent;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.world.item.ItemStack;

/**
 * Before 1.20 the game had no GuiGraphics: everything drew through a PoseStack. This offers the
 * few calls our screens use, with the same names as the newer game, on top of the old ones.
 */
public final class GuiGraphics {
    private final PoseStack pose;

    public GuiGraphics(PoseStack pose) {
        this.pose = pose;
    }

    public PoseStack pose() {
        return this.pose;
    }

    public int guiWidth() {
        return Minecraft.getInstance().getWindow().getGuiScaledWidth();
    }

    public int guiHeight() {
        return Minecraft.getInstance().getWindow().getGuiScaledHeight();
    }

    public void fill(int x1, int y1, int x2, int y2, int colour) {
        GuiComponent.fill(this.pose, x1, y1, x2, y2, colour);
    }

    public int drawString(Font font, String text, int x, int y, int colour) {
        return font.drawShadow(this.pose, text, (float) x, (float) y, colour);
    }

    public int drawString(Font font, String text, int x, int y, int colour, boolean shadow) {
        return shadow ? font.drawShadow(this.pose, text, (float) x, (float) y, colour)
                : font.draw(this.pose, text, (float) x, (float) y, colour);
    }

    public int drawString(Font font, Component text, int x, int y, int colour) {
        return font.drawShadow(this.pose, text, (float) x, (float) y, colour);
    }

    public int drawString(Font font, Component text, int x, int y, int colour, boolean shadow) {
        return shadow ? font.drawShadow(this.pose, text, (float) x, (float) y, colour)
                : font.draw(this.pose, text, (float) x, (float) y, colour);
    }

    public int drawString(Font font, FormattedCharSequence text, int x, int y, int colour, boolean shadow) {
        return shadow ? font.drawShadow(this.pose, text, (float) x, (float) y, colour)
                : font.draw(this.pose, text, (float) x, (float) y, colour);
    }

    public void setColor(float red, float green, float blue, float alpha) {
        RenderSystem.setShaderColor(red, green, blue, alpha);
    }

    public void renderItem(ItemStack stack, int x, int y) {
        OldCalls.item(this.pose, stack, x, y);
    }

    public void blit(ResourceLocation picture, int x, int y, float u, float v, int width, int height, int textureWidth, int textureHeight) {
        RenderSystem.setShader(GameRenderer::getPositionTexShader);
        RenderSystem.setShaderTexture(0, picture);
        GuiComponent.blit(this.pose, x, y, u, v, width, height, textureWidth, textureHeight);
    }

    public void enableScissor(int x1, int y1, int x2, int y2) {
        OldCalls.scissorOn(x1, y1, x2, y2);
    }

    public void disableScissor() {
        OldCalls.scissorOff();
    }
}
