package dk.launcher.mod.hud;

/** Where a mod is listed in the menu. */
public enum Category {
    HUD("HUD"),
    VISUAL("Visual"),
    GAMEPLAY("Gameplay");

    public final String label;

    Category(String label) {
        this.label = label;
    }
}
