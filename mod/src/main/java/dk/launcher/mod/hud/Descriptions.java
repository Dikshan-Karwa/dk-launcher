package dk.launcher.mod.hud;

import java.util.Map;

/** One plain sentence for every mod: what it does. Shown on hover and in the settings box. */
public final class Descriptions {
    private static final Map<String, String> TEXT = Map.ofEntries(
            Map.entry("fps", "Shows how many frames per second your game draws."),
            Map.entry("coordinates", "Shows your X, Y and Z position, with a compass letter and the biome you are in."),
            Map.entry("direction", "Shows which compass direction you are facing."),
            Map.entry("biome", "Shows the name of the biome you are standing in."),
            Map.entry("day", "Counts how many Minecraft days this world has lasted."),
            Map.entry("speed", "Shows how fast you are moving, in blocks per second."),
            Map.entry("ping", "Shows your delay to the server in milliseconds. Only on servers."),
            Map.entry("tps", "Shows how fast the server is running. 20 is perfect, lower means lag."),
            Map.entry("server", "Shows the address of the server you are playing on."),
            Map.entry("memory", "Shows how much memory the game is using, and how much it may use."),
            Map.entry("clock", "Shows the real time from your computer."),
            Map.entry("session", "Shows how long you have been playing since the game started."),
            Map.entry("packs", "Lists the resource packs you have switched on."),
            Map.entry("effects", "Lists your active potion effects with the time left on each."),
            Map.entry("saturation", "Shows your hidden food saturation, which decides how soon you get hungry."),
            Map.entry("armor", "Shows the armor you wear, with how much durability is left."),
            Map.entry("held", "Shows the item in your hand, with its durability or count."),
            Map.entry("keystrokes", "Shows the movement keys and mouse buttons you press, lighting up as you use them."),
            Map.entry("cps", "Counts how many times per second you click the left and right mouse buttons."),
            Map.entry("combo", "Counts how many hits in a row you land on a target."),
            Map.entry("durability", "Warns you when a tool or piece of armor is close to breaking."),
            Map.entry("tnt", "Counts down the fuse of the nearest lit TNT."),
            Map.entry("active", "Lists the DK mods you have switched on right now."),
            Map.entry("damage", "Shows how much damage your last hit did."),
            Map.entry("waypoints", "Mark places in the world and see how far away they are. The key marks where you stand."),
            Map.entry("bossbar", "Hides the boss health bar at the top of the screen."),
            Map.entry("scoreboard", "Hides the scoreboard on the side of the screen."),
            Map.entry("crosshair", "Replaces the crosshair with your own style, colour and size."),
            Map.entry("tabping", "Shows ping as a number in milliseconds in the player list, instead of little bars."),
            Map.entry("lowfire", "Moves the flames on your screen lower when you burn, so you can see."),
            Map.entry("hurtshake", "Stops the camera from tilting when you take damage."),
            Map.entry("smallitems", "Makes the item in your hand smaller."),
            Map.entry("shield", "Holds your shield lower so it blocks less of your view."),
            Map.entry("nametags", "Shows your own name above your head when you look at yourself from outside."),
            Map.entry("shulker", "Shows what is inside a shulker box when you hover over it in your inventory."),
            Map.entry("blockoverlay", "Draws the line around the block you look at in a colour you pick."),
            Map.entry("motionblur", "A soft trail when you turn. On 26.2 and newer, set Graphics API to Prefer OpenGL."),
            Map.entry("colorsaturation", "Stronger or weaker world colours. On 26.2 and newer, set Graphics API to Prefer OpenGL."),
            Map.entry("particles", "Cuts down the particles the game draws, for more frames per second."),
            Map.entry("hitboxes", "Shows the boxes around mobs and players, like F3 + B. Some servers do not allow it."),
            Map.entry("timechanger", "Fixes the time of day you see. Only on your screen; the server's time stays the same."),
            Map.entry("freelook", "Hold the key to look around your character without turning it. Some servers do not allow it."),
            Map.entry("autogg", "Says gg in chat for you a moment after the server announces a win."),
            Map.entry("quickmessages", "Four keys that each send a chat message you write yourself."),
            Map.entry("autosprint", "Holds the sprint key for you while you walk forward."),
            Map.entry("togglesneak", "Sneak stays on after one press, instead of only while you hold the key."),
            Map.entry("zoom", "Hold the key to zoom in like a spyglass. The Zoom level setting picks how far."),
            Map.entry("fullbright", "Lights everything up so dark places are easy to see. Some servers do not allow it."),
            Map.entry("title", "Our own title screen with a picture and logo, instead of the game's panorama."),
            Map.entry("loading", "Our own loading screen while the game starts, instead of the plain one."),
            Map.entry("none", "Switches every HUD mod off."),
            Map.entry("basics", "Switches on FPS, Coordinates and Direction, and everything else off."),
            Map.entry("combat", "Switches on FPS, Ping, CPS, Keystrokes, Armor and Potion Effects, and everything else off."),
            Map.entry("everything", "Switches on every mod that draws on the screen."));

    private Descriptions() {
    }

    public static String of(String id) {
        return TEXT.getOrDefault(id, "");
    }
}
