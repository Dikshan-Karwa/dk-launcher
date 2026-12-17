package dk.launcher.mod.hud;

/** One option of a mod, shown in its settings box. Values are saved as whole numbers. */
public abstract class Setting {
    public final String key;
    public final String label;

    private Setting(String key, String label) {
        this.key = key;
        this.label = label;
    }

    public abstract int fallback();

    public static final class Toggle extends Setting {
        private final boolean on;

        public Toggle(String key, String label, boolean on) {
            super(key, label);
            this.on = on;
        }

        @Override
        public int fallback() {
            return this.on ? 1 : 0;
        }
    }

    /** A short list; the saved value is the position in it. */
    public static final class Choice extends Setting {
        public final String[] options;
        private final int first;

        public Choice(String key, String label, int first, String... options) {
            super(key, label);
            this.options = options;
            this.first = first;
        }

        @Override
        public int fallback() {
            return this.first;
        }
    }

    /** A line of text you type yourself. It is saved as text, apart from the whole numbers of the others. */
    public static final class Text extends Setting {
        public final int maxLength;
        public final String first;

        public Text(String key, String label, String first, int maxLength) {
            super(key, label);
            this.first = first;
            this.maxLength = maxLength;
        }

        @Override
        public int fallback() {
            return 0;
        }
    }

    public static final class Slider extends Setting {
        public final int min;
        public final int max;
        public final int step;
        public final String unit;
        private final int first;

        public Slider(String key, String label, int min, int max, int step, String unit, int first) {
            super(key, label);
            this.min = min;
            this.max = max;
            this.step = step;
            this.unit = unit;
            this.first = first;
        }

        @Override
        public int fallback() {
            return this.first;
        }
    }
}
