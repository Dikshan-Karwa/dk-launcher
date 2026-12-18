package dk.launcher.mod.ui;

import dk.launcher.mod.compat.MainTarget;
import dk.launcher.mod.hud.Hud;
import java.nio.ByteBuffer;
import net.minecraft.client.Minecraft;
import org.lwjgl.BufferUtils;
import org.lwjgl.opengl.GL33C;

/**
 * Motion Blur and Color Saturation: one pass over the world picture, after the world is drawn and before the
 * HUD. It talks to OpenGL itself, which is the same on every game version, and puts back every setting it
 * touches so the game does not notice. With the Vulkan renderer (26.2 and newer) it does nothing.
 */
public final class PostFx {
    private static final String VERTEX = """
            #version 150
            void main() {
                vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
                gl_Position = vec4(corner * 2.0 - 1.0, 0.5, 1.0);
            }
            """;
    private static final String FRAGMENT = """
            #version 150
            uniform sampler2D frameTex;
            uniform sampler2D historyTex;
            uniform float keep;
            uniform float saturation;
            uniform int mode;
            out vec4 result;
            void main() {
                ivec2 at = ivec2(gl_FragCoord.xy);
                vec4 colour = texelFetch(frameTex, at, 0);
                if (mode == 0) {
                    result = vec4(mix(colour.rgb, texelFetch(historyTex, at, 0).rgb, keep), 1.0);
                    return;
                }
                float grey = dot(colour.rgb, vec3(0.2126, 0.7152, 0.0722));
                result = vec4(clamp(mix(vec3(grey), colour.rgb, saturation), 0.0, 1.0), colour.a);
            }
            """;

    private static int program;
    private static int vao;
    private static int fbo;
    private static int frame;
    private static final int[] history = new int[2];
    private static int newest;
    private static int width;
    private static int height;
    private static int keepAt;
    private static int saturationAt;
    private static int modeAt;
    private static long lastBlur;
    private static Object lastLevel;
    private static boolean broken;

    /** For the self-test: how many frames were changed, the last OpenGL error, and one pixel of the result. */
    public static int drawn;
    public static int error;
    public static final int[] sample = new int[3];

    private PostFx() {
    }

    public static void apply() {
        boolean blur = Hud.active("motionblur");
        int amount = Hud.active("colorsaturation") ? Hud.value("colorsaturation", "amount") : 100;
        if (!blur) {
            lastBlur = 0;
        }
        if (broken || (!blur && amount == 100)) {
            return;
        }
        Minecraft client = Minecraft.getInstance();
        int[] target = MainTarget.find(client);
        if (target == null || target[1] <= 0 || target[2] <= 0) {
            return;
        }
        boolean check = Boolean.getBoolean("dklauncher.selftest");
        if (check) {
            while (GL33C.glGetError() != GL33C.GL_NO_ERROR) {
                // Errors the game left behind are not ours.
            }
        }
        Saved saved = new Saved();
        try {
            draw(client, target, blur, amount / 100.0F);
            if (check) {
                ByteBuffer pixel = BufferUtils.createByteBuffer(4);
                GL33C.glReadPixels(target[1] / 2, target[2] / 3, 1, 1, GL33C.GL_RGBA, GL33C.GL_UNSIGNED_BYTE, pixel);
                for (int i = 0; i < 3; i++) {
                    sample[i] = pixel.get(i) & 255;
                }
                error = GL33C.glGetError();
            }
            drawn++;
        } catch (RuntimeException e) {
            broken = true;
            System.err.println("[DK Launcher] Motion Blur and Color Saturation are off: " + e);
        } finally {
            saved.restore();
        }
    }

    private static void draw(Minecraft client, int[] target, boolean blur, float saturation) {
        if (program == 0) {
            create();
        }
        GL33C.glBindBuffer(GL33C.GL_PIXEL_UNPACK_BUFFER, 0);
        if (target[1] != width || target[2] != height) {
            resize(target[1], target[2]);
        }
        GL33C.glDisable(GL33C.GL_BLEND);
        GL33C.glDisable(GL33C.GL_DEPTH_TEST);
        GL33C.glDisable(GL33C.GL_CULL_FACE);
        GL33C.glDisable(GL33C.GL_SCISSOR_TEST);
        GL33C.glDisable(GL33C.GL_STENCIL_TEST);
        GL33C.glDisable(GL33C.GL_COLOR_LOGIC_OP);
        GL33C.glColorMask(true, true, true, true);
        GL33C.glViewport(0, 0, width, height);
        GL33C.glUseProgram(program);
        GL33C.glBindVertexArray(vao);
        GL33C.glBindSampler(0, 0);
        GL33C.glBindSampler(1, 0);
        GL33C.glBindFramebuffer(GL33C.GL_FRAMEBUFFER, fbo);

        // A copy of the world as it was just drawn.
        attach(target[0]);
        bind(0, frame);
        GL33C.glCopyTexSubImage2D(GL33C.GL_TEXTURE_2D, 0, 0, 0, 0, 0, width, height);

        int source = frame;
        if (blur) {
            long now = System.nanoTime();
            float seconds = (now - lastBlur) / 1.0e9F;
            // No trail from before a pause, another world or the moment the mod was switched on.
            float keep = 0;
            if (lastBlur != 0 && seconds < 0.25F && lastLevel == client.level) {
                // The same trail length in time at any frame rate.
                keep = (float) Math.min(0.95, Math.pow(Hud.value("motionblur", "strength") / 100.0, seconds * 60.0));
            }
            lastBlur = now;
            lastLevel = client.level;
            int next = 1 - newest;
            attach(history[next]);
            bind(1, history[newest]);
            bind(0, frame);
            GL33C.glUniform1i(modeAt, 0);
            GL33C.glUniform1f(keepAt, keep);
            GL33C.glDrawArrays(GL33C.GL_TRIANGLES, 0, 3);
            newest = next;
            source = history[next];
        }
        attach(target[0]);
        bind(1, 0);
        bind(0, source);
        GL33C.glUniform1i(modeAt, 1);
        GL33C.glUniform1f(saturationAt, saturation);
        GL33C.glDrawArrays(GL33C.GL_TRIANGLES, 0, 3);
    }

    private static void attach(int texture) {
        GL33C.glFramebufferTexture2D(GL33C.GL_FRAMEBUFFER, GL33C.GL_COLOR_ATTACHMENT0, GL33C.GL_TEXTURE_2D, texture, 0);
    }

    private static void bind(int unit, int texture) {
        GL33C.glActiveTexture(GL33C.GL_TEXTURE0 + unit);
        GL33C.glBindTexture(GL33C.GL_TEXTURE_2D, texture);
    }

    private static void create() {
        int vertex = compile(GL33C.GL_VERTEX_SHADER, VERTEX);
        int fragment = compile(GL33C.GL_FRAGMENT_SHADER, FRAGMENT);
        program = GL33C.glCreateProgram();
        GL33C.glAttachShader(program, vertex);
        GL33C.glAttachShader(program, fragment);
        GL33C.glLinkProgram(program);
        if (GL33C.glGetProgrami(program, GL33C.GL_LINK_STATUS) == 0) {
            throw new IllegalStateException(GL33C.glGetProgramInfoLog(program));
        }
        GL33C.glDeleteShader(vertex);
        GL33C.glDeleteShader(fragment);
        GL33C.glUseProgram(program);
        GL33C.glUniform1i(GL33C.glGetUniformLocation(program, "frameTex"), 0);
        GL33C.glUniform1i(GL33C.glGetUniformLocation(program, "historyTex"), 1);
        keepAt = GL33C.glGetUniformLocation(program, "keep");
        saturationAt = GL33C.glGetUniformLocation(program, "saturation");
        modeAt = GL33C.glGetUniformLocation(program, "mode");
        vao = GL33C.glGenVertexArrays();
        fbo = GL33C.glGenFramebuffers();
    }

    private static int compile(int type, String source) {
        int shader = GL33C.glCreateShader(type);
        GL33C.glShaderSource(shader, source);
        GL33C.glCompileShader(shader);
        if (GL33C.glGetShaderi(shader, GL33C.GL_COMPILE_STATUS) == 0) {
            throw new IllegalStateException(GL33C.glGetShaderInfoLog(shader));
        }
        return shader;
    }

    private static void resize(int newWidth, int newHeight) {
        if (frame != 0) {
            GL33C.glDeleteTextures(frame);
            GL33C.glDeleteTextures(history[0]);
            GL33C.glDeleteTextures(history[1]);
        }
        width = newWidth;
        height = newHeight;
        frame = texture(GL33C.GL_RGBA8, GL33C.GL_UNSIGNED_BYTE);
        // More precise than the screen, or faint trails would never fade out completely.
        history[0] = texture(GL33C.GL_RGBA16F, GL33C.GL_FLOAT);
        history[1] = texture(GL33C.GL_RGBA16F, GL33C.GL_FLOAT);
        lastBlur = 0;
    }

    private static int texture(int format, int type) {
        int id = GL33C.glGenTextures();
        bind(0, id);
        GL33C.glTexImage2D(GL33C.GL_TEXTURE_2D, 0, format, width, height, 0, GL33C.GL_RGBA, type, (ByteBuffer) null);
        GL33C.glTexParameteri(GL33C.GL_TEXTURE_2D, GL33C.GL_TEXTURE_MIN_FILTER, GL33C.GL_NEAREST);
        GL33C.glTexParameteri(GL33C.GL_TEXTURE_2D, GL33C.GL_TEXTURE_MAG_FILTER, GL33C.GL_NEAREST);
        GL33C.glTexParameteri(GL33C.GL_TEXTURE_2D, GL33C.GL_TEXTURE_MAX_LEVEL, 0);
        return id;
    }

    /** Every OpenGL setting the pass changes, as it was, so the game's own record of it stays true. */
    private static final class Saved {
        private static final int[] SWITCHES = {GL33C.GL_BLEND, GL33C.GL_DEPTH_TEST, GL33C.GL_CULL_FACE,
                GL33C.GL_SCISSOR_TEST, GL33C.GL_STENCIL_TEST, GL33C.GL_COLOR_LOGIC_OP};
        private final boolean[] on = new boolean[SWITCHES.length];
        private final int program = GL33C.glGetInteger(GL33C.GL_CURRENT_PROGRAM);
        private final int vertexArray = GL33C.glGetInteger(GL33C.GL_VERTEX_ARRAY_BINDING);
        private final int drawTarget = GL33C.glGetInteger(GL33C.GL_DRAW_FRAMEBUFFER_BINDING);
        private final int readTarget = GL33C.glGetInteger(GL33C.GL_READ_FRAMEBUFFER_BINDING);
        private final int unpack = GL33C.glGetInteger(GL33C.GL_PIXEL_UNPACK_BUFFER_BINDING);
        private final int unit = GL33C.glGetInteger(GL33C.GL_ACTIVE_TEXTURE);
        private final int[] textures = new int[2];
        private final int[] samplers = new int[2];
        private final int[] viewport = new int[4];
        private final ByteBuffer mask = BufferUtils.createByteBuffer(4);

        Saved() {
            for (int i = 0; i < SWITCHES.length; i++) {
                this.on[i] = GL33C.glIsEnabled(SWITCHES[i]);
            }
            for (int i = 0; i < 2; i++) {
                GL33C.glActiveTexture(GL33C.GL_TEXTURE0 + i);
                this.textures[i] = GL33C.glGetInteger(GL33C.GL_TEXTURE_BINDING_2D);
                this.samplers[i] = GL33C.glGetInteger(GL33C.GL_SAMPLER_BINDING);
            }
            GL33C.glGetIntegerv(GL33C.GL_VIEWPORT, this.viewport);
            GL33C.glGetBooleanv(GL33C.GL_COLOR_WRITEMASK, this.mask);
        }

        void restore() {
            for (int i = 0; i < SWITCHES.length; i++) {
                if (this.on[i]) {
                    GL33C.glEnable(SWITCHES[i]);
                } else {
                    GL33C.glDisable(SWITCHES[i]);
                }
            }
            for (int i = 0; i < 2; i++) {
                bind(i, this.textures[i]);
                GL33C.glBindSampler(i, this.samplers[i]);
            }
            GL33C.glActiveTexture(this.unit);
            GL33C.glBindBuffer(GL33C.GL_PIXEL_UNPACK_BUFFER, this.unpack);
            GL33C.glBindFramebuffer(GL33C.GL_DRAW_FRAMEBUFFER, this.drawTarget);
            GL33C.glBindFramebuffer(GL33C.GL_READ_FRAMEBUFFER, this.readTarget);
            GL33C.glUseProgram(this.program);
            GL33C.glBindVertexArray(this.vertexArray);
            GL33C.glViewport(this.viewport[0], this.viewport[1], this.viewport[2], this.viewport[3]);
            GL33C.glColorMask(this.mask.get(0) != 0, this.mask.get(1) != 0, this.mask.get(2) != 0, this.mask.get(3) != 0);
        }
    }
}
