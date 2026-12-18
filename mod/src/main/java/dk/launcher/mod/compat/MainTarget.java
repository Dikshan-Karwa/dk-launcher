package dk.launcher.mod.compat;

import com.mojang.blaze3d.opengl.GlTexture;
import com.mojang.blaze3d.pipeline.RenderTarget;
import net.minecraft.client.Minecraft;

/** The picture the world is drawn into, as OpenGL knows it: {texture, width, height}. */
public final class MainTarget {
    private MainTarget() {
    }

    public static int[] find(Minecraft client) {
        RenderTarget target = client.getMainRenderTarget();
        return target.getColorTexture() instanceof GlTexture texture ? new int[] {texture.glId(), target.width, target.height} : null;
    }
}
