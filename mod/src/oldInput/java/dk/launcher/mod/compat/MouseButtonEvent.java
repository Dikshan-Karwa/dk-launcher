package dk.launcher.mod.compat;

/** Stands in for the game class of 1.21.9 and newer. */
public record MouseButtonEvent(double x, double y, MouseButtonInfo buttonInfo) {
    public int button() {
        return this.buttonInfo.button();
    }
}
