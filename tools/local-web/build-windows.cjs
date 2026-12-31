// SPDX-License-Identifier: MIT
// Windows x64 equivalent of dist/build-web.sh. All tools and outputs stay in build/web-win.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync, execFile } = require('node:child_process');
const execute = require('node:util').promisify(execFile);
const { join } = path;
const root = path.resolve(__dirname, '../..');
const work = join(root, 'build', 'web-win');
const native = join(work, 'native');
const vendor = join(work, 'vendor');
const prefix = join(work, 'prefix');
const em = join(work, 'install', 'emscripten');
const python = join(work, 'python', 'python.exe');
const cmakeBin = join(work, 'cmake-3.31.6-windows-x86_64', 'bin');
const cmake = join(cmakeBin, 'cmake.exe');
const gitBash = join(process.env.ProgramFiles || 'C:\\Program Files', 'Git', 'bin', 'bash.exe');
const system = join(process.env.SystemRoot || 'C:\\Windows', 'System32');
const env = { ...process.env, EM_CONFIG: join(work, '.emscripten'), EMSDK_PYTHON: python, EMCC_CORES: '8' };
for (const key of Object.keys(env)) if (key.toUpperCase() === 'PATH') delete env[key];
env.PATH = [path.dirname(python), em, cmakeBin, work, join(work, 'usr/bin'), join(work, 'install/bin'),
  path.dirname(process.execPath), process.env.PATH].join(';');

function run(exe, args, options = {}) {
  const result = spawnSync(exe, args, { cwd: root, env, stdio: 'inherit', windowsHide: true, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(path.basename(exe) + ' failed (' + result.status + ')');
}
function archive(directory, name, url, sha, marker, extra = [], target = directory) {
  if (fs.existsSync(join(directory, marker))) return;
  const file = join(directory, name);
  const hash = () => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (!fs.existsSync(file) || hash() !== sha) {
    console.log('Fetching', name);
    run(join(system, 'curl.exe'), ['--proto', '=https', '-fsSL', '--retry', '2', '--connect-timeout', '20',
      '--max-time', '1200', '--output', file, url]);
    if (hash() !== sha) throw new Error('SHA-256 mismatch for ' + name);
  }
  run(join(system, 'tar.exe'), ['-xf', file, '-C', target, ...extra]);
}
function configure(src, out, flags) {
  const args = ['-S', src, '-B', out, '-G', 'Ninja', '-DCMAKE_BUILD_TYPE=Release',
    '-DCMAKE_TOOLCHAIN_FILE=' + join(em, 'cmake/Modules/Platform/Emscripten.cmake'), ...flags];
  run(cmake, args.map(arg => arg.replaceAll('\\', '/')));
}
const ft = ['-DSDL3_DIR=' + prefix + '/lib/cmake/SDL3', '-DCMAKE_PREFIX_PATH=' + prefix,
  '-DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=BOTH', '-DFREETYPE_LIBRARY=' + prefix + '/lib/libfreetype.a',
  '-DFREETYPE_INCLUDE_DIR_ft2build=' + prefix + '/include/freetype2',
  '-DFREETYPE_INCLUDE_DIR_freetype2=' + prefix + '/include/freetype2'];
function library(src, out, lib, flags) {
  if (fs.existsSync(join(prefix, 'lib', lib))) return;
  const build = join(work, out);
  configure(join(vendor, src), build, ['-DCMAKE_INSTALL_PREFIX=' + prefix, ...flags]);
  run(cmake, ['--build', build, '-j', '8']);
  run(cmake, ['--install', build]);
}

function setup() {
  if (!fs.existsSync(gitBash)) throw new Error('Install Git for Windows in Program Files before setup.');
  fs.mkdirSync(vendor, { recursive: true });
  const sdk = 'https://storage.googleapis.com/webassembly/emscripten-releases-builds/';
  archive(work, 'wasm-binaries.zip', sdk + 'win/c387d7a7e9537d0041d2c3ae71b7538cc978104e/wasm-binaries.zip',
    '388e9fab2bc9f94e85b1541e6ae0f1d9a5b9dfa9d756d89a0a3fc7acc052fbd5', 'install/emscripten/emcc.bat');
  fs.mkdirSync(path.dirname(python), { recursive: true });
  archive(work, 'python-3.13.3-0-win-amd64.zip', sdk + 'deps/python-3.13.3-0-win-amd64.zip',
    '6fe7a540c6b8b185780467cf7495e884ee62316ec4abb19e1c735b8a77c62465', 'python/python.exe', [], path.dirname(python));
  const kit = 'cmake-3.31.6-windows-x86_64.zip';
  archive(work, kit, 'https://github.com/Kitware/CMake/releases/download/v3.31.6/' + kit,
    'd163cd3ab4959b0a53fa8988f2ddbd2e6c501658201e6a154386bad9dbe4f836', path.relative(work, cmake));
  archive(work, 'ninja-win.zip', 'https://github.com/ninja-build/ninja/releases/download/v1.12.1/ninja-win.zip',
    'f550fec705b6d6ff58f2db3c374c2277a37691678d6aba463adcbb129108467a', 'ninja.exe');
  archive(work, 'make.pkg.tar.zst', 'https://repo.msys2.org/msys/x86_64/make-4.4.1-3-x86_64.pkg.tar.zst',
    'af0bdba17f06fe037f0194069adaa31a8fe45f1a11381501896aea1fae37bd5d', 'usr/bin/make.exe', ['usr/bin/make.exe']);
  fs.writeFileSync(env.EM_CONFIG, [
    'import os, shutil', "BINARYEN_ROOT = os.path.join(os.path.dirname(__file__), 'install')",
    "LLVM_ROOT = os.path.join(BINARYEN_ROOT, 'bin')", "NODE_JS = shutil.which('node.exe')", ''
  ].join('\n'));
  // Follow the same release URLs and checksums as the Linux build.
  const recipe = fs.readFileSync(join(root, 'dist/build-web.sh'), 'utf8');
  const inputs = [...recipe.matchAll(/^fetch_source (\S+) (https:\/\/\S+) \\\s+([a-f0-9]{64})/gm)];
  if (inputs.length !== 5) throw new Error('Check the source list in dist/build-web.sh.');
  for (const [, name, url, sha] of inputs) {
    const dir = name.replace(/\.tar\.(gz|xz)$/, '');
    const marker = dir + '/.extracted-sha-' + sha;
    if (!fs.existsSync(join(vendor, marker))) {
      archive(vendor, name, url, sha, marker, ['--exclude=*/Xcode/*']);
      fs.writeFileSync(join(vendor, marker), '');
    }
  }
  fs.mkdirSync(join(em, 'cache/sysroot/lib/pkgconfig'), { recursive: true });
  run(python, [join(em, 'embuilder.py'), 'build', 'zlib', 'bzip2']);
  // Keep Windows' unrelated convert.exe out of the optional ImageMagick lookup.
  run(python, ['tools/icons/make_icons.py', join(work, 'icons')], { env: { ...env, PATH: path.dirname(python) } });
  library('SDL3-3.4.18', 'sdl', 'libSDL3.a', ['-DSDL_SHARED=OFF', '-DSDL_STATIC=ON', '-DSDL_TESTS=OFF',
    '-DSDL_EXAMPLES=OFF', '-DSDL_TEST_LIBRARY=OFF']);
  library('freetype-2.13.2', 'freetype', 'libfreetype.a', ['-DBUILD_SHARED_LIBS=OFF', '-DFT_DISABLE_ZLIB=ON',
    '-DFT_DISABLE_BZIP2=ON', '-DFT_DISABLE_PNG=ON', '-DFT_DISABLE_HARFBUZZ=ON', '-DFT_DISABLE_BROTLI=ON']);
  library('SDL3_ttf-3.2.2', 'sdl-ttf', 'libSDL3_ttf.a', [...ft, '-DBUILD_SHARED_LIBS=OFF',
    '-DSDLTTF_VENDORED=OFF', '-DSDLTTF_HARFBUZZ=OFF', '-DSDLTTF_PLUTOSVG=OFF', '-DSDLTTF_SAMPLES=OFF']);
  const bash = code => run(gitBash, ['--noprofile', '--norc', '-ec', 'export PATH=/usr/bin:$PATH; ' + code]);
  bash('make -C build/web-win/vendor/lua-5.2.4/src -j8 liblua.a CC=emcc AR="llvm-ar rcs" RANLIB=llvm-ranlib MYCFLAGS=-O2');
  if (!fs.existsSync(join(prefix, 'lib/libavformat.a'))) {
    bash('cd build/web-win/vendor/ffmpeg-7.1.5; ' +
      './configure --prefix="$(cd ../.. && pwd)/prefix" --target-os=none --arch=wasm32 --enable-cross-compile ' +
      '--host-cc=emcc --cc=emcc --cxx=em++ --ar=llvm-ar --ranlib=llvm-ranlib --nm=llvm-nm ' +
      '--disable-asm --disable-autodetect --disable-network --disable-pthreads --disable-doc --disable-programs ' +
      '--disable-avdevice --disable-avfilter --disable-postproc --disable-swscale --disable-debug --disable-stripping ' +
      '--disable-everything --disable-shared --enable-static --enable-decoder=wmav2 --enable-demuxer=asf ' +
      '--enable-swresample; make -j8; make install');
  }
}

function stageFiles() {
  fs.copyFileSync(join(root, 'dist/io.github.openlf2.OpenLF2.svg'), join(native, 'icon.svg'));
  fs.copyFileSync(join(root, 'dist/web/installer-store.js'), join(native, 'installer-store.js'));
  for (const name of ['favicon.ico', 'favicon-32.png', 'apple-touch-icon.png'])
    fs.copyFileSync(join(work, 'icons/web', name), join(native, name));
  const notices = {
    ffmpeg: 'vendor/ffmpeg-7.1.5/COPYING.LGPLv2.1',
    'ffmpeg-notes': 'vendor/ffmpeg-7.1.5/LICENSE.md',
    lua: 'vendor/lua-5.2.4/doc/readme.html',
    sdl3: 'vendor/SDL3-3.4.18/LICENSE.txt',
    'sdl3-ttf': 'vendor/SDL3_ttf-3.2.2/LICENSE.txt',
    freetype: 'vendor/freetype-2.13.2/docs/FTL.TXT',
    zlib: 'install/emscripten/cache/ports/zlib/zlib-1.3.1/LICENSE',
    bzip2: 'install/emscripten/cache/ports/bzip2/bzip2-1.0.6/LICENSE',
  };
  run(python, ['dist/collect-licenses.py', 'build/web-win/native/licenses',
    ...Object.entries(notices).flatMap(([name, file]) => ['--local', name + '=build/web-win/' + file])]);
}

// Only run Ninja for normal edits. Page reloads share an in-flight build.
let pending;
function rebuild() {
  if (!pending) pending = execute(join(work, 'ninja.exe'), ['-C', native, '-j8'], {
    env, cwd: root, windowsHide: true, maxBuffer: 8 * 1024 * 1024
  }).then(({ stdout }) => {
    if (stdout.includes('Linking CXX executable')) console.log('WebAssembly updated.');
  }).finally(() => { pending = undefined; });
  return pending;
}
module.exports = { native, rebuild };

if (require.main === module) {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Expected Windows x64.');
  const install = process.argv.includes('--setup');
  if (install) setup();
  if (!fs.existsSync(cmake)) throw new Error('Run node tools/local-web/build-windows.cjs --setup first.');
  if (install || !fs.existsSync(join(native, 'build.ninja'))) {
    configure(root, native, ['-DOPENLF2_DEPENDENCY_PROVIDER=web', '-DOPENLF2_WEB_LUA_ROOT=' + vendor + '/lua-5.2.4',
      '-DOPENLF2_WEB_FFMPEG_ROOT=' + prefix, '-DSDL3_ttf_DIR=' + prefix + '/lib/cmake/SDL3_ttf',
      ...ft, '-DOPENLF2_ICON_DIR=' + work + '/icons']);
  }
  run(cmake, ['--build', native, '-j', '8']);
  stageFiles();
  console.log('Built OpenLF2 Web in', native);
}
