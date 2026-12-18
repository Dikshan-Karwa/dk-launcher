package dk.launcher.mod.compat;

import com.mojang.blaze3d.pipeline.RenderTarget;
import java.lang.reflect.Method;
import net.minecraft.client.Minecraft;

/**
 * 26.x: {texture, width, height}, or nothing when the game draws with Vulkan. The texture class moved between
 * packages and is hidden in the newest versions, so it is asked by name (26.x names are not scrambled).
 */
public final class MainTarget {
    private MainTarget() {
    }

    public static int[] find(Minecraft client) {
        RenderTarget target = client.getMainRenderTarget();
        Object texture = target.getColorTexture();
        if (texture == null || !texture.getClass().getName().endsWith(".opengl.GlTexture")) {
            return null;
        }
        try {
            Method id = texture.getClass().getMethod("glId");
            id.setAccessible(true);
            return new int[] {(Integer) id.invoke(texture), target.width, target.height};
        } catch (ReflectiveOperationException e) {
            return null;
        }
    }
}
