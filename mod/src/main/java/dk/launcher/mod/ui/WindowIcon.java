package dk.launcher.mod.ui;

import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import javax.imageio.ImageIO;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientLifecycleEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;

/**
 * Puts our logo in the taskbar and the window's title bar instead of the game's grass block.
 * It runs once the game has started, after the game has set its own icon. Windows' taskbar sometimes keeps
 * the first icon it saw (the game's) even though the window already has ours, so it is set again a few
 * times in the first minute; that makes the taskbar notice.
 */
public final class WindowIcon {
    private static final int[] SIZES = {128, 64, 48, 32, 16};
    /** Game ticks (20 a second) after start at which the icon is set again. */
    private static final int[] AGAIN = {40, 120, 300, 600, 1200};
    private static int ticks;
    private static List<BufferedImage> images;

    private WindowIcon() {
    }

    public static void install() {
        ClientLifecycleEvents.CLIENT_STARTED.register(client -> apply());
        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            ticks++;
            for (int at : AGAIN) {
                if (ticks == at) {
                    apply();
                }
            }
        });
    }

    private static void apply() {
        try {
            if (images == null) {
                images = load();
            }
            if (!images.isEmpty()) {
                NativeIcon.set(images);
            }
        } catch (RuntimeException | LinkageError e) {
            System.err.println("[DK Launcher] Could not set the window icon: " + e);
        }
    }

    private static List<BufferedImage> load() {
        List<BufferedImage> images = new ArrayList<>();
        try (InputStream in = WindowIcon.class.getResourceAsStream("/assets/dklauncher/icon.png")) {
            if (in == null) {
                return images;
            }
            BufferedImage source = ImageIO.read(in);
            for (int size : SIZES) {
                BufferedImage scaled = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
                java.awt.Graphics2D g = scaled.createGraphics();
                g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                g.drawImage(source, 0, 0, size, size, null);
                g.dispose();
                images.add(scaled);
            }
        } catch (IOException | RuntimeException e) {
            System.err.println("[DK Launcher] Could not read the window icon: " + e);
        }
        return images;
    }

    /** The picture as bytes in red, green, blue, alpha order. */
    static byte[] rgba(BufferedImage image) {
        int width = image.getWidth();
        int height = image.getHeight();
        byte[] out = new byte[width * height * 4];
        int at = 0;
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int argb = image.getRGB(x, y);
                out[at++] = (byte) (argb >> 16);
                out[at++] = (byte) (argb >> 8);
                out[at++] = (byte) argb;
                out[at++] = (byte) (argb >>> 24);
            }
        }
        return out;
    }
}
