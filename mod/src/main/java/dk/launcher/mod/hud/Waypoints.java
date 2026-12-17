package dk.launcher.mod.hud;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonParseException;
import com.google.gson.reflect.TypeToken;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;

/** Places you marked, kept in config/dklauncher-waypoints.json, one list for each server (or singleplayer). */
public final class Waypoints {
    public static final class Point {
        public String name;
        public String dimension;
        public int x;
        public int y;
        public int z;
    }

    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static Map<String, List<Point>> all;

    private Waypoints() {
    }

    private static Path file() {
        return FabricLoader.getInstance().getConfigDir().resolve("dklauncher-waypoints.json");
    }

    private static Map<String, List<Point>> all() {
        if (all == null) {
            all = new HashMap<>();
            try {
                if (Files.exists(file())) {
                    Map<String, List<Point>> saved = GSON.fromJson(Files.readString(file()), new TypeToken<Map<String, List<Point>>>() { }.getType());
                    if (saved != null) {
                        all = saved;
                    }
                }
            } catch (IOException | JsonParseException e) {
                System.err.println("[DK Launcher] Could not read dklauncher-waypoints.json: " + e);
            }
        }
        return all;
    }

    private static String where(Minecraft client) {
        return client.getCurrentServer() == null ? "singleplayer" : client.getCurrentServer().ip;
    }

    private static String dimension(Minecraft client) {
        return client.level == null ? "" : client.level.dimension().identifier().toString();
    }

    /** The marks of this server or world, in the dimension you are in. */
    public static List<Point> here(Minecraft client) {
        List<Point> list = new ArrayList<>();
        for (Point point : all().getOrDefault(where(client), List.of())) {
            if (point.dimension.equals(dimension(client))) {
                list.add(point);
            }
        }
        return list;
    }

    public static Point add(Minecraft client) {
        Point point = new Point();
        point.name = "Waypoint " + (all().getOrDefault(where(client), List.of()).size() + 1);
        point.dimension = dimension(client);
        point.x = client.player.blockPosition().getX();
        point.y = client.player.blockPosition().getY();
        point.z = client.player.blockPosition().getZ();
        all().computeIfAbsent(where(client), key -> new ArrayList<>()).add(point);
        save();
        return point;
    }

    /** Removes the mark nearest to you, if there is one within 64 blocks. */
    public static boolean removeNearest(Minecraft client) {
        Point nearest = null;
        double best = 64;
        for (Point point : here(client)) {
            double distance = distance(client, point);
            if (distance < best) {
                best = distance;
                nearest = point;
            }
        }
        if (nearest == null) {
            return false;
        }
        all().get(where(client)).remove(nearest);
        save();
        return true;
    }

    /** Blocks away, ignoring height. */
    public static double distance(Minecraft client, Point point) {
        return Math.hypot(client.player.getX() - point.x, client.player.getZ() - point.z);
    }

    private static final String[] ARROWS = {"^", "^>", ">", "v>", "v", "<v", "<", "<^"};

    /** Which way the mark is, compared to where you look: ^ is straight ahead. */
    public static String arrow(Minecraft client, Point point) {
        double toward = Math.toDegrees(Math.atan2(-(point.x + 0.5 - client.player.getX()), point.z + 0.5 - client.player.getZ()));
        double relative = Math.floorMod(Math.round(toward - client.player.getYRot() + 180), 360) - 180;
        return ARROWS[Math.floorMod(Math.round((float) (relative / 45.0)), 8)];
    }

    private static void save() {
        try {
            Files.createDirectories(file().getParent());
            Files.writeString(file(), GSON.toJson(all()));
        } catch (IOException e) {
            System.err.println("[DK Launcher] Could not save dklauncher-waypoints.json: " + e);
        }
    }
}
