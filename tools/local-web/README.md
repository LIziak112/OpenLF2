# Local web launcher

Play the OpenLF2 Web release offline with Node.js 20 or newer. The launcher
serves the game on the loopback interface and loads the original installer as
data. It never runs the installer. The first visit defaults to Chinese if no
game settings have been saved for this origin.

1. Get the [OpenLF2 v1.2.1 Web bundle](https://github.com/OpenLF2/OpenLF2/releases/download/v1.2.1/OpenLF2-Web.zip).
   Extract the whole archive, including its licenses, into `local/web/` at the
   repository root. Check that `local/web/openlf2.wasm` exists.
2. Place your copy of [LF2_v2.0a.exe](https://lf2.net/download_lf2_b5.html) in
   `local/`. This launcher checks the SHA-256 of the 29,586,263-byte installer
   from lf2.net. Keep the installer and extracted bundle in the ignored
   `local/` directory.
3. On Windows, double-click `tools/local-web/Play-OpenLF2.cmd`. On any supported
   system, run `node tools/local-web/serve.cjs` from the repository root and
   open [the game](http://127.0.0.1:8122/). Press Ctrl+C in the server terminal to stop.

If the installer and `web/` are already together elsewhere, set
`OPENLF2_LOCAL_DIR` to the absolute path of their parent directory.
`OPENLF2_PORT` overrides the default port of 8122.

This mode uses the extracted Web release. To preview local edits, use source
mode below. The [Linux/Docker build](../../dist/build-web.sh) remains available.

## Windows x64 source preview

Use Node.js 20+, Git for Windows (standard Program Files location), and Windows
with curl.exe and a tar.exe that supports zstd. From the repository root, run
`node tools/local-web/build-windows.cjs --setup` once. This downloads the pinned
tools and dependencies, builds them for WebAssembly, and compiles the checkout.
Keep the directory `build/web-win/` for subsequent incremental builds.

Put your original installer in `local/`, or set `OPENLF2_LOCAL_DIR` as above.
The Windows shortcut also looks for the installer next to the checkout.
Double-click `tools/local-web/Dev-OpenLF2.cmd`, or run
`node tools/local-web/serve.cjs --source` and open [the source preview](http://127.0.0.1:8123/).
This uses `build/web-win/native/` and does not require a downloaded Web release.

* Save Lua or package manifest edits under `scripts/` and reload. The launcher
  gives the runtime a fresh script directory and uses fonts from the build.
* Reload after changing C++ or headers. Ninja recompiles affected targets and
  links the game before serving the page. Build errors appear in the browser.
  Reloading starts a new game session.
* Restart the server after changes to the Node launcher. Run
  `node tools/local-web/build-windows.cjs` to build manually.

## 本地网页版

准备好 Node.js 20 或更新版本。把上面链接中的网页包完整解压到仓库根目录下的
`local/web/`，把原版安装包放到 `local/LF2_v2.0a.exe`。双击本目录中的
`Play-OpenLF2.cmd` 即可启动。游戏只读取安装包中的数据，无需安装。

默认按 Enter 以 3 号玩家加入，用方向键移动，Enter 攻击，Shift 跳跃，
Ctrl 防御，F1 暂停。按键可在游戏的控制设置中更改。

## 从源码开发

Windows x64 首次运行 `node tools/local-web/build-windows.cjs --setup` 配置编译环境。
以后双击 `Dev-OpenLF2.cmd`，访问 [源码版](http://127.0.0.1:8123/)。
此模式只需要原版安装包和本地编译产物。保存 Lua 脚本或 C++ 代码后刷新页面，
前者直接读取，后者会先增量编译。刷新会重开游戏。修改启动服务本身后需重启服务。
