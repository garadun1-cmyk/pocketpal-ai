// Prepare only the explicitly selected Android Vulkan experiment.
const fs = require('fs');
const os = require('os');
const path = require('path');
const {execFileSync} = require('child_process');
const {createHash} = require('crypto');

const root = path.resolve(__dirname, '..');
const tools =
  process.env.POCKETPAL_TOOLS_ROOT ||
  path.join(
    process.env.LOCALAPPDATA || path.join(os.homedir(), '.cache'),
    'PocketPalTools',
  );
const pkg = path.join(root, 'node_modules', 'llama.rn');
const pins = [
  [
    'llama-vulkan-source',
    'https://github.com/ggml-org/llama.cpp.git',
    '8642541b255bfb5dc39cd351a178be09013a55d6',
  ],
  [
    'Vulkan-Headers-1.3.275',
    'https://github.com/KhronosGroup/Vulkan-Headers.git',
    '217e93c664ec6704ec2d8c36fa116c1a4a1e2d40',
  ],
  [
    'SPIRV-Headers-1.3.275',
    'https://github.com/KhronosGroup/SPIRV-Headers.git',
    '1c6bb2743599e6eb6f37b2969acc0aef812e32e3',
  ],
];

function run(command, args, cwd) {
  return execFileSync(command, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim();
}

function pinnedSource([name, url, sha]) {
  const dir = path.join(tools, name);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, {recursive: true});
    run('git', ['init', dir]);
    run('git', ['-C', dir, 'fetch', '--depth=1', url, sha]);
    run('git', ['-C', dir, 'checkout', '--detach', 'FETCH_HEAD']);
  }
  if (run('git', ['-C', dir, 'rev-parse', 'HEAD']) !== sha) {
    throw new Error(`Wrong pinned source in ${dir}; no files were replaced`);
  }
  if (
    run('git', ['-C', dir, 'status', '--porcelain', '--untracked-files=no'])
  ) {
    throw new Error(`Modified pinned source in ${dir}; inspect it first`);
  }
  return dir;
}

if (require(path.join(pkg, 'package.json')).version !== '0.13.0-rc.9') {
  throw new Error('This experiment requires confirmed llama.rn 0.13.0-rc.9');
}
if (process.platform !== 'win32') {
  throw new Error('Initial host-tool preparation is verified only on Windows');
}
const hostBin = path.join(tools, 'llvm-mingw-20241217-ucrt-x86_64', 'bin');
const hostC = path.join(hostBin, 'clang.exe');
const hostCxx = path.join(hostBin, 'clang++.exe');
const sdk = process.env.ANDROID_HOME || path.join(tools, 'android-sdk');
const glslc = path.join(
  sdk,
  'ndk',
  '27.3.13750724',
  'shader-tools',
  'windows-x86_64',
  'glslc.exe',
);
for (const tool of [hostC, hostCxx, glslc]) {
  if (!fs.existsSync(tool)) {
    throw new Error(
      `Missing prerequisite: ${tool}; see docs/android-vulkan-design.md`,
    );
  }
}
console.log(run(hostCxx, ['--version']));
console.log(run(glslc, ['--version']));
const [llama, vulkan, spirv] = pins.map(pinnedSource);
const upstreamHeader = path.join(llama, 'ggml', 'include', 'ggml-vulkan.h');
const vendoredHeader = path.join(
  pkg,
  'vendor',
  'llama.cpp',
  'ggml',
  'include',
  'ggml-vulkan.h',
);
const headerText = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
if (headerText(upstreamHeader) !== headerText(vendoredHeader)) {
  throw new Error(
    'Vendored Vulkan API header differs from the pinned llama.cpp',
  );
}
const copies = [
  [
    path.join(llama, 'ggml', 'src', 'ggml-vulkan'),
    path.join(pkg, 'vendor', 'llama.cpp', 'ggml', 'src', 'ggml-vulkan'),
  ],
  [
    path.join(vulkan, 'include'),
    path.join(pkg, 'vendor', 'Vulkan-Headers', 'include'),
  ],
  [
    path.join(spirv, 'include'),
    path.join(pkg, 'vendor', 'SPIRV-Headers', 'include'),
  ],
];
// Avoid the native recursive cp path: it misencodes this Windows Unicode path.
function copyDirectory(from, to) {
  fs.mkdirSync(to, {recursive: true});
  for (const entry of fs.readdirSync(from, {withFileTypes: true})) {
    const source = path.join(from, entry.name);
    const destination = path.join(to, entry.name);
    if (entry.isDirectory()) {
      copyDirectory(source, destination);
    } else if (entry.isFile()) {
      fs.copyFileSync(source, destination);
    } else {
      throw new Error(`Unexpected pinned source entry: ${source}`);
    }
  }
}
for (const [from, to] of copies) {
  copyDirectory(from, to);
}
for (const file of [
  path.join(copies[0][1], 'ggml-vulkan.cpp'),
  path.join(copies[0][1], 'vulkan-shaders', 'vulkan-shaders-gen.cpp'),
  path.join(copies[1][1], 'vulkan', 'vulkan.hpp'),
  path.join(copies[2][1], 'spirv', 'unified1', 'spirv.hpp'),
]) {
  if (!fs.existsSync(file) || fs.statSync(file).size === 0) {
    throw new Error(`Vulkan preparation is incomplete: ${file}`);
  }
}
const forward = value => value.replace(/\\/g, '/');
const loaderPatch = path.join(
  __dirname,
  'android-vulkan',
  'ggml-vulkan-loader.patch',
);
const backend = path.join(copies[0][1], 'ggml-vulkan.cpp');
fs.writeFileSync(backend, headerText(backend));
const patchDirectory = forward(
  path.relative(root, path.join(pkg, 'vendor', 'llama.cpp')),
);
run(
  'git',
  ['apply', '--check', `--directory=${patchDirectory}`, loaderPatch],
  root,
);
run('git', ['apply', `--directory=${patchDirectory}`, loaderPatch], root);
fs.writeFileSync(backend, headerText(backend));
fs.writeFileSync(
  path.join(pkg, 'android-vulkan-prepared.json'),
  JSON.stringify(
    {
      sources: pins.map(([name, url, commit]) => ({name, url, commit})),
      loaderPatchSha256: createHash('sha256')
        .update(fs.readFileSync(loaderPatch))
        .digest('hex'),
      hostC: forward(hostC),
      hostCxx: forward(hostCxx),
      glslc: forward(glslc),
      optionalShaderExtensions: false,
    },
    null,
    2,
  ) + '\n',
);
console.log(
  'Pinned Vulkan sources and headers prepared. CPU sources are unchanged.',
);
