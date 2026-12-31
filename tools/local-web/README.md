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

The launcher uses the extracted Web build. Changes to the engine or Lua scripts
require a new Web bundle. See [the Web build script](../../dist/build-web.sh).

## 本地网页版

准备好 Node.js 20 或更新版本。把上面链接中的网页包完整解压到仓库根目录下的
`local/web/`，把原版安装包放到 `local/LF2_v2.0a.exe`。双击本目录中的
`Play-OpenLF2.cmd` 即可启动。游戏只读取安装包中的数据，无需安装。

默认按 Enter 以 3 号玩家加入，用方向键移动，Enter 攻击，Shift 跳跃，
Ctrl 防御，F1 暂停。按键可在游戏的控制设置中更改。
