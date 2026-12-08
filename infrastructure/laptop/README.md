# Run the API on your own laptop

Free, no card, and a home connection is a residential IP, so Real-Debrid and
Torrentio are far less likely to refuse it than a datacenter's. The phone app
only works while the laptop is on, awake and online.

Tailscale Funnel gives the laptop a fixed public HTTPS address
(`https://<laptop>.<tailnet>.ts.net`), so the app is built once.

## One-time setup

1. Install Tailscale and sign in (Mac: `brew install --cask tailscale-app`;
   Windows: https://tailscale.com/download/windows).
2. In https://login.tailscale.com/admin/dns turn on **MagicDNS** and
   **HTTPS Certificates**.
3. Run `tailscale funnel --bg 4000`. The first time it prints a link to enable
   Funnel for your tailnet; open it, approve, run the command again. It then
   prints your address.

## Every time

```bash
infrastructure/laptop/start-api.sh        # backend in production mode, port 4000
curl https://<laptop>.<tailnet>.ts.net/health
```

Keep the laptop awake (Mac: `caffeinate -s`; Windows: Power settings, never sleep
while plugged in).

## Point the app at it

```bash
cd app
VITE_API_URL=https://<laptop>.<tailnet>.ts.net npm run build   # then sync + build the APK as before
```

## Moving to the Windows laptop

1. **Free the name on the Mac.** `tailscale funnel reset`, then in
   https://login.tailscale.com/admin/machines rename the Mac (e.g. `old-mac`).
2. **Install on Windows:** Git, Tailscale (sign in to the same account), and Bun
   (PowerShell: `powershell -c "irm bun.sh/install.ps1 | iex"`). Reopen PowerShell.
3. **Name it like the Mac was.** In the machines list, rename the Windows laptop
   to `jagajiths-macbook-air`, so the address (and the already-built app) stays
   the same. If Tailscale gives it a `-1` suffix, the Mac still holds the name.
4. **Get the code:** `git clone https://github.com/jagajith23/StreamVault`, then
   `git checkout feat/ui-refresh` (until it is merged), and `cd backend; bun install`.
5. **Copy `.env.local`** from the Mac into the repo root (USB stick or AirDrop-like
   transfer; never through git or a chat). Only the backend values are used.
6. **Start:** `powershell -ExecutionPolicy Bypass -File infrastructure\laptop\start-api.ps1`,
   then `tailscale funnel --bg 4000`. Check
   `https://jagajiths-macbook-air.tail8aea2c.ts.net/health`.
7. **Keep it on:** Settings → System → Power: sleep "Never" when plugged in; lid
   close action "Do nothing" (Control Panel → Power Options). To start at login,
   Task Scheduler → Create Task → trigger "At log on", action `powershell.exe`
   with the arguments from step 6.
