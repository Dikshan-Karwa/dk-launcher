package dk.launcher.mod.ui;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.textures.FilterMode;
import java.io.IOException;
import java.io.InputStream;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.texture.DynamicTexture;
import net.minecraft.resources.Identifier;

/**
 * Our logo on the loading screen. Mods' pictures are not loaded yet at that point, so this
 * reads ours from inside the jar and hands it to the game itself.
 */
public final class LoadingLogo {
    /** The picture's own background, so the screen around it can match exactly. */
    public static final int BACKGROUND = 0x020508;

    private static final Identifier ID = Identifier.fromNamespaceAndPath("dklauncher", "loading_logo");
    private static boolean tried;
    private static boolean ready;

    private LoadingLogo() {
    }

    public static boolean ready() {
        if (!tried) {
            tried = true;
            try (InputStream in = LoadingLogo.class.getResourceAsStream("/assets/dklauncher/textures/gui/loading.png")) {
                if (in != null) {
                    Minecraft.getInstance().getTextureManager().register(ID, new Smooth(NativeImage.read(in)));
                    ready = true;
                }
            } catch (IOException | RuntimeException e) {
                System.err.println("[DK Launcher] Could not load the loading screen logo: " + e);
            }
        }
        return ready;
    }

    /** alpha is already shifted into the top byte. */
    public static void draw(GuiGraphics graphics, int left, int top, int size, int alpha) {
        Gfx.picture(graphics, ID, left, top, size, size, alpha | 0xFFFFFF);
    }

    /** Smoothed when scaled, unlike the game's blocky default. */
    private static final class Smooth extends DynamicTexture {
        Smooth(NativeImage image) {
            super(() -> "DK loading logo", image);
            this.sampler = RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR);
        }
    }
}
