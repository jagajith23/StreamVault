# Matinee for LG webOS TV

A **hosted web app**: the IPK is a tiny loader (`index.html`, `appinfo.json`,
icons) that sends the TV to the Matinee TV build on the app's own origin. That
origin is the one the backend's CORS list and Auth0 already trust, which a
packaged app (origin `null`) would not be. Updating the build updates the TV;
no reinstall.

Status: loader + packaging only. The TV build itself (Chromium 87 target,
webOS remote keys) is not written yet.

## Package
```bash
cd webos && npm install
WEBOS_APP_URL=https://<APP_HOST>/ npm run package   # → out/site.streamvault.matinee_0.1.0_all.ipk
```

## Install on the TV (Developer Mode)
1. On the TV: install **Developer Mode** from the LG Content Store, sign in
   with an LG developer account, turn **Dev Mode Status** and **Key Server** on.
   Note the TV's IP and the passphrase shown.
2. On the Mac (same network):
   ```bash
   npx ares-setup-device --add lgtv --info "{'host':'<TV_IP>','port':'9922','username':'prisoner'}"
   npx ares-novacom --device lgtv --getkey        # enter the passphrase
   npx ares-install --device lgtv out/site.streamvault.matinee_0.1.0_all.ipk
   npx ares-launch  --device lgtv site.streamvault.matinee
   npx ares-inspect --device lgtv site.streamvault.matinee --open   # devtools
   ```
3. Developer Mode apps expire after 50 hours unless **Extend** is pressed in
   the Developer Mode app (or the session renewed); reinstall if it lapses.
