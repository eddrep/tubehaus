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
