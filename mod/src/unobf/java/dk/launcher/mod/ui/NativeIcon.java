package dk.launcher.mod.ui;

import java.awt.image.BufferedImage;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.Minecraft;
import org.lwjgl.sdl.SDLPixels;
import org.lwjgl.sdl.SDLSurface;
import org.lwjgl.sdl.SDLVideo;
import org.lwjgl.sdl.SDL_Surface;
import org.lwjgl.system.MemoryUtil;

/** Sets the window icon through SDL, the window library of Minecraft 26.x. */
final class NativeIcon {
    private NativeIcon() {
    }

    static void set(List<BufferedImage> images) {
        long window = Minecraft.getInstance().getWindow().handle();
        if (window == 0L) {
            return;
        }
        List<ByteBuffer> memory = new ArrayList<>();
        List<SDL_Surface> surfaces = new ArrayList<>();
        try {
            for (BufferedImage image : images) {
                ByteBuffer pixels = MemoryUtil.memAlloc(image.getWidth() * image.getHeight() * 4);
                pixels.put(WindowIcon.rgba(image)).flip();
                memory.add(pixels);
                SDL_Surface surface = SDLSurface.SDL_CreateSurfaceFrom(image.getWidth(), image.getHeight(),
                        SDLPixels.SDL_PIXELFORMAT_RGBA32, pixels, image.getWidth() * 4);
                if (surface == null) {
                    return;
                }
                surfaces.add(surface);
            }
            // The first is the main picture, the others are for smaller places.
            for (int i = 1; i < surfaces.size(); i++) {
                SDLSurface.SDL_AddSurfaceAlternateImage(surfaces.get(0), surfaces.get(i));
            }
            SDLVideo.SDL_SetWindowIcon(window, surfaces.get(0));
        } finally {
            surfaces.forEach(SDLSurface::SDL_DestroySurface);
            memory.forEach(MemoryUtil::memFree);
        }
    }
}
