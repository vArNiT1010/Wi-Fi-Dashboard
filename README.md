# Wi-Fi Dashboard

An interactive Windows and macOS desktop dashboard for connection statistics and internet speed tests.

Built with OpenAI Codex.

## Download

Open the [releases page](https://github.com/baliyanneha2003-bit/Wi-Fi-Dashboard/releases).

### Windows

1. Download the `Windows-x64.zip` asset from the latest release.
2. Extract the entire ZIP, then open `Wi-Fi Dashboard.exe` inside the extracted folder.

### macOS

1. Download the `macOS-Universal.dmg` asset from the latest release.
2. Open the DMG and copy Wi-Fi Dashboard to Applications.
3. Open Wi-Fi Dashboard from Applications.

These builds are not publisher-signed or notarized. Your operating system may warn about an unrecognized developer. Use a trusted, signed distribution if your organization requires one.

## Using the dashboard

- Select a color theme in the header.
- View local traffic and available link statistics. Windows and macOS expose different Wi-Fi details. Unavailable fields show N/A.
- Select **Start speed test** to measure download, upload and latency against Cloudflare. A complete test transfers about 26 MB and requires internet access.
- Enter your plan speed to compare it with the latest download result.
- Pause the monitor whenever you want to stop collecting local counters.

Link rates describe the local adapter connection. Internet test results measure the route to Cloudflare and can vary with congestion and server location. The app does not change network settings.

## Build from source

Install Node.js 24, then run `npm ci` and `npm test`. Use `npm start` for development. Run `npm run build:win` on Windows or `npm run build:mac` on macOS. Build outputs go to `dist/`.

The GitHub Actions workflow **Build cross-platform release** builds both platforms and publishes version 1.1.0 when manually started. The release tag must not already exist.
