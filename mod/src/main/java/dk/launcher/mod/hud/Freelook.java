package dk.launcher.mod.hud;

import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;

/** The camera angle used while the freelook key is held. The player keeps facing where they were. */
public final class Freelook {
    private static boolean active;
    private static float yaw;
    private static float pitch;
    private static CameraType before;

    private Freelook() {
    }

    public static boolean active() {
        return active;
    }

    public static float yaw() {
        return yaw;
    }

    public static float pitch() {
        return pitch;
    }

    /** The same turning the game does for the player, applied to the camera instead. */
    public static void turn(double yRot, double xRot) {
        pitch = net.minecraft.util.Mth.clamp(pitch + (float) xRot * 0.15F, -90.0F, 90.0F);
        yaw += (float) yRot * 0.15F;
    }

    static void start(Minecraft client) {
        if (active || client.player == null) {
            return;
        }
        active = true;
        yaw = client.player.getYRot();
        pitch = client.player.getXRot();
        before = client.options.getCameraType();
        client.options.setCameraType(CameraType.THIRD_PERSON_BACK);
    }

    static void stop(Minecraft client) {
        if (!active) {
            return;
        }
        active = false;
        client.options.setCameraType(before == null ? CameraType.FIRST_PERSON : before);
    }
}
