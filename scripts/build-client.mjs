/* 构建 PLC 工作台的浏览器半部：client/client.jsx（JSX）→ client/index.js。
 *
 * 用法：node plugins/fabbox/fabbox-plc/scripts/build-client.mjs
 * react / react/jsx-runtime 保持 external：宿主在 factory(require) 里注入。
 * 纯函数扫描引擎从 host/engine.js 打进 bundle，保证预览与宿主工具用同一份语义。
 */
import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const dir = path.dirname(scriptDir)
const entry = path.join(dir, 'client', 'client.jsx')
const outfile = path.join(dir, 'client', 'index.js')

const result = await build({
  entryPoints: [entry],
  bundle: true,
  write: false,
  format: 'iife',
  globalName: '__PLC_ENTRY',
  target: ['es2020'],
  jsx: 'automatic',
  define: {
    __PLC_BUILD__: JSON.stringify(new Date().toISOString().replace('T', ' ').slice(0, 16)),
  },
  external: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
  charset: 'utf8',
  legalComments: 'none',
})

const bundled = result.outputFiles[0].text
const header = [
  '// fabbox-plc —— 浏览器半部（由 client/client.jsx 构建，请勿直接编辑）。',
  '// 构建：node plugins/fabbox/fabbox-plc/scripts/build-client.mjs',
  '// 宿主协议：window.__ModuleLoader__.load({ id, factory(require) { return { apply } } })',
  'window.__ModuleLoader__.load({',
  "  id: 'fabbox-plc',",
  '  factory: (require) => {',
  '',
].join('\n')
const footer = [
  '',
  '    return __PLC_ENTRY',
  '  },',
  '})',
  '',
].join('\n')

fs.writeFileSync(outfile, header + bundled + footer)
console.log('[plc] client/index.js 已生成：' + path.relative(process.cwd(), outfile) + '（' + (fs.statSync(outfile).size / 1024).toFixed(1) + ' KB）')
