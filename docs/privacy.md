# DK Launcher privacy note

DK Launcher is not an official Minecraft product and is not approved by or associated with
Mojang or Microsoft.

## On your computer
To notice that one of its games is running (for Stop, the play timer and hiding), the launcher
reads the command lines of Java programs on your computer. They are not sent anywhere.
If you turn on **Start with Windows**, one start-up entry for your Windows user.
Settings, instances, your chosen skin and the launcher log, in `%APPDATA%\DK Launcher`.
If you make a skin account, a sign-in token encrypted by Windows. Your password is never saved.
Logs are not uploaded anywhere.

## On our server (only if you make a skin account)
- Your username.
- A scrambled form of your password that cannot be turned back into it.
- Your email address, only if you add and confirm one.
- The link to your skin on Mojang's texture server, and whether it has thin arms. We do not
  store the image.
- Which cape you chose, if any.
- Hashed sign-in tokens and one-time codes.
- Scrambled (hashed) network addresses, to limit repeated wrong tries.
- A scrambled (hashed) ID of your computer, made from the Windows machine ID, to allow at most
  3 accounts per computer.

Deleting your account removes your username, email, skin link, cape choice and sessions.
Server request logs are kept by Cloudflare under its own terms.

## Skin sites asked by the skin mod
In game, CustomSkinLoader looks up the names of players you see. In Fabric instances it asks our
server about each of those names, to show skins and capes, even if you have no account. It also asks
its default sites, including Mojang, LittleSkin, BlessingSkin, Ely.by, TLauncher, GlitchlessGames,
MinecraftCapes, OptiFine and CloakPlus. Some of these use unencrypted connections.

## Other services the launcher contacts
- Discord, only if the Discord app is open and **Settings > Discord status** is on: that you
  are in DK Launcher, or in game with the Minecraft version and Fabric or Vanilla. If you also turn
  on **Show server address** (off by default), the domain name of the server you are on, never
  an IP address or port. - Mojang: to check a username is not a real Minecraft account, and the game downloads made by
  the official launcher.
- Modrinth and FabricMC: to download mods and the mod loader, and to list versions. What you
  type in the mod search goes to Modrinth.
- Mojang: the list of game versions, and in offline mode the Java for the game (about 100 MB,
  kept in `%APPDATA%\DK Launcher\runtime`).
- MineSkin: your skin image, when you press Upload, so it can be hosted by Mojang.
- Cloudflare (our download address): the launcher asks it for the newest version of itself about
  every 6 hours while it is open, and downloads updates from there; the website's Download button
  uses it too. It hands out the installer files we publish on GitHub. Cloudflare sees your IP
  address, as any website does.
- Google: your email address, when we send you a code, and the username you pick when you create
  an account or change your name, because our Google script is what asks Mojang about it.

## Contact
CONTACT EMAIL GOES HERE (required before release).
