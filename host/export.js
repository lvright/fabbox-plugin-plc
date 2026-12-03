'use strict'

/**
 * 从归一化 PLC 项目生成可交付文本：IEC 61131-3 风格 ST、三菱 FX 风格指令表、
 * IO CSV 与项目说明 Markdown。所有输出都来自同一份 analyzeProject 结果。
 *
 * 诚实边界：ST 面向通用 IEC 语义，IL 面向阅读与迁移参考；两者都没有在
 * GX Works2/3、TIA Portal 或真实 PLC 上做导入/编译验证，不能宣称可直接下载。
 */

const path = require('node:path')
const {
  analyzeProject,
  describeCondition,
  describeOutput,
  SCHEMA,
} = require('./engine')

const DEVICE_ORDER = { X: 0, Y: 1, M: 2, T: 3, C: 4, D: 5 }

function sortDevices(devices) {
  return Array.from(devices.values()).sort((a, b) => {
    const order = (DEVICE_ORDER[a.prefix] ?? 9) - (DEVICE_ORDER[b.prefix] ?? 9)
    if (order !== 0) return order
    const aNumber = Number(a.address.slice(1))
    const bNumber = Number(b.address.slice(1))
    return aNumber - bNumber
  })
}

function sanitizeComment(value) {
  return String(value || '').replace(/\*\//g, '* /').replace(/\r?\n/g, ' ').trim()
}

function programName(project) {
  const raw = String(project.name || '').replace(/[^\x20-\x7e]+/g, ' ').trim()
  const slug = raw.replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '')
  if (!slug) return 'PLC_Main'
  return /^[A-Za-z_]/.test(slug) ? slug.slice(0, 48) : 'PLC_' + slug.slice(0, 44)
}

function ioAddress(address) {
  const parsed = /^([XY])(\d+)$/.exec(address)
  if (!parsed) return null
  const number = Number(parsed[2])
  const byte = Math.floor(number / 8)
  const bit = number % 8
  return (parsed[1] === 'X' ? '%IX' : '%QX') + byte + '.' + bit
}

function stContact(node) {
  const timerCounter = node.device.startsWith('T') || node.device.startsWith('C')
  const value = timerCounter ? node.device + '.Q' : node.device
  return node.mode === 'NC' ? 'NOT ' + value : value
}

function stNumberAddress(address) {
  if (address.startsWith('T')) return address + '.ET'
  if (address.startsWith('C')) return address + '.CV'
  return address
}

function stCondition(node) {
  switch (node.type) {
    case 'contact': return stContact(node)
    case 'compare': return stNumberAddress(node.left) + ' ' + node.op + ' ' + (node.rightKind === 'device' ? stNumberAddress(node.right) : String(node.right))
    case 'and': return node.items.map((item) => {
      const value = stCondition(item)
      return item.type === 'or' ? '(' + value + ')' : value
    }).join(' AND ')
    case 'or': return node.items.map((item) => {
      const value = stCondition(item)
      return item.type === 'and' ? '(' + value + ')' : value
    }).join(' OR ')
    case 'always': return 'TRUE'
    case 'never': return 'FALSE'
    default: return 'FALSE'
  }
}

function stScalar(value) {
  return value.kind === 'device' ? value.value : String(value.value)
}

/**
 * 生成结构化文本。定时器/计数器使用标准 TON / TOF / CTU 实例，
 * 线圈与 SET/RESET 保持梯形图的扫描语义。
 */
function projectToSt(compiled) {
  const project = compiled.project
  const lines = []
  lines.push('(* Fabbox PLC · ' + sanitizeComment(project.name) + ' *)')
  lines.push('(* 通用 IEC 61131-3 风格导出；未在商业 PLC IDE 中做导入验证。 *)')
  lines.push('(* 控制器：' + sanitizeComment(project.controller.model) + ' · 扫描周期 ' + project.scanMs + ' ms *)')
  lines.push('')
  lines.push('PROGRAM ' + programName(project))
  lines.push('VAR')
  for (const entry of sortDevices(compiled.devices)) {
    const comment = sanitizeComment(entry.comment || entry.name)
    const note = comment ? ' (* ' + comment + ' *)' : ''
    if (entry.prefix === 'X' || entry.prefix === 'Y') {
      const address = ioAddress(entry.address)
      lines.push('  ' + entry.address + (address ? ' AT ' + address : '') + ' : BOOL;' + note)
    } else if (entry.prefix === 'M') {
      lines.push('  ' + entry.address + ' : BOOL;' + note)
    } else if (entry.prefix === 'T') {
      const mode = compiled.timerModes.get(entry.address) || 'TON'
      lines.push('  ' + entry.address + ' : ' + mode + ';' + note)
    } else if (entry.prefix === 'C') {
      lines.push('  ' + entry.address + ' : CTU;' + note)
    } else if (entry.prefix === 'D') {
      lines.push('  ' + entry.address + ' : INT := ' + Math.round(entry.initial || 0) + ';' + note)
    }
  }
  lines.push('END_VAR')
  lines.push('')
  for (const rung of project.rungs) {
    if (rung.comment) lines.push('(* ' + rung.id + ' · ' + sanitizeComment(rung.comment) + ' *)')
    else lines.push('(* ' + rung.id + ' *)')
    const condition = stCondition(rung.condition)
    for (const output of rung.outputs) {
      if (output.type === 'coil') {
        lines.push('  ' + output.device + ' := ' + condition + ';')
      } else if (output.type === 'set') {
        lines.push('  IF ' + condition + ' THEN')
        lines.push('    ' + output.device + ' := TRUE;')
        lines.push('  END_IF;')
      } else if (output.type === 'reset') {
        lines.push('  IF ' + condition + ' THEN')
        lines.push('    ' + output.device + ' := FALSE;')
        lines.push('  END_IF;')
      } else if (output.type === 'ton' || output.type === 'tof') {
        lines.push('  ' + output.device + '(IN := ' + condition + ', PT := T#' + output.presetMs + 'ms);')
      } else if (output.type === 'ctu') {
        const reset = output.reset ? stCondition(output.reset) : 'FALSE'
        lines.push('  ' + output.device + '(CU := ' + condition + ', R := ' + reset + ', PV := ' + output.preset + ');')
      } else if (output.type === 'move') {
        lines.push('  IF ' + condition + ' THEN')
        lines.push('    ' + output.device + ' := ' + stScalar(output.value) + ';')
        lines.push('  END_IF;')
      } else if (output.type === 'add') {
        lines.push('  IF ' + condition + ' THEN')
        lines.push('    ' + output.device + ' := ' + output.device + ' + ' + stScalar(output.value) + ';')
        lines.push('  END_IF;')
      } else if (output.type === 'sub') {
        lines.push('  IF ' + condition + ' THEN')
        lines.push('    ' + output.device + ' := ' + output.device + ' - ' + stScalar(output.value) + ';')
        lines.push('  END_IF;')
      }
    }
    lines.push('')
  }
  lines.push('END_PROGRAM')
  lines.push('')
  return lines.join('\n')
}

function ilConditionLines(node) {
  const lines = []
  const emit = (item) => {
    switch (item.type) {
      case 'contact':
        lines.push((item.mode === 'NC' ? 'LDI ' : 'LD ') + item.device)
        return
      case 'compare': {
        const opMap = { '==': '=', '!=': '<>', '<>': '<>', '>': '>', '>=': '>=', '<': '<', '<=': '<=' }
        const right = item.rightKind === 'device' ? item.right : 'K' + item.right
        lines.push('LD' + (opMap[item.op] || '=') + ' ' + item.left + ' ' + right)
        return
      }
      case 'always':
        lines.push('LD M8000')
        return
      case 'never':
        lines.push('LDI M8000')
        return
      case 'and':
        item.items.forEach((child, index) => {
          emit(child)
          if (index > 0) lines.push('ANB')
        })
        return
      case 'or':
        item.items.forEach((child, index) => {
          emit(child)
          if (index > 0) lines.push('ORB')
        })
        return
      default:
        lines.push('LD M8000')
    }
  }
  emit(node)
  return lines
}

function ilScalar(value) {
  return value.kind === 'device' ? value.value : 'K' + value.value
}

function timerK(presetMs) {
  return Math.max(0, Math.round(presetMs / 100))
}

/**
 * 生成三菱 FX 风格指令表。语义按本引擎的扫描顺序展开；
 * ANB/ORB 的栈深与比较指令写法以参考实现为准，导入前必须在目标 IDE 复核。
 */
function projectToIl(compiled) {
  const project = compiled.project
  const lines = []
  lines.push('(* Fabbox PLC · ' + sanitizeComment(project.name) + ' *)')
  lines.push('(* 三菱 FX 风格指令表参考；未在 GX Works2/3 中做导入验证。 *)')
  lines.push('(* 定时器 K 单位为 100 ms；比较指令与 ANB/ORB 需按目标机型复核。 *)')
  lines.push('')
  for (const rung of project.rungs) {
    lines.push('(* ' + rung.id + (rung.comment ? ' · ' + sanitizeComment(rung.comment) : '') + ' *)')
    for (const line of ilConditionLines(rung.condition)) lines.push(line)
    for (const output of rung.outputs) {
      if (output.type === 'coil') {
        lines.push('OUT ' + output.device)
      } else if (output.type === 'set') {
        lines.push('SET ' + output.device)
      } else if (output.type === 'reset') {
        lines.push('RST ' + output.device)
      } else if (output.type === 'ton') {
        lines.push('OUT ' + output.device + ' K' + timerK(output.presetMs))
        lines.push('(* ' + output.device + ' 预设 ' + output.presetMs + ' ms，按 100 ms 基准折算 *)')
      } else if (output.type === 'tof') {
        lines.push('OUT ' + output.device + ' K' + timerK(output.presetMs))
        lines.push('(* 注意：OUT 定时器是通电延时，TOF 的断电延时语义需在目标 PLC 中另行实现 *)')
      } else if (output.type === 'ctu') {
        lines.push('OUT ' + output.device + ' K' + output.preset)
        if (output.reset) {
          for (const line of ilConditionLines(output.reset)) lines.push(line)
          lines.push('RST ' + output.device)
        }
      } else if (output.type === 'move') {
        lines.push('MOV ' + ilScalar(output.value) + ' ' + output.device)
      } else if (output.type === 'add') {
        lines.push('ADD ' + output.device + ' ' + ilScalar(output.value) + ' ' + output.device)
      } else if (output.type === 'sub') {
        lines.push('SUB ' + output.device + ' ' + ilScalar(output.value) + ' ' + output.device)
      }
    }
    lines.push('')
  }
  return lines.join('\n')
}

function csvCell(value) {
  const text = String(value === undefined || value === null ? '' : value)
  if (/[",\r\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"'
  return text
}

function projectToCsv(compiled) {
  const project = compiled.project
  const rows = [['地址', '名称', '类型', '方向', '预设/初值', '说明']]
  for (const entry of sortDevices(compiled.devices)) {
    let preset = ''
    if (entry.kind === 'timer') preset = (entry.presetMs ?? 0) + ' ms'
    else if (entry.kind === 'counter') preset = String(entry.preset ?? 1)
    else if (entry.kind === 'word') preset = String(entry.initial ?? 0)
    else if (entry.kind === 'bool') preset = entry.initial ? 'TRUE' : 'FALSE'
    const type = entry.kind === 'timer' ? 'TON/' + (compiled.timerModes.get(entry.address) || 'TON') : entry.kind === 'counter' ? 'CTU' : entry.kind === 'word' ? 'INT' : 'BOOL'
    rows.push([entry.address, entry.name, type, entry.direction, preset, entry.comment])
  }
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

function markdownCell(value) {
  return String(value === undefined || value === null ? '' : value).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
}

function projectToMarkdown(compiled, options = {}) {
  const project = compiled.project
  const lines = []
  const generatedAt = options.generatedAt || new Date().toISOString()
  lines.push('# ' + project.name)
  lines.push('')
  if (project.description) {
    lines.push(project.description)
    lines.push('')
  }
  lines.push('| 项目 | 内容 |')
  lines.push('| --- | --- |')
  lines.push('| 格式 | `' + SCHEMA + '`（Fabbox PLC 项目） |')
  lines.push('| 控制器 | ' + markdownCell(project.controller.vendor) + ' · ' + markdownCell(project.controller.model) + ' |')
  lines.push('| 扫描周期 | ' + project.scanMs + ' ms |')
  lines.push('| 规模 | ' + compiled.stats.io + ' 个 IO · ' + compiled.stats.tags + ' 个内部软元件 · ' + compiled.stats.rungs + ' 条 rung · ' + compiled.stats.timers + ' 个定时器 · ' + compiled.stats.counters + ' 个计数器 |')
  lines.push('| 生成时间 | ' + generatedAt + ' |')
  lines.push('')
  if (project.assumptions.length) {
    lines.push('## 假设')
    lines.push('')
    for (const item of project.assumptions) lines.push('- ' + item)
    lines.push('')
  }
  if (project.openQuestions.length) {
    lines.push('## 待确认')
    lines.push('')
    for (const item of project.openQuestions) lines.push('- ' + item)
    lines.push('')
  }
  lines.push('## IO 清单')
  lines.push('')
  lines.push('| 地址 | 名称 | 方向 | 类型 | 说明 |')
  lines.push('| --- | --- | --- | --- | --- |')
  for (const entry of sortDevices(compiled.devices)) {
    if (entry.declared !== 'io') continue
    lines.push('| `' + entry.address + '` | ' + markdownCell(entry.name) + ' | ' + entry.direction + ' | ' + (entry.kind === 'word' ? 'INT' : 'BOOL') + ' | ' + markdownCell(entry.comment) + ' |')
  }
  lines.push('')
  lines.push('## 内部软元件')
  lines.push('')
  lines.push('| 地址 | 名称 | 类型 | 预设/初值 | 说明 |')
  lines.push('| --- | --- | --- | --- | --- |')
  for (const entry of sortDevices(compiled.devices)) {
    if (entry.declared === 'io') continue
    const type = entry.kind === 'timer' ? (compiled.timerModes.get(entry.address) || 'TON') : entry.kind === 'counter' ? 'CTU' : entry.kind === 'word' ? 'INT' : 'BOOL'
    const preset = entry.kind === 'timer' ? (entry.presetMs ?? 0) + ' ms' : entry.kind === 'counter' ? String(entry.preset ?? 1) : entry.kind === 'word' ? String(entry.initial ?? 0) : entry.initial ? 'TRUE' : 'FALSE'
    lines.push('| `' + entry.address + '` | ' + markdownCell(entry.name) + ' | ' + type + ' | ' + preset + ' | ' + markdownCell(entry.comment) + ' |')
  }
  lines.push('')
  lines.push('## 梯形图逻辑')
  lines.push('')
  if (project.rungs.length === 0) {
    lines.push('_还没有梯形图 rung。_')
  } else {
    lines.push('| Rung | 说明 | 条件 | 输出 |')
    lines.push('| --- | --- | --- | --- |')
    for (const rung of project.rungs) {
      lines.push('| `' + rung.id + '` | ' + markdownCell(rung.comment) + ' | `' + markdownCell(describeCondition(rung.condition)) + '` | ' + markdownCell(rung.outputs.map(describeOutput).join('；')) + ' |')
    }
  }
  lines.push('')
  if (project.scenarios.length) {
    lines.push('## 仿真场景')
    lines.push('')
    for (const scenario of project.scenarios) {
      lines.push('### ' + scenario.name)
      lines.push('')
      if (scenario.description) {
        lines.push(scenario.description)
        lines.push('')
      }
      lines.push('- 时长：' + scenario.durationMs + ' ms，事件 ' + scenario.events.length + ' 个，断言 ' + scenario.expect.length + ' 个')
      if (scenario.expect.length) {
        lines.push('')
        lines.push('| 时刻 | 断言 |')
        lines.push('| --- | --- |')
        for (const assertion of scenario.expect) {
          const expected = assertion.device + ' ' + assertion.op + ' ' + (typeof assertion.value === 'boolean' ? (assertion.value ? 'TRUE' : 'FALSE') : assertion.value)
          lines.push('| ' + assertion.atMs + ' ms | `' + markdownCell(expected) + '`' + (assertion.comment ? ' · ' + markdownCell(assertion.comment) : '') + ' |')
        }
      }
      lines.push('')
    }
  }
  lines.push('## 能力边界')
  lines.push('')
  lines.push('- 这是**离线扫描级仿真**与程序文本导出，不是 PLC 固件，也不是 GX Works / TIA Portal 的原生工程文件。')
  lines.push('- 不建模扫描周期抖动、中断、硬件诊断、运动控制、通信与安全回路；急停/安全门必须由独立安全硬件或安全 PLC 实现。')
  lines.push('- `.st` 与 `.il` 导出用于阅读、评审和迁移参考，未在目标 PLC IDE 中做导入/编译验证；下载真机前必须由 PLC 工程师复核。')
  lines.push('- 定时器按固定 `scanMs` 推进，计数器按条件上升沿递增；仿真通过不等于现场安全验收。')
  lines.push('')
  return lines.join('\n')
}

function exportArtifacts(compiled, options = {}) {
  const projectPath = options.projectPath || 'project.plc'
  const dir = path.dirname(projectPath)
  const base = path.basename(projectPath, path.extname(projectPath))
  const join = (suffix) => path.join(dir, base + suffix)
  return [
    { format: 'plc', path: projectPath, content: null },
    { format: 'st', path: join('.st'), content: projectToSt(compiled) },
    { format: 'il', path: join('.il'), content: projectToIl(compiled) },
    { format: 'csv', path: join('.io.csv'), content: projectToCsv(compiled) },
    { format: 'md', path: join('.md'), content: projectToMarkdown(compiled, options) },
  ]
}

function analyzeAndExport(raw, projectPath, options = {}) {
  const analysis = analyzeProject(raw)
  if (!analysis.ok) return { ok: false, errors: analysis.errors, warnings: analysis.warnings }
  return {
    ok: true,
    artifacts: exportArtifacts(analysis.compiled, { ...options, projectPath }),
    analysis,
  }
}

module.exports = {
  programName,
  ioAddress,
  projectToSt,
  projectToIl,
  projectToCsv,
  projectToMarkdown,
  exportArtifacts,
  analyzeAndExport,
  sortDevices,
}
