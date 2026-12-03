'use strict'

/**
 * Fabbox PLC 插件宿主入口。
 *
 * 提供对话工具：需求澄清、项目生成、校验、离线仿真与程序文本导出。
 * 所有路径限定在当前会话工作区；项目文件是右侧 PLC 工作台的数据源，
 * 预览只读 .plc，不执行插件代码或外部命令。
 *
 * 能力边界：仿真引擎是固定扫描周期的离线模型，不连接真实 PLC，
 * 不生成 GX Works / TIA Portal 原生工程，也不替代安全回路验收。
 */

const fs = require('node:fs')
const path = require('node:path')
const engine = require('./engine')
const exporter = require('./export')
const { buildClarification, formatClarification } = require('./clarify')

const PLUGIN_ID = 'fabbox-plc'
const SCHEMA = engine.SCHEMA
const MAX_PROJECT_BYTES = 4 * 1024 * 1024
const MAX_SIM_REPORT_BYTES = 1024 * 1024
const TOOL_CLARIFY = 'plc_clarify'
const TOOL_GENERATE = 'plc_generate'
const TOOL_VALIDATE = 'plc_validate'
const TOOL_SIMULATE = 'plc_simulate'
const TOOL_EXPORT = 'plc_export'

const KIND_BY_EXT = {
  '.plc': 'other',
  '.st': 'other',
  '.il': 'other',
  '.csv': 'other',
  '.md': 'md',
}

function loggerOf(ctx) {
  return ctx && ctx.logger && typeof ctx.logger.info === 'function'
    ? ctx.logger
    : { info: () => undefined, warn: () => undefined, error: () => undefined }
}

function errorMessage(error) {
  return error && error.message ? String(error.message) : String(error)
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function workspaceOf(runCtx) {
  const workspace = runCtx && typeof runCtx.workspacePath === 'string' ? runCtx.workspacePath : ''
  if (!workspace) throw new Error('缺少会话工作区，无法定位 PLC 项目')
  return path.resolve(workspace)
}

function realPathInside(workspace, target) {
  let realWorkspace
  try {
    realWorkspace = fs.realpathSync(workspace)
  } catch {
    return false
  }
  let probe = target
  const rest = []
  while (!fs.existsSync(probe)) {
    const parent = path.dirname(probe)
    if (parent === probe) return false
    rest.unshift(path.basename(probe))
    probe = parent
  }
  let realProbe
  try {
    realProbe = fs.realpathSync(probe)
  } catch {
    return false
  }
  const resolved = rest.length ? path.resolve(realProbe, ...rest) : realProbe
  return resolved === realWorkspace || resolved.startsWith(realWorkspace + path.sep)
}

/** 接受工作区相对路径，绝对路径也必须落在工作区内。 */
function resolveInWorkspace(input, workspace) {
  const raw = String(input || '').trim()
  if (!raw) throw new Error('缺少文件路径')
  if (raw.includes('\0')) throw new Error('文件路径包含非法字符')
  const target = path.resolve(workspace, raw)
  const relative = path.relative(workspace, target)
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('路径必须位于当前会话工作区内：' + raw)
  }
  if (!realPathInside(workspace, target)) {
    throw new Error('路径经符号链接解析后落在工作区之外：' + raw)
  }
  return target
}

function slugifyName(name) {
  const slug = String(name || '')
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 64)
  return slug || 'plc-project'
}

function defaultProjectPath(name) {
  const slug = slugifyName(name)
  return 'plc/' + slug + '/' + slug + '.plc'
}

function resolveProjectPath(input, workspace, name) {
  const raw = String(input || '').trim() || defaultProjectPath(name)
  const withExtension = path.extname(raw) ? raw : raw + '.plc'
  const target = resolveInWorkspace(withExtension, workspace)
  if (path.extname(target).toLowerCase() !== '.plc') {
    throw new Error('PLC 项目文件扩展名必须是 .plc，当前为 ' + path.extname(target))
  }
  return target
}

function relativeLabel(target, workspace) {
  return path.relative(workspace, target).split(path.sep).join('/')
}

function requireWritable(runCtx) {
  if (runCtx && runCtx.permission === 'readonly') throw new Error('当前为只读权限模式，不能生成或修改 PLC 项目')
}

function writeAtomic(target, content) {
  fs.mkdirSync(path.dirname(target), { recursive: true })
  const temporary = target + '.tmp-' + process.pid + '-' + Date.now().toString(36)
  fs.writeFileSync(temporary, content, 'utf8')
  try {
    if (fs.existsSync(target)) fs.rmSync(target, { force: true })
    fs.renameSync(temporary, target)
  } catch (error) {
    try { fs.rmSync(temporary, { force: true }) } catch { /** 清理失败不覆盖原始错误 */ }
    throw error
  }
}

function readProjectFile(input, workspace) {
  const target = resolveInWorkspace(input, workspace)
  const stat = fs.statSync(target)
  if (!stat.isFile()) throw new Error('不是文件：' + input)
  if (stat.size > MAX_PROJECT_BYTES) throw new Error('PLC 项目文件超过 ' + formatBytes(MAX_PROJECT_BYTES) + '，已拒绝读取')
  const text = fs.readFileSync(target, 'utf8')
  let raw
  try {
    raw = JSON.parse(text)
  } catch (error) {
    throw new Error('PLC 项目不是有效 JSON：' + errorMessage(error))
  }
  if (!raw || typeof raw !== 'object') throw new Error('PLC 项目 JSON 根节点必须是对象')
  return { target, raw, text, size: stat.size }
}

function deliverableFor(file, description) {
  const stat = fs.statSync(file)
  return {
    id: 'plc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
    name: path.basename(file),
    path: file,
    kind: KIND_BY_EXT[path.extname(file).toLowerCase()] || 'other',
    size: stat.size,
    createdAt: Date.now(),
    description,
  }
}

function formatIssues(errors, warnings) {
  const lines = []
  if (errors.length) {
    lines.push('错误：')
    for (const item of errors.slice(0, 30)) lines.push('- ' + item)
    if (errors.length > 30) lines.push('- …另有 ' + (errors.length - 30) + ' 个错误')
  }
  if (warnings.length) {
    lines.push('警告：')
    for (const item of warnings.slice(0, 20)) lines.push('- ' + item)
    if (warnings.length > 20) lines.push('- …另有 ' + (warnings.length - 20) + ' 个警告')
  }
  if (!lines.length) lines.push('未发现校验问题。')
  return lines.join('\n')
}

function formatStats(stats) {
  return [
    'IO ' + stats.io,
    '软元件 ' + stats.devices,
    'rung ' + stats.rungs,
    '输出 ' + stats.outputs,
    '定时器 ' + stats.timers,
    '计数器 ' + stats.counters,
    '场景 ' + stats.scenarios,
    '断言 ' + stats.assertions,
  ].join(' · ')
}

function formatValue(value) {
  if (typeof value === 'boolean') return value ? 'ON' : 'OFF'
  if (value === undefined || value === null) return '—'
  return String(value)
}

function formatSimulation(result) {
  const lines = []
  lines.push('仿真' + (result.ok ? '通过' : '未通过') + '：' + result.name)
  if (result.scenario) lines.push('场景：' + result.scenario.name + '（' + result.scenario.id + '）')
  lines.push('扫描：' + result.scanMs + ' ms · ' + result.cycles + ' 个周期 · ' + result.durationMs + ' ms · 事件 ' + result.events + ' 个')
  lines.push('断言：' + (result.assertions.length - result.failed) + '/' + result.assertions.length + ' 通过')
  if (result.assertions.length) {
    for (const assertion of result.assertions) {
      const expected = assertion.device + ' ' + assertion.op + ' ' + (typeof assertion.value === 'boolean' ? (assertion.value ? 'TRUE' : 'FALSE') : assertion.value)
      const status = assertion.status === 'pass' ? '通过' : assertion.status === 'missed' ? '未到时刻' : '失败'
      const actual = assertion.device.startsWith('T')
        ? assertion.actual + ' ms'
        : assertion.device.startsWith('C')
          ? String(assertion.actual)
          : formatValue(assertion.actual)
      lines.push('- [' + status + '] @' + assertion.atMs + ' ms · ' + expected + ' → 实际 ' + actual + (assertion.comment ? '（' + assertion.comment + '）' : ''))
    }
  }
  const summary = result.summary
  const outputs = Object.entries(summary.outputs || {}).map(([address, value]) => address + '=' + formatValue(value))
  if (outputs.length) lines.push('最终输出：' + outputs.join(' '))
  const timers = Object.entries(summary.timers || {}).map(([address, timer]) => address + '=' + timer.elapsedMs + '/' + timer.presetMs + ' ms' + (timer.q ? ' ON' : ''))
  if (timers.length) lines.push('定时器：' + timers.join(' '))
  const counters = Object.entries(summary.counters || {}).map(([address, counter]) => address + '=' + counter.value + '/' + counter.preset + (counter.q ? ' ON' : ''))
  if (counters.length) lines.push('计数器：' + counters.join(' '))
  if (result.warnings && result.warnings.length) {
    lines.push('提示：')
    for (const warning of result.warnings.slice(0, 8)) lines.push('- ' + warning)
  }
  return lines.join('\n')
}

function simulationMarkdown(result, project, projectRelative) {
  const lines = []
  lines.push('# 仿真报告 · ' + project.name)
  lines.push('')
  lines.push('| 项目 | 内容 |')
  lines.push('| --- | --- |')
  lines.push('| 项目文件 | `' + projectRelative + '` |')
  lines.push('| 场景 | ' + (result.scenario ? result.scenario.name + '（`' + result.scenario.id + '`）' : '自由仿真') + ' |')
  lines.push('| 扫描周期 | ' + result.scanMs + ' ms |')
  lines.push('| 仿真时长 | ' + result.durationMs + ' ms · ' + result.cycles + ' 个周期 |')
  lines.push('| 断言 | ' + (result.assertions.length - result.failed) + '/' + result.assertions.length + ' 通过 |')
  lines.push('| 结论 | ' + (result.ok ? '通过' : '未通过') + ' |')
  lines.push('')
  if (result.assertions.length) {
    lines.push('## 断言结果')
    lines.push('')
    lines.push('| 时刻 | 断言 | 结果 | 实际值 | 备注 |')
    lines.push('| --- | --- | --- | --- | --- |')
    for (const assertion of result.assertions) {
      const expected = assertion.device + ' ' + assertion.op + ' ' + (typeof assertion.value === 'boolean' ? (assertion.value ? 'TRUE' : 'FALSE') : assertion.value)
      const status = assertion.status === 'pass' ? '通过' : assertion.status === 'missed' ? '未到时刻' : '失败'
      lines.push('| ' + assertion.atMs + ' ms | `' + expected + '` | ' + status + ' | ' + formatValue(assertion.actual) + ' | ' + (assertion.comment || '') + ' |')
    }
    lines.push('')
  }
  lines.push('## 结束时状态')
  lines.push('')
  lines.push('| 地址 | 值 |')
  lines.push('| --- | --- |')
  for (const [address, value] of Object.entries(result.summary.bools || {})) lines.push('| `' + address + '` | ' + formatValue(value) + ' |')
  for (const [address, value] of Object.entries(result.summary.words || {})) lines.push('| `' + address + '` | ' + value + ' |')
  for (const [address, timer] of Object.entries(result.summary.timers || {})) lines.push('| `' + address + '` | ' + timer.elapsedMs + ' / ' + timer.presetMs + ' ms' + (timer.q ? ' · ON' : '') + ' |')
  for (const [address, counter] of Object.entries(result.summary.counters || {})) lines.push('| `' + address + '` | ' + counter.value + ' / ' + counter.preset + (counter.q ? ' · ON' : '') + ' |')
  lines.push('')
  if (result.warnings && result.warnings.length) {
    lines.push('## 提示')
    lines.push('')
    for (const warning of result.warnings) lines.push('- ' + warning)
    lines.push('')
  }
  lines.push('## 边界')
  lines.push('')
  lines.push('- 离线扫描级仿真，不连接真实 PLC，不覆盖扫描抖动、中断、硬件诊断与安全回路。')
  lines.push('- 仿真通过不代表现场安全验收；急停/安全门必须由独立安全硬件或安全 PLC 实现。')
  lines.push('')
  return lines.join('\n')
}

function lintResult(analysis) {
  return {
    ok: analysis.ok,
    output: 'PLC 校验' + (analysis.ok ? '通过' : '未通过') + '：' + analysis.project.name + '\n' + formatStats(analysis.stats) + '\n\n' + formatIssues(analysis.errors, analysis.warnings),
    errors: analysis.errors,
    warnings: analysis.warnings,
  }
}

function buildProjectFromArgs(args, config) {
  const source = {
    schema: SCHEMA,
    name: args.name,
    description: args.description,
    controller: args.controller || {
      vendor: config.controllerVendor,
      model: config.controllerModel,
    },
    scanMs: args.scanMs !== undefined ? args.scanMs : config.defaultScanMs,
    io: args.io,
    tags: args.tags,
    rungs: args.rungs,
    scenarios: args.scenarios,
    watch: args.watch,
    assumptions: args.assumptions,
    openQuestions: args.openQuestions,
    notes: args.notes,
    language: 'ladder',
  }
  return source
}

async function runClarify(args, runCtx) {
  const started = Date.now()
  try {
    const request = typeof args.request === 'string' ? args.request : typeof args.description === 'string' ? args.description : ''
    const result = buildClarification(request, args.known)
    walkPhase(runCtx, '整理澄清清单')
    return {
      ok: true,
      output: formatClarification(result),
      durationMs: Date.now() - started,
    }
  } catch (error) {
    return { ok: false, output: '', error: errorMessage(error), durationMs: Date.now() - started }
  }
}

async function runGenerate(args, runCtx, config) {
  const started = Date.now()
  try {
    requireWritable(runCtx)
    const workspace = workspaceOf(runCtx)
    const name = String(args.name || '').trim()
    if (!name) throw new Error('plc_generate 需要项目名称 name')
    const target = resolveProjectPath(args.path, workspace, name)
    if (fs.existsSync(target) && args.overwrite !== true) {
      throw new Error('PLC 项目已存在：' + relativeLabel(target, workspace) + '。需要覆盖时传 overwrite: true（建议先读取旧文件并保留修订说明）')
    }
    walkPhase(runCtx, '校验 PLC 项目')
    const source = buildProjectFromArgs(args, config)
    const analysis = engine.analyzeProject(source)
    if (!analysis.ok) {
      return {
        ok: false,
        output: 'PLC 项目校验未通过，未写入文件。\n' + formatStats(analysis.stats) + '\n\n' + formatIssues(analysis.errors, analysis.warnings),
        error: 'PLC 项目有 ' + analysis.errors.length + ' 个错误，请修正后重试',
        durationMs: Date.now() - started,
      }
    }
    walkPhase(runCtx, '写入 PLC 项目与程序文件')
    const projectText = JSON.stringify(analysis.project, null, 2) + '\n'
    writeAtomic(target, projectText)
    const artifacts = args.export === false ? [] : exporter.exportArtifacts(analysis.compiled, {
      projectPath: target,
      generatedAt: new Date().toISOString(),
    }).filter((artifact) => artifact.format !== 'plc')
    const written = []
    for (const artifact of artifacts) {
      writeAtomic(artifact.path, artifact.content)
      written.push(artifact)
    }
    const files = [target].concat(written.map((artifact) => artifact.path))
    const relativeFiles = files.map((file) => relativeLabel(file, workspace))
    const deliverables = files.map((file) => deliverableFor(file, file === target ? 'PLC 项目（可在右侧打开仿真工作台）' : 'PLC 程序文件'))
    const lines = [
      '已生成 PLC 项目：' + relativeLabel(target, workspace),
      '· 控制器：' + analysis.project.controller.vendor + ' · ' + analysis.project.controller.model,
      '· 规模：' + formatStats(analysis.stats),
      '· 文件：' + relativeFiles.join('、'),
      '· 校验：通过' + (analysis.warnings.length ? '（' + analysis.warnings.length + ' 条提示）' : ''),
    ]
    if (analysis.warnings.length) lines.push('', formatIssues([], analysis.warnings))
    lines.push('')
    lines.push('下一步：调用 plc_simulate 运行项目里的场景并核对断言；通过后用 present 展示这些文件。用户点击 .plc 文件即可在右侧 PLC 工作台查看梯形图并交互仿真。')
    lines.push('注意：.plc 是 Fabbox 项目格式，.st/.il 是程序文本参考，不是 GX Works / TIA Portal 原生工程，也没有做导入验证。')
    return {
      ok: true,
      output: lines.join('\n'),
      durationMs: Date.now() - started,
      deliverables,
      resultMeta: { kind: 'write_file', path: relativeLabel(target, workspace), added: projectText.split('\n').length, removed: 0 },
    }
  } catch (error) {
    return { ok: false, output: '', error: errorMessage(error), durationMs: Date.now() - started }
  }
}

async function runValidate(args, runCtx) {
  const started = Date.now()
  try {
    const workspace = workspaceOf(runCtx)
    const { raw } = readProjectFile(args.path, workspace)
    walkPhase(runCtx, '校验 PLC 项目')
    const analysis = engine.analyzeProject(raw)
    const lint = lintResult(analysis)
    return {
      ok: analysis.ok,
      output: lint.output,
      ...(analysis.ok ? {} : { error: 'PLC 项目有 ' + analysis.errors.length + ' 个错误' }),
      durationMs: Date.now() - started,
    }
  } catch (error) {
    return { ok: false, output: '', error: errorMessage(error), durationMs: Date.now() - started }
  }
}

async function runSimulate(args, runCtx) {
  const started = Date.now()
  try {
    const workspace = workspaceOf(runCtx)
    const { raw } = readProjectFile(args.path, workspace)
    const analysis = engine.analyzeProject(raw)
    if (!analysis.ok) {
      return {
        ok: false,
        output: '项目校验未通过，无法仿真。\n' + formatIssues(analysis.errors, analysis.warnings),
        error: 'PLC 项目有 ' + analysis.errors.length + ' 个错误',
        durationMs: Date.now() - started,
      }
    }
    let scenario = null
    if (args.scenarioId !== undefined) {
      scenario = analysis.project.scenarios.find((item) => item.id === args.scenarioId || item.name === args.scenarioId)
      if (!scenario) {
        const available = analysis.project.scenarios.map((item) => item.id + '（' + item.name + '）').join('、') || '无'
        throw new Error('找不到场景：' + args.scenarioId + '。可用场景：' + available)
      }
    }
    if (!scenario && !args.events && analysis.project.scenarios.length > 0) scenario = analysis.project.scenarios[0]
    walkPhase(runCtx, '运行离线扫描仿真')
    const result = engine.runSimulation(analysis.project, {
      scenario,
      durationMs: args.durationMs,
      sampleMs: args.sampleMs,
      events: Array.isArray(args.events) ? args.events : undefined,
      expect: Array.isArray(args.expect) ? args.expect : undefined,
    })
    let reportFile = null
    if (args.writeReport !== false) {
      const base = path.basename(resolveInWorkspace(args.path, workspace), path.extname(args.path || ''))
      const dir = path.dirname(resolveInWorkspace(args.path, workspace))
      reportFile = path.join(dir, base + '.simulation.md')
      const report = simulationMarkdown(result, analysis.project, relativeLabel(resolveInWorkspace(args.path, workspace), workspace))
      if (Buffer.byteLength(report, 'utf8') > MAX_SIM_REPORT_BYTES) throw new Error('仿真报告超过 1 MB，已拒绝写入')
      writeAtomic(reportFile, report)
    }
    const lines = [formatSimulation(result)]
    if (reportFile) lines.push('', '仿真报告：' + relativeLabel(reportFile, workspace))
    if (!result.ok) lines.push('', '结论：断言未通过。先修正梯形图逻辑或场景期望，再重新仿真；不要声称程序已验证。')
    return {
      ok: result.ok,
      output: lines.join('\n'),
      ...(result.ok ? {} : { error: '仿真断言未通过：' + result.failed + ' 个' }),
      durationMs: Date.now() - started,
      ...(reportFile ? { deliverable: deliverableFor(reportFile, 'PLC 仿真报告') } : {}),
    }
  } catch (error) {
    return { ok: false, output: '', error: errorMessage(error), durationMs: Date.now() - started }
  }
}

async function runExport(args, runCtx) {
  const started = Date.now()
  try {
    requireWritable(runCtx)
    const workspace = workspaceOf(runCtx)
    const { target, raw } = readProjectFile(args.path, workspace)
    const analysis = engine.analyzeProject(raw)
    if (!analysis.ok) {
      return {
        ok: false,
        output: '项目校验未通过，未导出。\n' + formatIssues(analysis.errors, analysis.warnings),
        error: 'PLC 项目有 ' + analysis.errors.length + ' 个错误',
        durationMs: Date.now() - started,
      }
    }
    const requestedFormats = Array.isArray(args.formats) ? args.formats.map((item) => String(item).toLowerCase()) : []
    const wanted = requestedFormats.length ? new Set(requestedFormats) : new Set(['st', 'il', 'csv', 'md'])
    const artifacts = exporter.exportArtifacts(analysis.compiled, {
      projectPath: target,
      generatedAt: new Date().toISOString(),
    }).filter((artifact) => artifact.format !== 'plc' && wanted.has(artifact.format))
    if (artifacts.length === 0) throw new Error('没有匹配的导出格式；可用 st / il / csv / md')
    walkPhase(runCtx, '导出 PLC 程序文本')
    const lines = ['已导出 PLC 程序文件：']
    for (const artifact of artifacts) {
      writeAtomic(artifact.path, artifact.content)
      lines.push('· ' + relativeLabel(artifact.path, workspace) + ' · ' + formatBytes(Buffer.byteLength(artifact.content, 'utf8')))
    }
    lines.push('', '校验状态：通过' + (analysis.warnings.length ? '（' + analysis.warnings.length + ' 条提示）' : ''))
    return {
      ok: true,
      output: lines.join('\n') + '\n\n' + (analysis.warnings.length ? formatIssues([], analysis.warnings) : ''),
      durationMs: Date.now() - started,
      deliverables: artifacts.map((artifact) => deliverableFor(artifact.path, 'PLC 程序文件')),
    }
  } catch (error) {
    return { ok: false, output: '', error: errorMessage(error), durationMs: Date.now() - started }
  }
}

function walkPhase(runCtx, detail) {
  try {
    if (runCtx && typeof runCtx.onPhase === 'function') runCtx.onPhase('running', detail)
  } catch {
    // 阶段提示失败不影响工具执行。
  }
}

function toolDefinitions(config) {
  const conditionHelp = 'conditions 是条件树：{type:"contact",device:"X0",mode:"NO"|"NC"}、{type:"compare",left:"D0",op:">=",right:10}、{type:"and"|"or",items:[...]}、{type:"always"}；也可以用字符串 "X0" 简写常开触点。输出 outputs：[{type:"coil"|"set"|"reset",device:"Y0"}]、[{type:"ton"|"tof",device:"T0",presetMs:3000}]、[{type:"ctu",device:"C0",preset:5,reset:{...}}]、[{type:"move"|"add"|"sub",device:"D0",value:1}]。'
  return {
    [TOOL_CLARIFY]: {
      description: 'PLC 编程第一步：把自然语言需求整理成澄清清单，并返回 2–4 个可直接传给 ask_user_question 的问题。用户没有说明控制器、IO、动作顺序或安全/联锁时，不要跳过澄清直接编程序；调用本工具后按返回的 questions 提问。',
      parameters: {
        type: 'object',
        properties: {
          request: { type: 'string', description: '用户的原始 PLC 需求描述。' },
          known: {
            type: 'object',
            description: '已经确认的信息，可选字段：controller、io、sequence、safety、timing、acceptance、deliverable。',
            additionalProperties: true,
          },
        },
        required: ['request'],
      },
    },
    [TOOL_GENERATE]: {
      description: '创建或覆盖 PLC 项目并生成程序文件。调用前先用 plc_clarify，并在信息不足时用 ask_user_question 获得确认；然后把完整 io/tags/rungs/scenarios 传入。写入 .plc（Fabbox 项目，右侧工作台的数据源）、.st、.il、.io.csv 与说明 .md。生成前会做校验，有错误不落盘。' + conditionHelp,
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: '工作区相对路径，例如 plc/conveyor/conveyor.plc；省略时按名称生成 plc/<name>/<name>.plc。' },
          name: { type: 'string', description: '项目名称，例如“输送线分拣控制”。' },
          description: { type: 'string', description: '项目用途与工艺说明。' },
          controller: {
            type: 'object',
            properties: {
              vendor: { type: 'string', description: 'mitsubishi / siemens / generic 等。' },
              model: { type: 'string', description: '例如 FX5U-32MT/ES、S7-1214C。' },
              family: { type: 'string', description: '系列或备注，可选。' },
            },
            additionalProperties: true,
          },
          scanMs: { type: 'number', description: '扫描周期，默认 ' + config.defaultScanMs + ' ms，范围 1–1000。' },
          io: {
            type: 'array',
            description: '输入/输出清单。地址前缀 X=input、Y=output、D 可为字输入。',
            items: {
              type: 'object',
              properties: {
                address: { type: 'string', description: 'X0 / Y0 / D100。' },
                name: { type: 'string' },
                direction: { type: 'string', enum: ['input', 'output'] },
                comment: { type: 'string' },
                activeLow: { type: 'boolean', description: '仅用于说明常闭/反逻辑；仿真值仍按 1=true 处理。' },
                initial: { type: 'boolean', description: '仿真初始值，可选。' },
              },
              required: ['address'],
              additionalProperties: true,
            },
          },
          tags: {
            type: 'array',
            description: '内部软元件：M 位、T 定时器（presetMs）、C 计数器（preset）、D 字。可省略由输出块推断。',
            items: {
              type: 'object',
              properties: {
                address: { type: 'string' },
                name: { type: 'string' },
                type: { type: 'string', enum: ['bool', 'word', 'timer', 'counter'] },
                comment: { type: 'string' },
                initial: { type: 'number' },
                presetMs: { type: 'number' },
                preset: { type: 'number' },
              },
              required: ['address'],
              additionalProperties: true,
            },
          },
          rungs: {
            type: 'array',
            description: '梯形图 rung；每条 rung 至少一个输出。',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: '例如 R001。' },
                comment: { type: 'string' },
                conditions: { description: conditionHelp },
                outputs: { type: 'array', description: '输出块数组。', items: { type: 'object', additionalProperties: true } },
              },
              required: ['outputs'],
              additionalProperties: true,
            },
          },
          scenarios: {
            type: 'array',
            description: '离线仿真场景。events 在 atMs 写入输入；expect 是断言。',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                description: { type: 'string' },
                durationMs: { type: 'number' },
                events: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      atMs: { type: 'number' },
                      device: { type: 'string' },
                      value: { description: '布尔或数值。' },
                    },
                    required: ['atMs', 'device', 'value'],
                    additionalProperties: true,
                  },
                },
                expect: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      atMs: { type: 'number' },
                      device: { type: 'string' },
                      op: { type: 'string', enum: ['==', '<>', '!=', '>', '>=', '<', '<='] },
                      value: { description: '布尔或数值。' },
                      comment: { type: 'string' },
                    },
                    required: ['atMs', 'device', 'value'],
                    additionalProperties: true,
                  },
                },
              },
              required: ['id', 'durationMs'],
              additionalProperties: true,
            },
          },
          watch: { type: 'array', items: { type: 'string' }, description: '工作台时序图默认监视的位软元件。' },
          assumptions: { type: 'array', items: { type: 'string' } },
          openQuestions: { type: 'array', items: { type: 'string' } },
          notes: { type: 'array', items: { type: 'string' } },
          overwrite: { type: 'boolean', description: '覆盖已存在的 .plc；默认 false。' },
          export: { type: 'boolean', description: '是否同时生成 .st/.il/.io.csv/.md，默认 true。' },
        },
        required: ['name', 'io', 'rungs'],
      },
    },
    [TOOL_VALIDATE]: {
      description: '校验工作区里的 .plc 项目：地址、软元件类型、输出驱动、定时器/计数器预设、场景与断言引用。返回错误和警告，不修改文件。',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: '工作区相对路径，例如 plc/conveyor/conveyor.plc。' },
        },
        required: ['path'],
      },
    },
    [TOOL_SIMULATE]: {
      description: '对 .plc 项目运行离线扫描仿真。固定 scanMs 推进 TON/TOF/CTU 与输出；events 在对应 atMs 写入，expect 在扫描结束后结算。返回断言结果、最终状态并写入 .simulation.md。仿真通过不等于现场安全验收。',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          scenarioId: { type: 'string', description: '项目里的场景 id 或名称；省略时使用第一个场景。' },
          durationMs: { type: 'number', description: '覆盖仿真时长，默认取场景 durationMs，最大 ' + engine.MAX_SIM_MS + ' ms。' },
          sampleMs: { type: 'number', description: '采样间隔，默认 50 ms。' },
          events: {
            type: 'array',
            description: '可选：覆盖场景事件，格式同 scenarios.events。',
            items: { type: 'object', additionalProperties: true },
          },
          expect: {
            type: 'array',
            description: '可选：覆盖场景断言，格式同 scenarios.expect。',
            items: { type: 'object', additionalProperties: true },
          },
          writeReport: { type: 'boolean', description: '是否写 .simulation.md，默认 true。' },
        },
        required: ['path'],
      },
    },
    [TOOL_EXPORT]: {
      description: '把已存在的 .plc 项目重新导出为程序文本：st（IEC 61131-3 风格）、il（三菱 FX 风格参考）、csv（IO/软元件表）、md（项目说明）。导出前重新校验；只写对应文件。',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          formats: { type: 'array', items: { type: 'string', enum: ['st', 'il', 'csv', 'md'] }, description: '默认全部。' },
        },
        required: ['path'],
      },
    },
  }
}

function apply(ctx, rawConfig) {
  const logger = loggerOf(ctx)
  const config = {
    defaultScanMs: Number(rawConfig && rawConfig.defaultScanMs) > 0 ? Number(rawConfig.defaultScanMs) : 20,
    controllerVendor: typeof rawConfig?.controllerVendor === 'string' && rawConfig.controllerVendor.trim() ? rawConfig.controllerVendor.trim() : 'mitsubishi',
    controllerModel: typeof rawConfig?.controllerModel === 'string' && rawConfig.controllerModel.trim() ? rawConfig.controllerModel.trim() : 'FX5U-32MT/ES',
  }
  if (!ctx || !ctx.tools || typeof ctx.tools.register !== 'function') {
    logger.warn('fabbox-plc 已激活，但宿主没有提供 tools 服务')
    return () => undefined
  }
  const disposers = []
  const definitions = toolDefinitions(config)
  const handlers = {
    [TOOL_CLARIFY]: runClarify,
    [TOOL_GENERATE]: (args, runCtx) => runGenerate(args, runCtx, config),
    [TOOL_VALIDATE]: runValidate,
    [TOOL_SIMULATE]: runSimulate,
    [TOOL_EXPORT]: runExport,
  }
  for (const [name, definition] of Object.entries(definitions)) {
    try {
      const dispose = ctx.tools.register({ definition: { name, ...definition }, run: handlers[name] })
      if (typeof dispose === 'function') disposers.push(dispose)
    } catch (error) {
      logger.warn('PLC 工具注册失败：' + name, { error: errorMessage(error) })
    }
  }
  logger.info('fabbox-plc 已激活', { tools: Object.keys(definitions).length, scanMs: config.defaultScanMs })
  return () => {
    for (const dispose of disposers) {
      try { dispose() } catch { /** 插件卸载时单个工具释放失败不应影响其他工具 */ }
    }
  }
}

module.exports = {
  apply,
  PLUGIN_ID,
  TOOLS: {
    CLARIFY: TOOL_CLARIFY,
    GENERATE: TOOL_GENERATE,
    VALIDATE: TOOL_VALIDATE,
    SIMULATE: TOOL_SIMULATE,
    EXPORT: TOOL_EXPORT,
  },
  resolveInWorkspace,
  resolveProjectPath,
  defaultProjectPath,
  buildProjectFromArgs,
  readProjectFile,
  toolDefinitions,
}
module.exports.default = { apply }
