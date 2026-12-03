'use strict'

/**
 * PLC 需求澄清器。
 *
 * 目标不是替模型写程序，而是在生成前把「控制器、IO、动作顺序、安全/互锁、
 * 时序阈值、验收场景」这些会直接改变梯形图结构的条件显式列出来。返回的
 * questions 数组可以直接传给宿主 ask_user_question，避免模型自由发挥出
 * 一套用户没确认过的 I/O 或安全逻辑。
 */

const QUESTION_LIMIT = 4

const FIELD_DEFINITIONS = [
  {
    id: 'controller',
    label: '控制器平台与型号',
    critical: true,
    hint: '品牌、系列、型号决定软元件范围、定时器基准和导出格式。',
    question: {
      header: 'PLC 平台',
      question: '这台设备使用哪个 PLC 平台与型号？如果没有确定，请说明现有硬件或希望兼容的方向。',
      options: [
        { label: '三菱 FX5U / FX3U', description: '使用 X/Y/M/T/C/D 软元件与 FX 风格指令。' },
        { label: '西门子 S7-1200 / 1500', description: '后续按 IEC 变量与 TIA 习惯整理，但当前仿真仍按通用软元件。' },
        { label: '汇川 / 台达 / 信捷等国产 PLC', description: '请补充具体型号，便于核对软元件范围。' },
        { label: '尚未确定，先做通用方案', description: '生成通用梯形图与 ST 参考，不绑定厂商下载格式。' },
      ],
    },
  },
  {
    id: 'io',
    label: '输入/输出清单',
    critical: true,
    hint: '至少要有地址、名称、方向、信号类型与常开/常闭；没有 IO 就无法生成可靠的梯形图。',
    question: {
      header: 'IO 清单',
      question: '请给出输入/输出清单：地址（如 X0/Y0）、名称、信号类型（开关量/模拟量）、常开或常闭，以及对应的执行器（电机、气缸、阀、灯）。',
      options: [
        { label: '我粘贴完整 IO 表', description: '按“地址、名称、类型、说明”提供即可。' },
        { label: '先按我的描述整理一版', description: '我会把推断项列入 assumptions 与 openQuestions。' },
        { label: '只有部分点位，其余待定', description: '先实现已确认部分，未确认项不当作已定。' },
      ],
    },
  },
  {
    id: 'sequence',
    label: '动作顺序与互锁',
    critical: true,
    hint: '启动、停止、自动/手动、动作先后、自锁与互锁决定 rung 结构。',
    question: {
      header: '动作顺序',
      question: '请描述设备的启动、停止、动作顺序和互锁关系：按下启动后先做什么、什么条件下进入下一步、停止或故障时各输出如何复位？',
      options: [
        { label: '启动 → 运行 → 停止', description: '单段启停与自锁。' },
        { label: '自动循环，按传感器逐步推进', description: '需要步序、到位检测与循环条件。' },
        { label: '手动 + 自动两种模式', description: '需要模式选择、手动点动与自动互锁。' },
      ],
    },
  },
  {
    id: 'safety',
    label: '安全与联锁信号',
    critical: true,
    hint: '急停、安全门、光栅、过载与互锁必须单独确认，不能由模型默认成普通停止。',
    question: {
      header: '安全与联锁',
      question: '有哪些急停、安全门、光栅、过载或设备互锁信号？它们是常闭还是常开，动作后要求立即切断哪些输出？',
      options: [
        { label: '有急停与安全门（常闭）', description: '安全信号断开时切断全部执行器并保持报警。' },
        { label: '只有急停', description: '急停切断运行输出，其余按停止流程处理。' },
        { label: '安全回路由安全继电器/安全 PLC 独立实现', description: '程序只接收“安全正常”反馈，不替代安全回路。' },
        { label: '暂未确定', description: '生成时保留安全输入占位，并明确标注待确认。' },
      ],
    },
  },
  {
    id: 'timing',
    label: '时序、计数与节拍',
    critical: false,
    hint: '延时、计数阈值、超时与节拍会决定定时器和比较逻辑。',
    question: {
      header: '时序与计数',
      question: '关键延时、计数阈值、超时判定和生产节拍是多少？请给出单位（ms 或 s），以及是否可以调整。',
      options: [
        { label: '按固定值实现', description: '请在补充说明中写出每个时间/阈值。' },
        { label: '先给可调参数，默认值待定', description: '生成参数化项目，未知值列入待确认。' },
        { label: '暂时没有时序要求', description: '只实现启停、联锁与计数。' },
      ],
    },
  },
  {
    id: 'acceptance',
    label: '仿真验收工况',
    critical: false,
    hint: '没有验收场景就只能证明程序能跑，不能证明动作符合需求。',
    question: {
      header: '验收工况',
      question: '希望用哪些工况验收程序？例如启动保持、停止复位、急停切断、传感器计数、定时到达或满料报警。',
      options: [
        { label: '启停与自锁', description: '验证启动、松开保持、停止复位。' },
        { label: '定时/计数/报警', description: '验证延时到达、计数阈值与报警输出。' },
        { label: '急停与安全联锁', description: '验证安全信号断开时输出全部复位。' },
        { label: '完整生产节拍', description: '按一段连续动作序列做端到端仿真。' },
      ],
    },
  },
  {
    id: 'deliverable',
    label: '程序文件与语言',
    critical: false,
    hint: '本项目以梯形图为源，导出 ST 与 FX 风格指令表；不支持 FBD/SFC 原生工程。',
    question: {
      header: '程序文件',
      question: '需要哪些程序文件？当前插件可生成 .plc 项目、IEC 风格 .st、FX 风格 .il、IO .csv 与说明 .md。',
      options: [
        { label: '梯形图 + ST + IO 表', description: '推荐：兼顾仿真、评审与迁移。' },
        { label: '梯形图 + 指令表', description: '面向三菱 FX 风格阅读与迁移参考。' },
        { label: '先只做梯形图并仿真', description: '后续确认后再导出程序文本。' },
      ],
    },
  },
]

const FIELD_BY_ID = new Map(FIELD_DEFINITIONS.map((field) => [field.id, field]))

function includesAny(text, pattern) {
  return pattern.test(text)
}

function knownValue(known, id) {
  if (!known || typeof known !== 'object') return false
  const value = known[id]
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'string') return value.trim().length > 0
  return value !== undefined && value !== null && value !== false
}

/**
 * 检测需求文本里已经出现的字段。检测是启发式的，只用来决定“先问什么”，
 * 不能替代用户确认；模型仍需把未确认项写进 assumptions/openQuestions。
 */
function detectFields(request, known) {
  const text = String(request || '')
  const lower = text.toLowerCase()
  const detected = new Set()
  if (knownValue(known, 'controller')) detected.add('controller')
  else if (includesAny(lower, /三菱|fx\d|fx5|fx3|西门子|s7[-\s]?\d|1200|1500|汇川|台达|信捷|欧姆龙|基恩士|plc\s*(型号|品牌)|控制器/)) detected.add('controller')

  if (knownValue(known, 'io')) detected.add('io')
  else if (includesAny(text, /[XYMTCD]\d{1,4}/) || includesAny(text, /输入|输出|io\s*表|点位|按钮|传感器|接近开关|光电|气缸|电磁阀|电机|继电器|指示灯/)) detected.add('io')

  if (knownValue(known, 'sequence')) detected.add('sequence')
  else if (includesAny(text, /启动|停止|运行|自动|手动|动作|顺序|先.*再|然后|之后|循环|自锁|互锁|联锁|步序|工位/)) detected.add('sequence')

  if (knownValue(known, 'safety')) detected.add('safety')
  else if (includesAny(text, /急停|安全门|安全光栅|光栅|安全继电器|安全plc|过载|热继|互锁|联锁|防护|estop|e-stop|safety|guard/i)) detected.add('safety')

  if (knownValue(known, 'timing')) detected.add('timing')
  else if (includesAny(text, /\d+\s*(ms|毫秒|s\b|秒|分钟|min)|延时|定时|节拍|计数|阈值|超时|周期/)) detected.add('timing')

  if (knownValue(known, 'acceptance')) detected.add('acceptance')
  else if (includesAny(text, /仿真|验证|测试|工况|场景|验收|断言|试运行|联调/)) detected.add('acceptance')

  if (knownValue(known, 'deliverable')) detected.add('deliverable')
  else if (includesAny(text, /梯形图|ladder|结构化文本|\bst\b|指令表|\bil\b|fbd|sfc|程序文件|导出/)) detected.add('deliverable')

  return detected
}

function summarizeRequest(request) {
  const value = String(request || '').replace(/\s+/g, ' ').trim()
  if (!value) return '（尚未提供需求描述）'
  return value.length > 160 ? value.slice(0, 160) + '…' : value
}

/**
 * 生成澄清清单与可直接使用的提问数组。
 * ready 只表示“关键字段都有线索”，不表示程序已经验证；安全相关项仍需人工确认。
 */
function buildClarification(request, known) {
  const detected = detectFields(request, known)
  const text = String(request || '').trim()
  const fields = FIELD_DEFINITIONS.map((field) => ({
    id: field.id,
    label: field.label,
    critical: field.critical,
    hint: field.hint,
    present: detected.has(field.id),
  }))
  const missing = fields.filter((field) => !field.present)
  const criticalMissing = missing.filter((field) => field.critical)
  const ready = text.length > 0 && criticalMissing.length === 0
  const ordered = criticalMissing
    .concat(missing.filter((field) => !field.critical))
    .slice(0, QUESTION_LIMIT)
  const questions = ordered.map((field) => {
    const definition = FIELD_BY_ID.get(field.id)
    return {
      id: 'plc-' + field.id,
      header: definition.question.header,
      question: definition.question.question,
      ...(definition.question.options ? { options: definition.question.options } : {}),
    }
  })
  const assumptionsNeeded = missing.map((field) => field.label)
  return {
    ready,
    request: summarizeRequest(text),
    fields,
    recognized: fields.filter((field) => field.present).map((field) => field.label),
    missing: missing.map((field) => field.label),
    criticalMissing: criticalMissing.map((field) => field.label),
    questions,
    guidance: [
      '只问上面 questions 里的问题，最多 4 个；不要询问已经给出的信息。',
      '优先确认控制器、IO、动作顺序与安全/联锁；时序与验收场景可以后置。',
      '用户未确认的关键项必须写入项目的 assumptions 或 openQuestions，不能当作已确认事实。',
      '不要在澄清前编造完整 I/O 表、急停回路或执行器动作。',
      '用户回答后，把答案映射到 plc_generate 的 controller/io/rungs/scenarios 参数，再生成。',
    ],
    assumptionsNeeded,
  }
}

function formatClarification(result) {
  const lines = []
  if (result.ready) {
    lines.push('PLC 澄清检查：关键项已具备，可以进入生成。')
  } else {
    lines.push('PLC 澄清检查：需要先补充 ' + result.criticalMissing.length + ' 个关键项' + (result.missing.length > result.criticalMissing.length ? '（另有 ' + (result.missing.length - result.criticalMissing.length) + ' 个非关键项待确认）' : '') + '。')
  }
  lines.push('需求摘要：' + result.request)
  lines.push('已识别：' + (result.recognized.length ? result.recognized.join('、') : '无'))
  lines.push('仍缺少：' + (result.missing.length ? result.missing.join('、') : '无'))
  lines.push('')
  if (result.questions.length) {
    lines.push('建议提问（可直接作为 ask_user_question 的 questions 数组）：')
    lines.push('```json')
    lines.push(JSON.stringify(result.questions, null, 2))
    lines.push('```')
    lines.push('')
  }
  lines.push('使用约束：')
  for (const item of result.guidance) lines.push('- ' + item)
  if (result.assumptionsNeeded.length) {
    lines.push('')
    lines.push('未确认项：' + result.assumptionsNeeded.join('、') + '。生成时必须写入 assumptions/openQuestions，并在回答里明确列出。')
  }
  return lines.join('\n')
}

module.exports = {
  QUESTION_LIMIT,
  FIELD_DEFINITIONS,
  buildClarification,
  formatClarification,
  detectFields,
}
