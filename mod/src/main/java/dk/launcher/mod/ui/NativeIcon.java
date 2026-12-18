package dk.launcher.mod.ui;

import java.awt.image.BufferedImage;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.List;
import org.lwjgl.glfw.GLFWImage;
import org.lwjgl.system.MemoryUtil;

/** Sets the window icon through GLFW, the window library of Minecraft up to 1.21.11. */
final class NativeIcon {
    private NativeIcon() {
    }

    static void set(List<BufferedImage> images) {
        long window = org.lwjgl.glfw.GLFW.glfwGetCurrentContext();
        if (window == 0L) {
            return;
        }
        List<ByteBuffer> memory = new ArrayList<>();
        GLFWImage.Buffer buffer = GLFWImage.malloc(images.size());
        try {
            for (int i = 0; i < images.size(); i++) {
                BufferedImage image = images.get(i);
                ByteBuffer pixels = MemoryUtil.memAlloc(image.getWidth() * image.getHeight() * 4);
                pixels.put(WindowIcon.rgba(image)).flip();
                memory.add(pixels);
                buffer.get(i).set(image.getWidth(), image.getHeight(), pixels);
            }
            org.lwjgl.glfw.GLFW.glfwSetWindowIcon(window, buffer);
        } finally {
            buffer.free();
            memory.forEach(MemoryUtil::memFree);
        }
    }
}
