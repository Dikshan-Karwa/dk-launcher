package dk.launcher.mod.ui;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.renderpearl.api.textures.FilterMode;
import java.io.IOException;
import java.io.InputStream;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.renderer.texture.ExternalTextureProvider;
import net.minecraft.client.renderer.texture.TextureResources;
import net.minecraft.resources.Identifier;

/**
 * The picture on our loading screen. The mod's pictures are not ready during the first load, so the
 * file is read from the jar and handed to the game's texture manager here. This copy is for 26.x,
 * where textures are made from a TextureResources and registered through a texture provider.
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
                    // Smoothed when scaled, unlike the game's blocky default.
                    TextureResources texture = TextureResources.from2dImage(() -> "DK loading logo", NativeImage.read(in),
                            RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR));
                    Minecraft.getInstance().getTextureManager().registerProvider(ID, new ExternalTextureProvider(texture));
                    ready = true;
                }
            } catch (IOException | RuntimeException e) {
                System.err.println("[DK Launcher] Could not load the loading screen logo: " + e);
            }
        }
        return ready;
    }

    /** alpha is already shifted into the top byte. */
    public static void draw(GuiGraphicsExtractor graphics, int left, int top, int size, int alpha) {
        Gfx.picture(graphics, ID, left, top, size, size, alpha | 0xFFFFFF);
    }
}
