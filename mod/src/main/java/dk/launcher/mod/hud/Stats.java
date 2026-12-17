package dk.launcher.mod.hud;

import java.util.ArrayDeque;
import net.minecraft.client.Minecraft;
import net.minecraft.world.entity.LivingEntity;

/** Small measurements that need watching over time. */
public final class Stats {
    private static final long SESSION_START = System.currentTimeMillis();
    private static final ArrayDeque<Long> LEFT = new ArrayDeque<>();
    private static final ArrayDeque<Long> RIGHT = new ArrayDeque<>();
    private static double speed;
    private static double lastX;
    private static double lastZ;
    private static boolean hasLast;
    private static long timeNanos;
    private static long timeTicks = -1;
    private static double tps = -1;
    private static int combo;
    private static long lastHit;
    private static int lastHurt;
    private static LivingEntity target;
    private static float targetHealth;
    private static long hitAt;
    private static float damage;
    private static long damageAt;

    private Stats() {
    }

    public static void tick(Minecraft client) {
        watchHurt(client);
        watchDamage();
        if (client.player == null || client.level == null) {
            hasLast = false;
            timeTicks = -1;
            tps = -1;
            speed = 0;
            return;
        }
        if (client.isPaused()) {
            timeTicks = -1;
            return;
        }
        double x = client.player.getX();
        double z = client.player.getZ();
        if (hasLast) {
            double perSecond = Math.hypot(x - lastX, z - lastZ) * 20;
            // A teleport is not movement.
            speed = perSecond > 200 ? 0 : speed * 0.7 + perSecond * 0.3;
        }
        lastX = x;
        lastZ = z;
        hasLast = true;
    }

    /** The server sends its tick count once a second or so; that shows how fast it is running. */
    public static void serverTime(long gameTime) {
        long now = System.nanoTime();
        if (timeTicks >= 0 && gameTime > timeTicks && now - timeNanos < 30_000_000_000L) {
            double sample = Math.min(20.0, (gameTime - timeTicks) / ((now - timeNanos) / 1.0e9));
            tps = tps < 0 ? sample : tps * 0.8 + sample * 0.2;
        }
        timeTicks = gameTime;
        timeNanos = now;
    }

    /** The player hit something. */
    public static void hit(LivingEntity entity) {
        long now = System.currentTimeMillis();
        combo = now - lastHit > 3000 ? 1 : combo + 1;
        lastHit = now;
        target = entity;
        targetHealth = entity.getHealth();
        hitAt = now;
    }

    /** How much health the last thing you hit lost, for two and a half seconds after. */
    static String damageDealt() {
        if (System.currentTimeMillis() - damageAt > 2500 || damage <= 0) {
            return null;
        }
        return String.format(java.util.Locale.ROOT, "-%.1f  (%.1f hearts)", damage, damage / 2.0F);
    }

    private static void watchDamage() {
        if (target == null) {
            return;
        }
        float now = target.getHealth();
        if (now < targetHealth) {
            damage = targetHealth - now;
            damageAt = System.currentTimeMillis();
        }
        targetHealth = now;
        if (System.currentTimeMillis() - hitAt > 1500 || target.isRemoved()) {
            target = null;
        }
    }

    /** Hits in a row without being hit back, which ends it, or three quiet seconds. */
    static int combo() {
        return System.currentTimeMillis() - lastHit > 3000 ? 0 : combo;
    }

    static void watchHurt(Minecraft client) {
        int hurt = client.player == null ? 0 : client.player.hurtTime;
        if (hurt > lastHurt) {
            combo = 0;
        }
        lastHurt = hurt;
    }

    public static void click(int button) {
        if (button == 0) {
            LEFT.addLast(System.currentTimeMillis());
        } else if (button == 1) {
            RIGHT.addLast(System.currentTimeMillis());
        }
    }

    static int clicksPerSecond(boolean left) {
        ArrayDeque<Long> times = left ? LEFT : RIGHT;
        long limit = System.currentTimeMillis() - 1000;
        while (!times.isEmpty() && times.peekFirst() < limit) {
            times.removeFirst();
        }
        return times.size();
    }

    static double speed() {
        return speed;
    }

    static double tps() {
        return tps;
    }

    static long sessionSeconds() {
        return (System.currentTimeMillis() - SESSION_START) / 1000;
    }
}
