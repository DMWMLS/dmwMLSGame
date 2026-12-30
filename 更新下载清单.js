/*
 * 扫描下载目录里的压缩包 / 安装包，生成 manifest.json 供官网读取。
 * 用法：在本文件所在目录执行  node 更新下载清单.js
 *
 * 目前扫描两个目录：
 *   assets/tools/      -> 工具下载页（ShortcutEditor-PvzDK 等），取最新一个包
 *   assets/app.game/   -> 游戏安装包（官网现走 GitHub 直链，此清单仅作留档）
 *
 * 换版本后跑一次即可，index.html 不用改（页面会优先读 manifest.json）。
 * 注：游戏安装包的展示信息（版本/大小）写在 index.html 的 GAME 常量里，
 *     因为它走 GitHub Releases 外链，本地清单管不到。
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const TARGETS = [
  { dir: path.join(ROOT, 'assets', 'tools'), exts: ['.zip', '.7z', '.rar', '.exe'] },
  { dir: path.join(ROOT, 'assets', 'app.game'), exts: ['.exe', '.dmg', '.apk'] }
];

function parseVersion(name) {
  const m = name.match(/(\d+(?:[\._]\d+)+)/);
  return m ? m[1].replace(/_/g, '.') : '';
}
function fmtDate(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

let done = 0;
for (const t of TARGETS) {
  if (!fs.existsSync(t.dir)) {
    console.log('· 跳过（目录不存在）：' + path.relative(ROOT, t.dir));
    continue;
  }
  const files = fs.readdirSync(t.dir)
    .filter((f) => t.exts.includes(path.extname(f).toLowerCase()))
    .map((f) => {
      const st = fs.statSync(path.join(t.dir, f));
      return { file: f, size: st.size, mtime: st.mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);

  if (!files.length) {
    console.log('· 跳过（没有可发布的文件）：' + path.relative(ROOT, t.dir));
    continue;
  }

  const pick = files[0];
  const out = path.join(t.dir, 'manifest.json');

  // 文件名里没有版本号时，沿用旧清单里手工填过的 version（手工填一次就会一直保留）
  let version = parseVersion(pick.file);
  if (!version && fs.existsSync(out)) {
    try {
      const old = JSON.parse(fs.readFileSync(out, 'utf8'));
      if (old && old.version) version = old.version;
    } catch (e) { /* 旧清单坏了就忽略 */ }
  }

  const manifest = {
    file: pick.file,
    version: version,
    size: pick.size,
    date: fmtDate(pick.mtime),
    updatedAt: new Date().toISOString()
  };
  fs.writeFileSync(out, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log('√ 已生成 ' + path.relative(ROOT, out));
  console.log('  ' + JSON.stringify(manifest));
  done++;
}

if (!done) {
  console.log('没有生成任何清单，检查 assets/tools 与 assets/app.game 是否有文件。');
}
