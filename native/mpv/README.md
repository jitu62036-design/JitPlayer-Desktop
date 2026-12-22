# Native Playback Runtime (Windows x64)

During the GitHub Actions **Windows Build** workflow (`.github/workflows/windows-build.yml`), the official Windows x64 `mpv` / `libmpv` runtime binaries are automatically downloaded and extracted into this directory, then bundled into `resources/mpv/` inside `JitPlayer-Setup-1.0.0.exe` via `electron-builder.yml`.

For local Windows development builds, place `mpv.exe` and its companion DLLs directly inside this folder.
