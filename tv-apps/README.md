# TubeHaus on Samsung and LG TVs (experimental)

Small TV apps that open **your own TubeHaus server**. Enter its address once (the one you open in a
browser, for example `http://192.168.1.10:8796`); after that the app opens it by itself, with three
seconds to press a button and change it. On these TVs the TubeHaus web app switches to its TV mode:
arrows move, OK opens, Back goes back (and closes the app on the first screen), and the remote's
play / pause / fast-forward / rewind keys work in the player.

They are not in the Samsung or LG stores. They are installed the way developers install their own
apps, which needs a computer on the same network. Both are new and not tested on many TVs yet:
reports are welcome in the [issues](https://github.com/biolend83/tubehaus/issues).

The files are attached to each server release: `TubeHaus-webOS-<version>.ipk` and
`TubeHaus-Tizen-project-<version>.zip`.

## LG (webOS)

1. On the TV, install **Developer Mode** from the LG Content Store, sign in with an LG developer
   account (free) and turn Developer Mode and the Key Server on. The TV restarts.
2. On the computer, install the webOS CLI: `npm install -g @webos-tools/cli`.
3. Add the TV: `ares-setup-device` (its IP address, the passphrase the Developer Mode app shows).
4. Install: `ares-install -d <tv name> TubeHaus-webOS-<version>.ipk`.

Developer Mode stays on for 50 hours at a time; the Developer Mode app extends it.

## Samsung (Tizen)

Samsung TVs only install apps signed with a certificate made for that TV, so the project is
attached for you to build:

1. Install **Tizen Studio** with the *TV Extensions* and the *Samsung Certificate Extension*
   (Package Manager).
2. On the TV, open Apps, type `12345` with the remote, turn **Developer mode** on and enter your
   computer's IP address. Restart the TV.
3. In Tizen Studio: *Device Manager* → connect the TV; *Certificate Manager* → a new **Samsung**
   certificate for the TV.
4. Unzip `TubeHaus-Tizen-project-<version>.zip`, import it (*File → Import → Tizen → Tizen
   Project*, or `tizen package -t wgt -s <your certificate profile> -- <folder>` on the command
   line), then *Run As → Tizen Web Application* to install it on the TV.

## Samsung (Tizen): build and install with the script

For a repeatable install from the command line there is `scripts/tv-tizen.mjs`: it builds the same
project the release zip contains, builds your server's address into it, packages it signed and
installs it on your TV.

Once per machine:

1. Install the Tizen Studio command line tools: the *web-cli* installer for macOS from
   [developer.tizen.org](https://developer.tizen.org/downloads/tizen-studio), then put `tizen` and
   `sdb` on your PATH (the installer puts them in `~/tizen-studio-cli/tools/` by default).
2. Once per TV: a Samsung certificate for it - Tizen Studio's *Certificate Manager* → a new
   **Samsung** certificate (needs a Samsung account). Note the profile's name.

Once per TV: developer mode - open Apps on the TV, type `12345` with the remote, turn **Developer
mode** on, enter your computer's IP address and restart the TV.

Then, from the repo:

    node scripts/tv-tizen.mjs http://192.168.1.10:8080 -s <profile> -t <tv ip>

The address is your TubeHaus, as you open it in a browser; it is built into the app, so the TV
opens it by itself (three seconds to press a button and change it). Leave the address out to take
it from `TUBEHAUS_URL` in `.env`. Without `-t` the script only builds and packages
(`build/tizen/TubeHaus.wgt`). Running it again updates the app on the TV and keeps its storage.

If the TV refuses the connection: it must be on and in developer mode (it lapses - type `12345`
again), and the pairing dialog on the TV must be confirmed. If your server's IP changes, run the
script again with the new address (or keep the IP fixed in your router).

## Samsung (Tizen) standalone playback

On the UE55TU8000UXRU, open **TubeHaus TV**, type a title, select **Найти**, then press OK on a result. The official embedded YouTube player opens inside TubeHaus. The controls below the video support play/pause, seeking by 30 seconds, and returning to the search results. The TV needs internet access to YouTube. Search results include a thumbnail for each video. The quality indicator below the player shows the current resolution when the embed reports it. YouTube adjusts playback quality automatically.

Select **На весь экран** for fullscreen playback. With the video focused, press OK to open the timeline. Left and Right move the preview by 10 seconds. OK applies the seek and Back cancels it. Down focuses play/pause and Up returns to the timeline. Live streams have no seek bar.

For manual resolution selection, enable **Показывать кнопку «Качество в YouTube»** under **Настройки**. Selecting that button during playback opens the YouTube TV web player. Choose the guest option if prompted, then open the player's quality settings.

Select **История** to reopen a previously watched video at the saved position. TubeHaus stores history and positions in the TV app's local library. Finished videos start from the beginning. Turn on **Инкогнито** before opening a video to skip local history and resume points for that viewing. Live streams have no saved position.

    node scripts/tv-tizen.mjs --standalone -s <profile> -t <tv ip>

To make the existing **TubeHaus** icon launch the installed **TubeHaus TV** app, install the shortcut after the standalone package. It updates the original server launcher's package in place and opens the standalone app with its existing local history.

    node scripts/tv-tizen.mjs --shortcut -s <profile> -t <tv ip>

The standalone widget has its own app ID `THausLocal.TubeHaus`. The catalog UI and player page are bundled in the signed WGT. A worker uses the Samsung Tizen Sockets Extension to serve that one page over the TV's loopback interface on an OS-assigned port. The WebView supplies its real HTTP origin to YouTube. Both the worker and the player close with the app. This version supports search and in-app playback on the tested TV.

## Samsung (Tizen): standalone diagnostic

The experimental diagnostic package starts from local resources and checks the TV's WebView,
network access to the video catalog, and playback from a supplied direct HTTPS media URL.
It does not require a TubeHaus account or server address. It has a separate application ID
so the existing TV client can stay installed.

    node scripts/tv-tizen.mjs --diagnostic -s <profile> -t <tv ip>

If Tizen asks for the certificate password, run the command in an interactive terminal.
Without `-t`, it builds and signs the diagnostic package in `build/tizen-diagnostic/`.
Open TubeHaus Diagnostic on the TV and try the search and metadata buttons, then play an
available video. The screen logs network errors, playback events and the device's user agent.

To test the official YouTube player, enter a video ID and select **Открыть плеер YouTube**.
The screen reports player readiness, playback events and YouTube error codes. On the UE55TU8000
the packaged `file:` page returned error 153; loading the same player from a real web origin
on the LAN allowed playback. A regular direct HTTPS MP4 also played past one minute.

To search and play without the TubeHaus server, enter a title in **Поиск** and select **Найти видео**. The first result receives focus. Use Up or Down to select a title and OK to open it in YouTube. On the UE55TU8000UXRU the query `Me at the zoo jawed` returned 11 results while the configured Mac server was unreachable. The first result was the original video, `jNQXAC9IVRw`. The viewer confirmed that pressing OK played that video in YouTube.

To test playback in the installed YouTube app, enter a video ID and select **Смотреть в приложении YouTube**. The diagnostic sends a Tizen application control with the watch URL and video ID to the TV's YouTube app. On the UE55TU8000UXRU, the TV reported that YouTube came to the foreground, and the viewer confirmed that the selected spacewalk video (`XeKkdAy-v3c`) played.

### Native WebView probe

The **TubeHaus Native Probe** TPK opens an ElmSharp window and checks whether the firmware can initialize Chromium. If initialization succeeds, it loads the bundled player HTML using the registered Tizen application ID as its HTTPS base. On the UE55TU8000UXRU running Tizen 5.5, Chromium returned zero before the HTML could load. The diagnostic screen reports that condition. Back exits the probe.

From the repository root, with .NET 8, Tizen Studio CLI, an existing certificate profile and a connected TV, run the following commands. Set `profile` and `serial` to the signing profile and the serial shown by `sdb devices`.

```sh
project=tv-apps/tizen-native-probe
package=org.tubehaus.nativeprobe-1.0.0.tpk
out="$PWD/build/tizen-native-probe"
dotnet build "$project/TubeHausProbe.csproj" -c Release
mkdir -p "$out"
tizen package -t tpk -s "$profile" -o "$out" -- "$PWD/$project/bin/Release/tizen50/$package"
tizen install -s "$serial" -n "$package" -- "$out"
tizen run -s "$serial" -p org.tubehaus.nativeprobe
```

## Old Samsung TVs (Tizen 5.5: Chromium 69 webviews)

The web app's code needs Chromium 80+ (the `?.` / `??` syntax); the old TV webviews (Tizen 5.5,
e.g. the UE55TU8000) cannot parse it - the pages render, yet no script runs, so such a TV gets
no further than opening the server. For those TVs the repo builds a transpiled copy:

    node scripts/tv-es5-build.mjs

The script installs its Babel toolchain into `.tv-build/` on the first run, transpiles `web/y/`
into `web/y-es5/` for Chromium 69, adds guarded polyfills for the built-ins Chromium 69 lacks
(`Object.hasOwn`, `Object.fromEntries`, `Promise.allSettled`, `Array.prototype.at`, `globalThis`)
and generates the TV page variants (`index-tv.html`, `auth-tv.html`) that Caddy serves to TV user
agents. The source files are not modified and normal browsers keep getting the originals.

Run the script again after pulling upstream changes to `web/` - the TV build follows the sources.
The build can be checked without a TV: `node scripts/tv-selftest.mjs` simulates the old engine's
missing APIs and loads the sign-in chain the way the TV does.
Known limits: some CSS can render imperfectly on Chromium 69 (the app's own `legacy.js` covers
the main gaps); once signed in, the app reports its own errors to the server log
(`docker compose logs tubehaus`). A boot failure of the TV sign-in page shows as a yellow bar on
the TV screen. Fallback when a TV simply cannot run the interface: mirror your computer's screen
to it (HDMI, or AirPlay from a Mac).

## How it works

`start.html` is the whole app: it keeps the address in the TV app's storage and opens the server
page directly. Your server needs nothing extra; the TV mode, the remote keys and closing the app on
Back are in the web app itself (`web/y/tv.js`).
