#!/usr/bin/env node
/* PLC 插件的确定性验收：引擎、导出、宿主工具路径约束与预览 bundle。
 *
 * 用法：node plugins/fabbox/fabbox-plc/benchmark/verify/verify-plc.mjs
 * 不连接真实 PLC，不启动 Electron，不调用模型。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(fileURLToPath(new URL('../../../../..', import.meta.url)))
const PLUGIN = path.join(ROOT, 'plugins/fabbox/fabbox-plc')
const require = createRequire(import.meta.url)
const engine = require(path.join(PLUGIN, 'host/engine.js'))
const exporter = require(path.join(PLUGIN, 'host/export.js'))
const plugin = require(path.join(PLUGIN, 'host/index.js'))

const results = []
function check(name, fn) {
  try {
    const value = fn()
    results.push({ name, ok: true })
    console.log('  ✓ ' + name)
    return value
  } catch (error) {
    results.push({ name, ok: false, error })
    console.log('  ✗ ' + name + '  —  ' + (error && error.message ? error.message : String(error)))
    return null
  }
}
async function checkAsync(name, fn) {
  try {
    await fn()
    results.push({ name, ok: true })
    console.log('  ✓ ' + name)
  } catch (error) {
    results.push({ name, ok: false, error })
    console.log('  ✗ ' + name + '  —  ' + (error && error.message ? error.message : String(error)))
  }
}

function readFixture(name) {
  return JSON.parse(fs.readFileSync(path.join(PLUGIN, 'benchmark/fixtures', name), 'utf8'))
}

function makeFeatureProject() {
  return {
    schema: engine.SCHEMA,
    name: '功能覆盖',
    controller: { vendor: 'generic', model: 'Test PLC' },
    scanMs: 10,
    io: [
      { address: 'X0', name: '运行', direction: 'input' },
      { address: 'X1', name: '复位', direction: 'input' },
      { address: 'Y0', name: '比较输出', direction: 'output' },
      { address: 'Y1', name: '逻辑非输出', direction: 'output' },
      { address: 'Y2', name: 'TON 输出', direction: 'output' },
      { address: 'Y3', name: 'TOF 输出', direction: 'output' },
    ],
    tags: [
      { address: 'M0', name: '运行锁存', type: 'bool' },
      { address: 'T0', name: '断电延时', type: 'timer', presetMs: 100 },
      { address: 'T1', name: '通电延时', type: 'timer', presetMs: 40 },
      { address: 'D0', name: '目标值', type: 'word', initial: 0 },
      { address: 'D1', name: '累加值', type: 'word', initial: 0 },
    ],
    rungs: [
      { id: 'R1', conditions: 'X0', outputs: [{ type: 'coil', device: 'M0' }] },
      { id: 'R2', conditions: { type: 'contact', device: 'M0' }, outputs: [{ type: 'move', device: 'D0', value: 12 }] },
      { id: 'R3', conditions: { type: 'compare', left: 'D0', op: '>=', right: 10 }, outputs: [{ type: 'coil', device: 'Y0' }] },
      { id: 'R4', conditions: { type: 'contact', device: 'M0' }, outputs: [{ type: 'add', device: 'D1', value: 5 }] },
      { id: 'R5', conditions: { type: 'not', item: { type: 'contact', device: 'X1' } }, outputs: [{ type: 'coil', device: 'Y1' }] },
      { id: 'R6', conditions: { type: 'contact', device: 'M0' }, outputs: [{ type: 'ton', device: 'T1', presetMs: 40 }] },
      { id: 'R7', conditions: { type: 'contact', device: 'M0' }, outputs: [{ type: 'tof', device: 'T0', presetMs: 100 }] },
      { id: 'R8', conditions: { type: 'contact', device: 'T1' }, outputs: [{ type: 'coil', device: 'Y2' }] },
      { id: 'R9', conditions: { type: 'contact', device: 'T0' }, outputs: [{ type: 'coil', device: 'Y3' }] },
    ],
    scenarios: [
      {
        id: 'features',
        name: '比较/移动/TON/TOF/非逻辑',
        durationMs: 400,
        events: [
          { atMs: 0, device: 'X0', value: true },
          { atMs: 40, device: 'X0', value: false },
        ],
        expect: [
          { atMs: 20, device: 'Y0', value: true },
          { atMs: 20, device: 'D0', op: '==', value: 12 },
          { atMs: 20, device: 'D1', op: '>=', value: 5 },
          { atMs: 20, device: 'Y1', value: true },
          { atMs: 40, device: 'Y2', value: true },
          { atMs: 60, device: 'Y3', value: true },
          { atMs: 170, device: 'Y3', value: false },
        ],
      },
    ],
  }
}

console.log('PLC 插件验收')
console.log('')

console.log('模型与扫描引擎')
const fixture = readFixture('conveyor.plc')
const analysis = check('conveyor fixture 通过校验', () => {
  const result = engine.analyzeProject(fixture)
  assert.equal(result.ok, true, result.errors.join('；'))
  assert.equal(result.stats.rungs, 7)
  assert.equal(result.stats.timers, 1)
  assert.equal(result.stats.counters, 1)
  return result
})

if (analysis) {
  check('IO / 定时器 / 计数器统计正确', () => {
    const devices = analysis.compiled.devices
    assert.ok(devices.get('X0'))
    assert.equal(devices.get('T0').presetMs, 1000)
    assert.equal(devices.get('C0').preset, 3)
    assert.equal(devices.get('Y2').kind, 'bool')
  })
  check('启动保持与停止复位场景通过', () => {
    const result = engine.runSimulation(fixture, { scenarioId: 'three-parts' })
    assert.equal(result.ok, true)
    assert.equal(result.failed, 0)
    assert.equal(result.assertions.length, 5)
    assert.equal(result.summary.counters.C0.value, 3)
  })
  check('停止后计数清零场景通过', () => {
    const result = engine.runSimulation(fixture, { scenarioId: 'stop-and-reset' })
    assert.equal(result.ok, true)
    assert.equal(result.summary.counters.C0.value, 0)
    assert.equal(result.summary.outputs.Y0, false)
  })
  check('相同输入得到确定性结果', () => {
    const first = engine.runSimulation(fixture, { scenarioId: 'three-parts' })
    const second = engine.runSimulation(fixture, { scenarioId: 'three-parts' })
    assert.deepEqual(first.summary, second.summary)
    assert.deepEqual(first.assertions.map((item) => item.status), second.assertions.map((item) => item.status))
  })
}

const featureProject = makeFeatureProject()
const featureAnalysis = check('比较/移动/非逻辑/定时器项目通过校验', () => {
  const result = engine.analyzeProject(featureProject)
  assert.equal(result.ok, true, result.errors.join('；'))
  assert.equal(result.compiled.timerModes.get('T0'), 'TOF')
  return result
})
if (featureAnalysis) {
  check('比较、MOVE、ADD 与 TOF 语义正确', () => {
    const result = engine.runSimulation(featureProject, { scenarioId: 'features' })
    assert.equal(result.ok, true, result.assertions.map((item) => item.device + ':' + item.status + ':' + item.actual).join(','))
    assert.equal(result.summary.words.D0, 12)
    assert.equal(result.summary.words.D1, 20)
    assert.equal(result.summary.outputs.Y0, true)
    assert.equal(result.summary.outputs.Y1, true)
  })
}

console.log('')
console.log('校验与导出')
check('非法重载地址给出明确错误', () => {
  const result = engine.analyzeProject({
    name: 'bad',
    io: [{ address: 'Y0', name: '输出', direction: 'input' }],
    rungs: [{ id: 'R1', conditions: 'X0', outputs: [{ type: 'coil', device: 'X0' }] }],
  })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some((item) => item.includes('direction')))
  assert.ok(result.errors.some((item) => item.includes('不能驱动')))
})
check('未知输出类型被拒绝', () => {
  const result = engine.analyzeProject({ name: 'bad', io: [], rungs: [{ id: 'R1', conditions: 'X0', outputs: [{ type: 'servo', device: 'Y0' }] }] })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some((item) => item.includes('输出类型不支持')))
})
if (analysis) {
  check('ST 导出包含 TON/CTU 与梯形图条件', () => {
    const st = exporter.projectToSt(analysis.compiled)
    assert.match(st, /PROGRAM/)
    assert.match(st, /T0\(IN := M1, PT := T#1000ms\);/)
    assert.match(st, /C0\(CU := T0\.Q, R := X1, PV := 3\);/)
    assert.match(st, /M0 := \(X0 OR M0\) AND NOT X1 AND X3;/)
    assert.doesNotMatch(st, /undefined/)
  })
  check('IL 导出包含 LD/ANB/OUT', () => {
    const il = exporter.projectToIl(analysis.compiled)
    assert.match(il, /LD X0/)
    assert.match(il, /ORB/)
    assert.match(il, /OUT T0 K10/)
    assert.match(il, /OUT C0 K3/)
    assert.match(il, /RST C0/)
  })
  check('CSV / Markdown 导出为 UTF-8 文本且无 undefined', () => {
    const csv = exporter.projectToCsv(analysis.compiled)
    const md = exporter.projectToMarkdown(analysis.compiled)
    assert.ok(csv.startsWith('\uFEFF'))
    assert.match(csv, /X0/)
    assert.match(md, /## 梯形图逻辑/)
    assert.match(md, /## 能力边界/)
    assert.doesNotMatch(csv + md, /undefined/)
  })
}

console.log('')
console.log('宿主工具')
const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'fabbox-plc-verify-'))
const registered = new Map()
const fakeContext = {
  logger: { info: () => {}, warn: () => {}, error: () => {} },
  tools: { register: (tool) => { registered.set(tool.definition.name, tool); return () => registered.delete(tool.definition.name) } },
}
plugin.apply(fakeContext, { defaultScanMs: 20 })
const runCtx = { workspacePath: workspace, permission: 'workspace-write', onPhase: () => {} }
const tools = (name) => registered.get(name)

await checkAsync('注册五个宿主工具', () => {
  assert.deepEqual([...registered.keys()].sort(), ['plc_clarify', 'plc_export', 'plc_generate', 'plc_simulate', 'plc_validate'])
})
await checkAsync('澄清工具返回可提问的 questions', async () => {
  const result = await tools('plc_clarify').run({ request: '用 FX5U 做输送线，X0 启动，Y0 电机' }, runCtx)
  assert.equal(result.ok, true)
  assert.match(result.output, /ask_user_question/)
  assert.match(result.output, /plc-safety/)
})
await checkAsync('生成工具写入 .plc 与四类程序文件', async () => {
  const result = await tools('plc_generate').run({ ...fixture, path: 'plc/conveyor/conveyor.plc' }, runCtx)
  assert.equal(result.ok, true, result.error)
  for (const ext of ['.plc', '.st', '.il', '.io.csv', '.md']) {
    assert.equal(fs.existsSync(path.join(workspace, 'plc/conveyor/conveyor' + ext)), true, ext)
  }
  assert.ok(result.deliverables.length >= 5)
})
await checkAsync('export:false 时只写 .plc 项目', async () => {
  const result = await tools('plc_generate').run({ ...fixture, name: '不导出', path: 'plc/noexport/noexport.plc', export: false }, runCtx)
  assert.equal(result.ok, true, result.error)
  assert.equal(fs.existsSync(path.join(workspace, 'plc/noexport/noexport.plc')), true)
  assert.equal(fs.existsSync(path.join(workspace, 'plc/noexport/noexport.st')), false)
  assert.equal(fs.existsSync(path.join(workspace, 'plc/noexport/noexport.il')), false)
})
await checkAsync('校验工具读取并复核生成结果', async () => {
  const result = await tools('plc_validate').run({ path: 'plc/conveyor/conveyor.plc' }, runCtx)
  assert.equal(result.ok, true, result.output)
  assert.match(result.output, /PLC 校验通过/)
})
await checkAsync('仿真工具运行场景并写入报告', async () => {
  const result = await tools('plc_simulate').run({ path: 'plc/conveyor/conveyor.plc', scenarioId: 'three-parts' }, runCtx)
  assert.equal(result.ok, true, result.error)
  assert.match(result.output, /断言：5\/5 通过/)
  assert.equal(fs.existsSync(path.join(workspace, 'plc/conveyor/conveyor.simulation.md')), true)
  assert.ok(result.deliverable)
})
await checkAsync('导出工具只写请求的格式', async () => {
  const result = await tools('plc_export').run({ path: 'plc/conveyor/conveyor.plc', formats: ['st'] }, runCtx)
  assert.equal(result.ok, true, result.error)
  assert.match(result.output, /conveyor\.st/)
  assert.doesNotMatch(result.output, /conveyor\.il/)
})
await checkAsync('路径穿越被拒绝', async () => {
  const result = await tools('plc_validate').run({ path: '../outside.plc' }, runCtx)
  assert.equal(result.ok, false)
  assert.match(result.error, /工作区/)
})
await checkAsync('只读模式拒绝生成', async () => {
  const result = await tools('plc_generate').run({ ...fixture, name: '只读测试', path: 'plc/readonly/readonly.plc' }, { ...runCtx, permission: 'readonly' })
  assert.equal(result.ok, false)
  assert.match(result.error, /只读/)
})
await checkAsync('已存在项目默认不覆盖', async () => {
  const result = await tools('plc_generate').run({ ...fixture, path: 'plc/conveyor/conveyor.plc' }, runCtx)
  assert.equal(result.ok, false)
  assert.match(result.error, /已存在/)
})
await checkAsync('覆盖开关允许更新并保留导出', async () => {
  const result = await tools('plc_generate').run({ ...fixture, path: 'plc/conveyor/conveyor.plc', overwrite: true }, runCtx)
  assert.equal(result.ok, true, result.error)
})
await checkAsync('client bundle 注册 PLC 预览 provider', async () => {
  const bundle = fs.readFileSync(path.join(PLUGIN, 'client/index.js'), 'utf8')
  assert.match(bundle, /__ModuleLoader__\.load/)
  assert.match(bundle, /plc-workbench/)
  assert.match(bundle, /kinds:\s*\["plc"\]/)
  assert.doesNotMatch(bundle, /node:fs/)
})
fs.rmSync(workspace, { recursive: true, force: true })

console.log('')
const failed = results.filter((item) => !item.ok)
console.log('汇总：' + (results.length - failed.length) + '/' + results.length + ' 项通过')
if (failed.length) {
  for (const item of failed) console.error('失败：' + item.name + ' — ' + (item.error && item.error.stack ? item.error.stack : item.error))
  process.exit(1)
}
console.log('PLC 插件验收通过')
