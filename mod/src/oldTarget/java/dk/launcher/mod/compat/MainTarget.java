package dk.launcher.mod.compat;

import com.mojang.blaze3d.pipeline.RenderTarget;
import net.minecraft.client.Minecraft;

/** Before 1.21.5 the game gave out the OpenGL texture number itself: {texture, width, height}. */
public final class MainTarget {
    private MainTarget() {
    }

    public static int[] find(Minecraft client) {
        RenderTarget target = client.getMainRenderTarget();
        return new int[] {target.getColorTextureId(), target.width, target.height};
    }
}
