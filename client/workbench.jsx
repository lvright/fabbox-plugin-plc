import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import engine from '../host/engine.js'
import { Icon } from './icons.jsx'
import { LadderView } from './ladder.jsx'
import { Waveform } from './waveform.jsx'

const {
  analyzeProject,
  createRuntime,
  stepRuntime,
  snapshotRuntime,
  evaluateAssertion,
  readBool,
  readNumber,
  applyEvent,
} = engine

const TAB_ITEMS = [
  { id: 'ladder', label: '梯形图', icon: 'activity' },
  { id: 'simulate', label: '仿真', icon: 'play' },
  { id: 'watch', label: '监视', icon: 'table' },
  { id: 'info', label: '说明', icon: 'info' },
]

const PREFIX_ORDER = { X: 0, Y: 1, M: 2, T: 3, C: 4, D: 5 }
const MANUAL_DURATION = 120000

/** 插件文案跟随宿主品牌；宿主尚未注入时回退默认名称。 */
function productName() {
  try {
    return window.__FABBOX__.useApp.getState().settings.brand.name || 'Fabbox'
  } catch (error) {
    return 'Fabbox'
  }
}

const WIDE_BREAKPOINT = 760
const COMPACT_BREAKPOINT = 560

function useElementWidth(ref) {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => setWidth(element.getBoundingClientRect().width)
    measure()
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(measure)
      observer.observe(element)
      return () => observer.disconnect()
    }
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [ref])
  return width
}

function sortDevices(devices) {
  return Array.from(devices.values()).sort((a, b) => {
    const order = (PREFIX_ORDER[a.prefix] ?? 9) - (PREFIX_ORDER[b.prefix] ?? 9)
    if (order !== 0) return order
    return Number(a.address.slice(1)) - Number(b.address.slice(1))
  })
}

function formatTime(ms) {
  if (ms < 1000) return Math.round(ms) + ' ms'
  return (ms / 1000).toFixed(2) + ' s'
}

function formatValue(value) {
  if (typeof value === 'boolean') return value ? 'ON' : 'OFF'
  if (value === undefined || value === null) return '—'
  return String(value)
}

function deviceTypeLabel(entry) {
  if (!entry) return '—'
  if (entry.kind === 'timer') return entry.prefix === 'T' ? 'TON' : 'TOF'
  if (entry.kind === 'counter') return 'CTU'
  if (entry.kind === 'word') return 'INT'
  return 'BOOL'
}

function statusMeta(running, snapshot, duration, hasRuntime) {
  if (!hasRuntime) return { label: '不可用', className: 'is-ready' }
  if (running) return { label: '运行中', className: 'is-running' }
  if (snapshot.timeMs >= duration) return { label: '已完成', className: 'is-done' }
  if (snapshot.scan > 0) return { label: '已暂停', className: 'is-paused' }
  return { label: '就绪', className: 'is-ready' }
}

function initialAssertions(scenario) {
  if (!scenario) return []
  return scenario.expect.map((assertion) => ({ ...assertion, status: 'pending', actual: null }))
}

function initialTransitions(runtime, watch) {
  const transitions = {}
  for (const address of watch || []) {
    const entry = runtime && runtime.devices.get(address)
    if (!entry || entry.kind === 'word') continue
    let value = false
    try { value = readBool(runtime, address) } catch { value = false }
    transitions[address] = [{ t: 0, v: value }]
  }
  return transitions
}

function cloneTransitions(transitions) {
  return Object.fromEntries(Object.entries(transitions).map(([key, value]) => [key, value.map((point) => ({ ...point }))]))
}

function allBoolDevices(deviceMap) {
  return sortDevices(deviceMap).filter((entry) => entry.kind !== 'word').map((entry) => entry.address)
}

function defaultWatch(project, deviceMap) {
  const declared = Array.isArray(project.watch) ? project.watch : []
  const bools = allBoolDevices(deviceMap)
  const wanted = declared.filter((address) => bools.includes(address))
  const fallback = bools.filter((address) => address.startsWith('X') || address.startsWith('Y'))
  return Array.from(new Set(wanted.concat(fallback, bools))).slice(0, 12)
}

function shortPath(value, fallback = '') {
  const text = String(value || '').replace(/\\/g, '/')
  if (!text) return fallback
  const parts = text.split('/').filter(Boolean)
  return parts.length > 3 ? '…/' + parts.slice(-3).join('/') : text
}

function readEntryValue(entry, snapshot) {
  if (!entry) return null
  if (entry.kind === 'word') return snapshot.words[entry.address]
  if (entry.kind === 'timer') return snapshot.timers[entry.address]
  if (entry.kind === 'counter') return snapshot.counters[entry.address]
  return snapshot.bools[entry.address] === true
}

function Header({ project, analysis, running, snapshot, duration, layout }) {
  const status = statusMeta(running, snapshot, duration, Boolean(project))
  const controller = project && project.controller ? project.controller : {}
  return (
    <div className="fplc-head">
      <div className="fplc-emblem"><Icon name="cpu" size={16} /></div>
      <div className="fplc-head-main">
        <div className="fplc-title-row"><h1 className="fplc-name">{project ? project.name : 'PLC 工作台'}</h1></div>
        <div className="fplc-meta">
          <span className="fplc-meta-item"><Icon name="chip" size={10} />{controller.vendor || 'generic'} · {controller.model || '通用 PLC'}</span>
          <span className="fplc-meta-sep" />
          <span className="fplc-meta-item"><Icon name="clock" size={10} />扫描 {project ? project.scanMs : '—'} ms</span>
          <span className="fplc-meta-sep" />
          <span className="fplc-meta-item"><Icon name="activity" size={10} />{analysis ? analysis.stats.rungs : 0} rung · {analysis ? analysis.stats.io : 0} IO</span>
        </div>
      </div>
      <div className="fplc-head-side">
        <span className="fplc-offline"><Icon name="bolt" size={9} />离线仿真</span>
        <span className={'fplc-status ' + status.className}><span className="fplc-status-dot" />{status.label}</span>
      </div>
    </div>
  )
}

function Transport({ running, speed, scenarioId, scenarios, snapshot, duration, assertionStats, onPlay, onPause, onStep, onReset, onScenario, onSpeed, onOpenAssertions }) {
  const atEnd = snapshot.timeMs >= duration
  const playLabel = running ? '暂停' : atEnd ? '重跑' : '运行'
  const scenarioName = scenarioId === 'manual' ? '手动模式' : (scenarios.find((item) => item.id === scenarioId) || {}).name || scenarioId
  const percent = assertionStats.total ? Math.round((assertionStats.passed / assertionStats.total) * 100) : 0
  return (
    <div className="fplc-deck">
      <div className="fplc-transport">
        <button
          type="button"
          className={'fplc-play' + (running ? ' is-running' : '')}
          onClick={running ? onPause : onPlay}
          aria-label={running ? '暂停仿真' : atEnd ? '重新运行仿真' : '运行仿真'}
        >
          <Icon name={running ? 'pause' : 'play'} size={12} />
          <span>{playLabel}</span>
        </button>
        <div className="fplc-seg">
          <button type="button" className="fplc-icon-btn" onClick={onStep} disabled={running || atEnd} aria-label="单步一个扫描周期" title="单步一个扫描周期"><Icon name="step" size={12} /></button>
          <button type="button" className="fplc-icon-btn" onClick={onReset} aria-label="复位仿真" title="复位仿真"><Icon name="reset" size={12} /></button>
        </div>
      </div>
      <label className="fplc-field">
        <span className="fplc-field-label">场景</span>
        <select className="fplc-select" value={scenarioId} onChange={(event) => onScenario(event.target.value)} aria-label="仿真场景" title={scenarioName}>
          <option value="manual">手动模式</option>
          {(scenarios || []).map((scenario) => <option key={scenario.id} value={scenario.id}>{scenario.name}</option>)}
        </select>
      </label>
      <label className="fplc-field">
        <span className="fplc-field-label">速度</span>
        <select className="fplc-select" value={String(speed)} onChange={(event) => onSpeed(Number(event.target.value))} aria-label="仿真速度">
          <option value="0.5">0.5×</option>
          <option value="1">1×</option>
          <option value="2">2×</option>
          <option value="4">4×</option>
        </select>
      </label>
      <div className="fplc-deck-spacer" />
      <div className="fplc-clock" title="仿真时间与扫描周期数">
        <span className="fplc-clock-time">{(snapshot.timeMs / 1000).toFixed(2)}<small>s</small></span>
        <span className="fplc-clock-meta">{snapshot.scan} 周期</span>
      </div>
      {assertionStats.total ? (
        <button
          type="button"
          className={'fplc-meter' + (assertionStats.failed ? ' is-failed' : assertionStats.passed === assertionStats.total ? ' is-pass' : ' is-pending')}
          onClick={onOpenAssertions}
          title="查看断言结果"
        >
          <span className="fplc-meter-copy">断言</span>
          <span className="fplc-meter-count">{assertionStats.passed}/{assertionStats.total}</span>
          <span className="fplc-meter-track"><span className="fplc-meter-fill" style={{ width: percent + '%' }} /></span>
        </button>
      ) : (
        <span className="fplc-meter is-pending"><span className="fplc-meter-copy">断言</span><span className="fplc-meter-count">—</span></span>
      )}
    </div>
  )
}

function Tabs({ active, onChange, assertionStats }) {
  return (
    <nav className="fplc-tabs" role="tablist" aria-label="PLC 工作台页签">
      <div className="fplc-tabgroup">
        {TAB_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active === item.id}
            className={'fplc-tab' + (active === item.id ? ' is-active' : '')}
            onClick={() => onChange(item.id)}
          >
            <Icon name={item.icon} size={11} />
            {item.label}
            {item.id === 'simulate' && assertionStats.total ? <span className="fplc-tab-count">{assertionStats.passed}/{assertionStats.total}</span> : null}
          </button>
        ))}
      </div>
      <span className="fplc-tabs-note">扫描级离线仿真 · 不代表真机验收</span>
    </nav>
  )
}

function SignalPill({ entry, value, onToggle }) {
  const output = entry.direction === 'output'
  const className = 'fplc-sig' + (output ? ' is-out' : '') + (value ? ' is-on' : '')
  const title = entry.address + ' · ' + entry.name + (entry.comment ? ' · ' + entry.comment : '')
  const content = (
    <>
      <span className="fplc-sig-led" />
      <span className="fplc-sig-addr">{entry.address}</span>
      <span className="fplc-sig-name">{entry.name}</span>
    </>
  )
  return output
    ? <div className={className} title={title}>{content}</div>
    : <button type="button" className={className} onClick={() => onToggle(entry.address, !value)} aria-pressed={value} aria-label={'切换输入 ' + entry.address + ' ' + entry.name} title={title}>{content}</button>
}

function SignalStrip({ devices, snapshot, onToggle }) {
  const inputs = devices.filter((entry) => entry.declared === 'io' && entry.direction === 'input')
  const outputs = devices.filter((entry) => entry.declared === 'io' && entry.direction === 'output')
  const stripRef = useRef(null)
  const [edges, setEdges] = useState({ left: false, right: false })

  const measureEdges = useCallback(() => {
    const element = stripRef.current
    if (!element) return
    const left = element.scrollLeft > 2
    const right = element.scrollLeft + element.clientWidth < element.scrollWidth - 2
    setEdges((current) => current.left === left && current.right === right ? current : { left, right })
  }, [])

  useEffect(() => {
    const element = stripRef.current
    if (!element) return
    measureEdges()
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(measureEdges)
      observer.observe(element)
      return () => observer.disconnect()
    }
    window.addEventListener('resize', measureEdges)
    return () => window.removeEventListener('resize', measureEdges)
  }, [measureEdges, inputs.length, outputs.length])

  if (!inputs.length && !outputs.length) {
    return (
      <div className="fplc-strip-shell">
        <div className="fplc-strip"><span className="fplc-strip-empty">项目没有声明 IO；可在监视页强制 X 点或让 Agent 补充 IO。</span></div>
      </div>
    )
  }
  return (
    <div className="fplc-strip-shell">
      <div className="fplc-strip" ref={stripRef} role="group" aria-label="PLC 输入输出" onScroll={measureEdges}>
        {inputs.length ? (
          <div className="fplc-strip-group">
            <span className="fplc-strip-label">输入</span>
            {inputs.map((entry) => <SignalPill key={entry.address} entry={entry} value={snapshot.bools[entry.address] === true} onToggle={onToggle} />)}
          </div>
        ) : null}
        {inputs.length && outputs.length ? <span className="fplc-strip-divider" /> : null}
        {outputs.length ? (
          <div className="fplc-strip-group">
            <span className="fplc-strip-label">输出</span>
            {outputs.map((entry) => <SignalPill key={entry.address} entry={entry} value={snapshot.bools[entry.address] === true} onToggle={onToggle} />)}
          </div>
        ) : null}
      </div>
      <span className={'fplc-strip-fade is-left' + (edges.left ? ' is-visible' : '')} aria-hidden="true" />
      <span className={'fplc-strip-fade is-right' + (edges.right ? ' is-visible' : '')} aria-hidden="true" />
    </div>
  )
}

function SideSignal({ entry, value, onToggle }) {
  const output = entry.direction === 'output'
  const content = (
    <>
      <span className="fplc-sig-led" />
      <span className="fplc-side-addr">{entry.address}</span>
      <span className="fplc-side-name">{entry.name}</span>
      <span className="fplc-side-state">{value ? 'ON' : 'OFF'}</span>
    </>
  )
  if (output) return <div className={'fplc-side-sig is-out' + (value ? ' is-on' : '')} title={entry.comment || entry.name}>{content}</div>
  return <button type="button" className={'fplc-side-sig' + (value ? ' is-on' : '')} onClick={() => onToggle(entry.address, !value)} aria-pressed={value} title={entry.comment || entry.name}>{content}</button>
}

function SidePanel({ devices, snapshot, project, analysis, onToggle }) {
  const inputs = devices.filter((entry) => entry.declared === 'io' && entry.direction === 'input')
  const outputs = devices.filter((entry) => entry.declared === 'io' && entry.direction === 'output')
  const timers = devices.filter((entry) => entry.kind === 'timer')
  const counters = devices.filter((entry) => entry.kind === 'counter')
  const words = devices.filter((entry) => entry.kind === 'word').slice(0, 4)
  return (
    <aside className="fplc-side" aria-label="现场信号与运行监视">
      <section className="fplc-side-section">
        <div className="fplc-side-head"><span className="fplc-side-title">现场信号</span><span className="fplc-side-count">{inputs.length + outputs.length} IO</span></div>
        {inputs.length ? <div className="fplc-side-group">输入</div> : null}
        {inputs.map((entry) => <SideSignal key={entry.address} entry={entry} value={snapshot.bools[entry.address] === true} onToggle={onToggle} />)}
        {outputs.length ? <div className="fplc-side-group">输出</div> : null}
        {outputs.map((entry) => <SideSignal key={entry.address} entry={entry} value={snapshot.bools[entry.address] === true} onToggle={onToggle} />)}
        {!inputs.length && !outputs.length ? <div className="fplc-side-note">没有声明 IO。</div> : null}
      </section>
      <section className="fplc-side-section">
        <div className="fplc-side-head"><span className="fplc-side-title">计时与计数</span><span className="fplc-side-count">{timers.length + counters.length}</span></div>
        {timers.map((entry) => {
          const timer = snapshot.timers[entry.address] || { elapsedMs: 0, presetMs: entry.presetMs || 0, q: false }
          const percent = timer.presetMs > 0 ? Math.min(100, Math.round((timer.elapsedMs / timer.presetMs) * 100)) : 0
          return (
            <div className="fplc-side-block" key={entry.address}>
              <div className="fplc-side-block-top"><span className="fplc-side-addr">{entry.address}</span><span className="fplc-side-block-name">{entry.name}</span><span className="fplc-side-block-value">{timer.q ? 'ON' : 'OFF'}</span></div>
              <div className="fplc-side-progress"><span style={{ width: percent + '%' }} /></div>
              <div className="fplc-side-block-top"><span className="fplc-side-block-name">{timer.elapsedMs} / {timer.presetMs} ms</span><span className="fplc-side-block-value">{entry.prefix === 'T' ? 'TON' : 'TOF'}</span></div>
            </div>
          )
        })}
        {counters.map((entry) => {
          const counter = snapshot.counters[entry.address] || { value: 0, preset: entry.preset || 1, q: false }
          const percent = counter.preset > 0 ? Math.min(100, Math.round((counter.value / counter.preset) * 100)) : 0
          return (
            <div className="fplc-side-block" key={entry.address}>
              <div className="fplc-side-block-top"><span className="fplc-side-addr">{entry.address}</span><span className="fplc-side-block-name">{entry.name}</span><span className="fplc-side-block-value">{counter.q ? 'ON' : 'OFF'}</span></div>
              <div className="fplc-side-progress"><span style={{ width: percent + '%' }} /></div>
              <div className="fplc-side-block-top"><span className="fplc-side-block-name">{counter.value} / {counter.preset}</span><span className="fplc-side-block-value">CTU</span></div>
            </div>
          )
        })}
        {!timers.length && !counters.length ? <div className="fplc-side-note">没有定时器或计数器。</div> : null}
      </section>
      {words.length ? (
        <section className="fplc-side-section">
          <div className="fplc-side-head"><span className="fplc-side-title">数据寄存器</span><span className="fplc-side-count">{words.length}</span></div>
          {words.map((entry) => (
            <div className="fplc-side-sig" key={entry.address}>
              <span className="fplc-side-addr">{entry.address}</span>
              <span className="fplc-side-name">{entry.name}</span>
              <span className="fplc-side-state">{formatValue(snapshot.words[entry.address])}</span>
            </div>
          ))}
        </section>
      ) : null}
      <div className="fplc-side-note">
        <strong>离线扫描仿真</strong>
        固定 {project.scanMs} ms 推进，不连接真实 PLC；断言与波形只代表本机模型。
      </div>
    </aside>
  )
}

function RunSummary({ snapshot, assertions, scenario, running, duration }) {
  const passed = assertions.filter((item) => item.status === 'pass').length
  const failed = assertions.filter((item) => item.status === 'fail' || item.status === 'missed').length
  const total = assertions.length
  const state = failed ? 'is-fail' : running ? 'is-running' : total && passed === total ? 'is-pass' : 'is-idle'
  const title = failed ? '断言未通过' : running ? '仿真运行中' : total && passed === total ? '全部断言通过' : total ? '等待运行' : '手动仿真'
  const subtitle = scenario ? scenario.name + ' · ' + formatTime(duration) : '无预置场景 · 手动切换 X 输入'
  return (
    <div className={'fplc-run-summary ' + state}>
      <div className="fplc-run-state">
        <span className="fplc-run-icon"><Icon name={failed ? 'alert' : running ? 'activity' : total ? 'check' : 'target'} size={15} /></span>
        <div className="fplc-run-copy"><strong>{title}</strong><span>{subtitle}</span></div>
      </div>
      <div className="fplc-run-metrics">
        <div className="fplc-metric"><span>时间</span><strong>{formatTime(snapshot.timeMs)}</strong></div>
        <div className="fplc-metric"><span>周期</span><strong>{snapshot.scan}</strong></div>
        <div className="fplc-metric"><span>断言</span><strong>{passed}/{total || '—'}</strong></div>
      </div>
    </div>
  )
}

function SimulationProgress({ snapshot, duration, running }) {
  if (!running && snapshot.timeMs <= 0) return null
  const percent = Math.max(0, Math.min(100, Math.round((snapshot.timeMs / Math.max(1, duration)) * 100)))
  const done = snapshot.timeMs >= duration
  const label = done ? '仿真已完成' : '仿真进度'
  return (
    <div className={'fplc-sim-progress' + (done ? ' is-done' : running ? ' is-running' : '')} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <span className="fplc-sim-progress-label">{label}</span>
      <span className="fplc-sim-progress-track"><span style={{ width: percent + '%' }} /></span>
      <span className="fplc-sim-progress-duration">{formatTime(snapshot.timeMs)} / {formatTime(duration)}</span>
      <span className="fplc-sim-progress-percent">{percent}%</span>
    </div>
  )
}

function AssertionLedger({ assertions }) {
  if (!assertions.length) {
    return (
      <div className="fplc-empty" style={{ padding: '16px 10px' }}>
        <div className="fplc-empty-icon"><Icon name="target" size={15} /></div>
        <strong>没有断言</strong>
        <span>在项目的 <code>scenarios[].expect</code> 里补充期望，运行场景后会在扫描时刻结算。</span>
      </div>
    )
  }
  return (
    <div className="fplc-ledger">
      {assertions.map((assertion, index) => {
        const status = assertion.status || 'pending'
        const meta = status === 'pass' ? '通过' : status === 'fail' ? '失败' : status === 'missed' ? '未到时刻' : '待运行'
        return (
          <div key={index} className={'fplc-assert is-' + status}>
            <span className="fplc-assert-icon"><Icon name={status === 'pass' ? 'check' : status === 'fail' ? 'x' : status === 'missed' ? 'clock' : 'target'} size={11} /></span>
            <div className="fplc-assert-main">
              <div className="fplc-assert-line">
                <span className="fplc-assert-time">{assertion.atMs} ms</span>
                <span className="fplc-assert-expr">{assertion.device} {assertion.op} {typeof assertion.value === 'boolean' ? (assertion.value ? 'TRUE' : 'FALSE') : assertion.value}</span>
                <span className="fplc-assert-actual">{status === 'pending' ? '待运行' : meta + ' · ' + formatValue(assertion.actual)}</span>
              </div>
              <div className="fplc-assert-note">{assertion.comment || meta}</div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function WatchChips({ devices, watch, onToggle }) {
  return (
    <div className="fplc-watch-chips">
      {devices.map((address) => {
        const active = watch.includes(address)
        return (
          <button key={address} type="button" className={'fplc-chip' + (active ? ' is-on' : '')} onClick={() => onToggle(address)} aria-pressed={active} title={'切换时序监视 ' + address}>{address}</button>
        )
      })}
    </div>
  )
}

function WavePanel({ transitions, watch, duration, events, assertions, deviceMap, boolDevices, onToggleWatch, compact }) {
  return (
    <section className="fplc-panel">
      <div className="fplc-panel-head">
        <span className="fplc-panel-title">数字量时序</span>
        <span className="fplc-panel-meta">点击地址切换</span>
      </div>
      <div className="fplc-panel-body">
        <div className="fplc-wave-toolbar">
          <WatchChips devices={boolDevices} watch={watch} onToggle={onToggleWatch} />
          <div className="fplc-legend"><span><i />ON</span><span><i className="is-off" />OFF</span><span><i className="is-event" />事件</span><span><i className="is-assert" />断言</span></div>
        </div>
        <div className="fplc-wave-wrap">
          <Waveform transitions={transitions} watch={watch} durationMs={duration} events={events} assertions={assertions} deviceMap={deviceMap} compact={compact} />
        </div>
      </div>
    </section>
  )
}

function EventsPanel({ events, deviceMap }) {
  return (
    <section className="fplc-panel">
      <div className="fplc-panel-head"><span className="fplc-panel-title">场景事件</span><span className="fplc-panel-meta">{events.length} 个</span></div>
      <div className="fplc-panel-body">
        {events.length ? (
          <div className="fplc-timeline">
            {events.map((event, index) => {
              const entry = deviceMap.get(event.device)
              return (
                <div className="fplc-event" key={index}>
                  <span className="fplc-event-time">{event.atMs} ms</span>
                  <span className="fplc-event-rail"><span className="fplc-event-dot" /><span className="fplc-event-line" /></span>
                  <span className="fplc-event-body">
                    <span className="fplc-event-device">{event.device}</span>
                    <span className={'fplc-event-value' + (event.value === true ? ' is-on' : '')}>{typeof event.value === 'boolean' ? (event.value ? 'ON' : 'OFF') : event.value}</span>
                    <span className="fplc-event-name">{entry ? entry.name : ''}</span>
                  </span>
                </div>
              )
            })}
          </div>
        ) : <div className="fplc-hint">手动模式没有预置事件；在上方输入条切换 X 点，或选择项目里的场景。</div>}
      </div>
    </section>
  )
}

function SimulateTab({ snapshot, assertions, transitions, watch, events, duration, scenario, running, onToggleWatch, deviceMap, onOpenLadder, compact }) {
  const boolDevices = allBoolDevices(deviceMap)
  return (
    <div className="fplc-content">
      <SimulationProgress snapshot={snapshot} duration={duration} running={running} />
      <RunSummary snapshot={snapshot} assertions={assertions} scenario={scenario} running={running} duration={duration} />
      <section className="fplc-panel">
        <div className="fplc-panel-head"><span className="fplc-panel-title">断言账本</span><span className="fplc-panel-meta">{assertions.filter((item) => item.status === 'pass').length}/{assertions.length} 通过</span></div>
        <div className="fplc-panel-body"><AssertionLedger assertions={assertions} /></div>
      </section>
      <WavePanel transitions={transitions} watch={watch} duration={duration} events={events} assertions={assertions} deviceMap={deviceMap} boolDevices={boolDevices} onToggleWatch={onToggleWatch} compact={compact} />
      <EventsPanel events={events} deviceMap={deviceMap} />
      <button type="button" className="fplc-backlink" onClick={onOpenLadder}><Icon name="activity" size={12} />回到梯形图查看实时导通状态</button>
    </div>
  )
}

function WatchValue({ entry, snapshot }) {
  const value = readEntryValue(entry, snapshot)
  if (entry.kind === 'timer' && value) {
    const percent = value.presetMs > 0 ? Math.min(100, Math.round((value.elapsedMs / value.presetMs) * 100)) : 0
    return <span className="fplc-value"><span className="fplc-col-value">{value.elapsedMs} / {value.presetMs} ms</span><span className="fplc-bar"><span style={{ width: percent + '%' }} /></span></span>
  }
  if (entry.kind === 'counter' && value) {
    const percent = value.preset > 0 ? Math.min(100, Math.round((value.value / value.preset) * 100)) : 0
    return <span className="fplc-value"><span className="fplc-col-value">{value.value} / {value.preset}</span><span className="fplc-bar"><span style={{ width: percent + '%' }} /></span></span>
  }
  const on = entry.kind === 'bool' ? value === true : false
  return <span className="fplc-value"><span className={'fplc-value-dot' + (on ? ' is-on' : '')} /><span className={'fplc-col-value' + (on ? ' is-on' : '')}>{formatValue(value)}</span></span>
}

function WatchRow({ entry, snapshot, onToggle }) {
  const value = readEntryValue(entry, snapshot)
  const on = entry.kind === 'bool' ? value === true : entry.kind === 'timer' || entry.kind === 'counter' ? value && value.q : false
  const preset = entry.kind === 'timer' ? (entry.presetMs || 0) + ' ms' : entry.kind === 'counter' ? String(entry.preset || 1) : entry.kind === 'word' ? String(entry.initial || 0) : '—'
  return (
    <tr>
      <td><span className="fplc-col-addr">{entry.address}</span></td>
      <td>{entry.name || entry.address}</td>
      <td><span className="fplc-type">{deviceTypeLabel(entry)}</span></td>
      <td><WatchValue entry={entry} snapshot={snapshot} /></td>
      <td><span className="fplc-preset">{preset}</span></td>
      <td>{entry.prefix === 'X' ? <button type="button" className={'fplc-switch' + (on ? ' is-on' : '')} onClick={() => onToggle(entry.address, !on)} role="switch" aria-checked={on} aria-label={'切换 ' + entry.address} /> : <span className="fplc-muted">{entry.comment || (entry.direction === 'output' ? '输出' : '内部')}</span>}</td>
    </tr>
  )
}

function WatchTable({ title, rows, snapshot, onToggle }) {
  return (
    <section className="fplc-panel">
      <div className="fplc-panel-head"><span className="fplc-panel-title">{title}</span><span className="fplc-panel-meta">{rows.length} 点</span></div>
      <div className="fplc-table-wrap" style={{ border: 0, borderRadius: 0 }}>
        <table className="fplc-table">
          <thead><tr><th>地址</th><th>名称</th><th>类型</th><th>当前值</th><th>预设/初值</th><th>方向/说明</th></tr></thead>
          <tbody>{rows.map((entry) => <WatchRow key={entry.address} entry={entry} snapshot={snapshot} onToggle={onToggle} />)}</tbody>
        </table>
      </div>
    </section>
  )
}

function WatchTab({ analysis, snapshot, search, onSearch, onToggle, deviceMap }) {
  const devices = sortDevices(deviceMap)
  const query = search.trim().toLowerCase()
  const filter = (entry) => !query || entry.address.toLowerCase().includes(query) || (entry.name || '').toLowerCase().includes(query) || (entry.comment || '').toLowerCase().includes(query)
  const io = devices.filter((entry) => entry.declared === 'io' && filter(entry))
  const internal = devices.filter((entry) => entry.declared !== 'io' && filter(entry))
  return (
    <div className="fplc-content">
      <div className="fplc-watch-toolbar">
        <span className="fplc-watch-title"><Icon name="table" size={11} />软元件</span>
        <label className="fplc-search"><Icon name="search" size={11} /><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="筛选地址或名称" aria-label="筛选软元件" /></label>
        <span className="fplc-watch-count">{io.length + internal.length} / {devices.length}</span>
      </div>
      {io.length ? <WatchTable title="IO" rows={io} snapshot={snapshot} onToggle={onToggle} /> : null}
      {internal.length ? <WatchTable title="内部软元件" rows={internal} snapshot={snapshot} onToggle={onToggle} /> : null}
      {!io.length && !internal.length ? <div className="fplc-empty"><div className="fplc-empty-icon"><Icon name="search" size={15} /></div><strong>没有匹配结果</strong><span>换个地址或名称试试。</span></div> : null}
      <div className="fplc-watch-note">
        当前 <code>scanMs = {analysis.project.scanMs}</code> ms；X 输入可在表格或信号条强制，Y/M/T/C/D 由扫描逻辑写入。显示的是仿真状态，不是真机在线值。
      </div>
    </div>
  )
}

function InfoTab({ project, analysis, document, path }) {
  const raw = useMemo(() => {
    const text = JSON.stringify(project, null, 2)
    return text.length > 12000 ? text.slice(0, 12000) + '\n…（源码已截断）' : text
  }, [project])
  return (
    <div className="fplc-info">
      <div className="fplc-info-hero">
        <span className="fplc-info-hero-icon"><Icon name="cpu" size={15} /></span>
        <div className="fplc-info-hero-main">
          <div className="fplc-info-hero-title">{project.name}</div>
          <div className="fplc-info-hero-sub">{project.description || '未填写项目说明。'}</div>
        </div>
      </div>
      <div className="fplc-info-grid">
        <dl className="fplc-info-cell"><dt>控制器</dt><dd>{project.controller.vendor} · {project.controller.model}</dd></dl>
        <dl className="fplc-info-cell"><dt>扫描周期</dt><dd>{project.scanMs} ms</dd></dl>
        <dl className="fplc-info-cell"><dt>规模</dt><dd>{analysis.stats.rungs} rung · {analysis.stats.io} IO</dd></dl>
        <dl className="fplc-info-cell"><dt>文件</dt><dd title={path || ''}>{shortPath(path, document.name || '—')}</dd></dl>
      </div>
      {project.assumptions && project.assumptions.length ? (
        <section className="fplc-info-section"><div className="fplc-info-section-title">假设</div><ul className="fplc-list">{project.assumptions.map((item, index) => <li key={index}>{item}</li>)}</ul></section>
      ) : null}
      {project.openQuestions && project.openQuestions.length ? (
        <section className="fplc-info-section"><div className="fplc-info-section-title">待确认</div><ul className="fplc-list">{project.openQuestions.map((item, index) => <li key={index}>{item}</li>)}</ul></section>
      ) : null}
      {analysis.warnings.length ? (
        <section className="fplc-info-section"><div className="fplc-info-section-title">校验提示</div><ul className="fplc-list">{analysis.warnings.map((item, index) => <li key={index}>{item}</li>)}</ul></section>
      ) : null}
      <section className="fplc-info-section">
        <div className="fplc-info-section-title">使用方式</div>
        <p className="fplc-info-p">对话里按 <code>plc_clarify</code> → <code>ask_user_question</code> → <code>plc_generate</code> → <code>plc_simulate</code> 的顺序工作；运行场景后可在「仿真」页核对断言与时序，也可以直接切换 X 输入做手动调试。</p>
      </section>
      <section className="fplc-info-section">
        <div className="fplc-info-section-title">能力边界</div>
        <ul className="fplc-list is-info">
          <li>离线扫描级仿真，不是 PLC 固件；不建模扫描抖动、中断、硬件诊断、通信与运动控制。</li>
          <li>急停、安全门、光栅必须由独立安全硬件或安全 PLC 实现；本程序只处理普通逻辑与联锁反馈。</li>
          <li>.st 与 .il 是程序文本参考，不是 GX Works / TIA Portal 原生工程；下载真机前必须由 PLC 工程师复核与编译验证。</li>
        </ul>
      </section>
      <details className="fplc-details"><summary>项目源码</summary><pre className="fplc-source">{raw}</pre></details>
    </div>
  )
}

function ErrorPanel({ title, message, issues, warnings, path }) {
  return (
    <div className="fplc-content">
      <div className="fplc-error" role="alert">
        <div className="fplc-error-title"><Icon name="alert" size={14} /><span>{title}</span></div>
        {message ? <div className="fplc-hint">{message}</div> : null}
        {issues && issues.length ? (
          <ul className="fplc-error-list">
            {issues.slice(0, 24).map((issue, index) => <li key={index}>{issue}</li>)}
            {issues.length > 24 ? <li>…另有 {issues.length - 24} 项</li> : null}
          </ul>
        ) : null}
        {warnings && warnings.length ? <div className="fplc-hint">提示：{warnings.slice(0, 4).join('；')}{warnings.length > 4 ? '…' : ''}</div> : null}
        <div className="fplc-hint">文件：<code>{path || '未知路径'}</code></div>
        <div className="fplc-hint">这是 {productName()} PLC 项目（JSON）。让 Agent 调用 <code>plc_generate</code> 重新生成，或修正 JSON 后再打开；工作台不会执行项目中的代码。</div>
      </div>
    </div>
  )
}

export function PlcWorkbench({ document }) {
  const rootRef = useRef(null)
  const mainRef = useRef(null)
  const width = useElementWidth(rootRef)
  const layout = width >= WIDE_BREAKPOINT ? 'wide' : width > 0 && width < COMPACT_BREAKPOINT ? 'compact' : 'regular'
  const compact = layout === 'compact'
  const rawText = typeof document.content === 'string' ? document.content : ''
  const parsed = useMemo(() => {
    try {
      return { ok: true, value: JSON.parse(rawText) }
    } catch (error) {
      return { ok: false, error: error && error.message ? error.message : String(error) }
    }
  }, [rawText])
  const analysis = useMemo(() => {
    if (!parsed.ok) return null
    try {
      return analyzeProject(parsed.value)
    } catch (error) {
      return { ok: false, project: { name: 'PLC 项目' }, errors: [error && error.message ? error.message : String(error)], warnings: [], stats: { io: 0, devices: 0, rungs: 0, outputs: 0, timers: 0, counters: 0, scenarios: 0, assertions: 0, watch: 0 } }
    }
  }, [parsed])
  const project = analysis && analysis.ok ? analysis.project : null
  const deviceMap = useMemo(() => new Map(analysis && analysis.compiled ? Array.from(analysis.compiled.devices.entries()) : []), [analysis])
  const initialRuntime = useMemo(() => {
    if (!project) return null
    try { return createRuntime(project) } catch { return null }
  }, [project])
  const scenarios = project && Array.isArray(project.scenarios) ? project.scenarios : []
  const initialScenarioId = scenarios.length ? scenarios[0].id : 'manual'
  const initialScenario = scenarios.find((scenario) => scenario.id === initialScenarioId) || null
  const initialWatch = useMemo(() => (project ? defaultWatch(project, deviceMap) : []), [project, deviceMap])
  const [activeTab, setActiveTab] = useState('ladder')
  const [scenarioId, setScenarioId] = useState(initialScenarioId)
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [snapshot, setSnapshot] = useState(() => (initialRuntime ? snapshotRuntime(initialRuntime) : { timeMs: 0, scan: 0, scanMs: 20, bools: {}, words: {}, timers: {}, counters: {}, inputs: {}, outputs: {} }))
  const [assertions, setAssertions] = useState(() => initialAssertions(initialScenario))
  const [watch, setWatch] = useState(initialWatch)
  const [transitions, setTransitions] = useState(() => (initialRuntime ? initialTransitions(initialRuntime, initialWatch) : {}))
  const [search, setSearch] = useState('')
  const runtimeRef = useRef(initialRuntime)
  const scenarioRef = useRef(initialScenario)
  const eventsRef = useRef(initialScenario ? initialScenario.events.slice().sort((a, b) => a.atMs - b.atMs) : [])
  const eventIndexRef = useRef(0)
  const assertionsRef = useRef(initialAssertions(initialScenario))
  const transitionsRef = useRef(initialRuntime ? initialTransitions(initialRuntime, initialWatch) : {})
  const creditRef = useRef(0)
  const scenario = useMemo(() => scenarios.find((item) => item.id === scenarioId) || null, [scenarios, scenarioId])
  const duration = scenario ? scenario.durationMs : MANUAL_DURATION

  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0
  }, [activeTab])

  const resetRuntime = useCallback((nextScenarioId, nextWatch) => {
    if (!project) return
    let nextRuntime
    try {
      nextRuntime = createRuntime(project)
    } catch {
      return
    }
    const nextScenario = scenarios.find((item) => item.id === nextScenarioId) || null
    const activeWatch = nextWatch || watch
    runtimeRef.current = nextRuntime
    scenarioRef.current = nextScenario
    eventsRef.current = nextScenario ? nextScenario.events.slice().sort((a, b) => a.atMs - b.atMs) : []
    eventIndexRef.current = 0
    creditRef.current = 0
    const nextAssertions = initialAssertions(nextScenario)
    assertionsRef.current = nextAssertions
    const nextTransitions = initialTransitions(nextRuntime, activeWatch)
    transitionsRef.current = nextTransitions
    setAssertions(nextAssertions)
    setTransitions(nextTransitions)
    setSnapshot(snapshotRuntime(nextRuntime))
    setRunning(false)
  }, [project, scenarios, watch])

  useEffect(() => {
    if (!project) return
    setScenarioId(initialScenarioId)
    setWatch(initialWatch)
    resetRuntime(initialScenarioId, initialWatch)
  }, [project])

  const toggleWatch = useCallback((address) => {
    setWatch((current) => {
      const next = current.includes(address) ? current.filter((item) => item !== address) : current.concat(address)
      const runtime = runtimeRef.current
      if (runtime) {
        const nextTransitions = { ...transitionsRef.current }
        if (next.includes(address) && !nextTransitions[address]) {
          nextTransitions[address] = [{ t: runtime.timeMs, v: readBool(runtime, address) }]
        } else if (!next.includes(address)) {
          delete nextTransitions[address]
        }
        transitionsRef.current = nextTransitions
        setTransitions(cloneTransitions(nextTransitions))
      }
      return next
    })
  }, [])

  const evaluatePending = useCallback(() => {
    const runtime = runtimeRef.current
    if (!runtime) return false
    let changed = false
    const next = assertionsRef.current.map((assertion) => {
      if (assertion.status !== 'pending' || runtime.timeMs < assertion.atMs) return assertion
      const evaluated = evaluateAssertion(assertion, runtime)
      changed = true
      return { ...assertion, status: evaluated.pass ? 'pass' : 'fail', actual: evaluated.actual, evaluatedAtMs: runtime.timeMs }
    })
    if (changed) {
      assertionsRef.current = next
      setAssertions(next)
    }
    return changed
  }, [])

  const recordTransitions = useCallback(() => {
    const runtime = runtimeRef.current
    if (!runtime) return
    for (const address of watch) {
      const entry = runtime.devices.get(address)
      if (!entry || entry.kind === 'word') continue
      const list = transitionsRef.current[address] || (transitionsRef.current[address] = [{ t: 0, v: false }])
      const value = readBool(runtime, address)
      if (list[list.length - 1].v !== value) list.push({ t: runtime.timeMs, v: value })
    }
  }, [watch])

  const advanceOne = useCallback(() => {
    const runtime = runtimeRef.current
    if (!runtime) return false
    const events = eventsRef.current
    while (eventIndexRef.current < events.length && events[eventIndexRef.current].atMs <= runtime.timeMs) {
      applyEvent(runtime, events[eventIndexRef.current])
      eventIndexRef.current += 1
    }
    stepRuntime(runtime)
    evaluatePending()
    recordTransitions()
    return true
  }, [evaluatePending, recordTransitions])

  const finishPending = useCallback(() => {
    const runtime = runtimeRef.current
    if (!runtime) return
    const next = assertionsRef.current.map((assertion) => {
      if (assertion.status !== 'pending') return assertion
      const entry = runtime.devices.get(assertion.device)
      const actual = entry && entry.kind !== 'bool' ? readNumber(runtime, assertion.device) : readBool(runtime, assertion.device)
      return { ...assertion, status: 'missed', actual, evaluatedAtMs: runtime.timeMs }
    })
    assertionsRef.current = next
    setAssertions(next)
  }, [])

  useEffect(() => {
    if (!running || !project) return
    const interval = window.setInterval(() => {
      const runtime = runtimeRef.current
      if (!runtime) return
      const scanMs = Math.max(1, project.scanMs)
      creditRef.current += (50 * speed) / scanMs
      const cycles = Math.min(240, Math.floor(creditRef.current))
      creditRef.current -= cycles
      for (let index = 0; index < cycles; index += 1) {
        if (runtime.timeMs >= duration) break
        advanceOne()
      }
      setSnapshot(snapshotRuntime(runtime))
      setTransitions(cloneTransitions(transitionsRef.current))
      if (runtime.timeMs >= duration) {
        finishPending()
        setRunning(false)
      }
    }, 50)
    return () => window.clearInterval(interval)
  }, [running, speed, project, duration, advanceOne, finishPending])

  const play = useCallback(() => {
    const runtime = runtimeRef.current
    if (!runtime) return
    if (runtime.timeMs >= duration) resetRuntime(scenarioId)
    setRunning(true)
  }, [duration, resetRuntime, scenarioId])

  const pause = useCallback(() => setRunning(false), [])

  const step = useCallback(() => {
    const runtime = runtimeRef.current
    if (!runtime) return
    setRunning(false)
    if (runtime.timeMs >= duration) {
      finishPending()
      return
    }
    advanceOne()
    setSnapshot(snapshotRuntime(runtime))
    setTransitions(cloneTransitions(transitionsRef.current))
    evaluatePending()
    if (runtime.timeMs >= duration) finishPending()
  }, [advanceOne, duration, evaluatePending, finishPending])

  const reset = useCallback(() => resetRuntime(scenarioId), [resetRuntime, scenarioId])
  const chooseScenario = useCallback((nextId) => {
    setScenarioId(nextId)
    resetRuntime(nextId)
  }, [resetRuntime])
  const toggleInput = useCallback((address, value) => {
    const runtime = runtimeRef.current
    if (!runtime) return
    applyEvent(runtime, { device: address, value })
    setSnapshot(snapshotRuntime(runtime))
    recordTransitions()
    setTransitions(cloneTransitions(transitionsRef.current))
    if (!running) evaluatePending()
  }, [evaluatePending, recordTransitions, running])

  if (!parsed.ok) {
    return (
      <div className="fplc-root" ref={rootRef} data-layout={layout}>
        <div className="fplc-head"><div className="fplc-emblem"><Icon name="cpu" size={16} /></div><div className="fplc-head-main"><div className="fplc-title-row"><h1 className="fplc-name">PLC 工作台</h1></div><div className="fplc-meta">项目无法解析</div></div></div>
        <div className="fplc-stage"><div className="fplc-main"><ErrorPanel title="PLC 项目无法解析" message={parsed.error} path={document.path} /></div></div>
      </div>
    )
  }
  if (!analysis || !analysis.ok) {
    return (
      <div className="fplc-root" ref={rootRef} data-layout={layout}>
        <div className="fplc-head"><div className="fplc-emblem"><Icon name="cpu" size={16} /></div><div className="fplc-head-main"><div className="fplc-title-row"><h1 className="fplc-name">PLC 工作台</h1></div><div className="fplc-meta">项目校验未通过</div></div></div>
        <div className="fplc-stage"><div className="fplc-main"><ErrorPanel title="PLC 项目校验未通过" issues={analysis ? analysis.errors : []} warnings={analysis ? analysis.warnings : []} path={document.path} /></div></div>
      </div>
    )
  }

  const devices = sortDevices(deviceMap)
  const assertionStats = {
    total: assertions.length,
    passed: assertions.filter((item) => item.status === 'pass').length,
    failed: assertions.filter((item) => item.status === 'fail' || item.status === 'missed').length,
  }
  const visibleEvents = scenario ? scenario.events : []
  return (
    <div className="fplc-root" ref={rootRef} data-layout={layout}>
      <Header project={project} analysis={analysis} running={running} snapshot={snapshot} duration={duration} layout={layout} />
      <Transport
        running={running}
        speed={speed}
        scenarioId={scenarioId}
        scenarios={scenarios}
        snapshot={snapshot}
        duration={duration}
        assertionStats={assertionStats}
        onPlay={play}
        onPause={pause}
        onStep={step}
        onReset={reset}
        onScenario={chooseScenario}
        onSpeed={setSpeed}
        onOpenAssertions={() => setActiveTab('simulate')}
      />
      <Tabs active={activeTab} onChange={setActiveTab} assertionStats={assertionStats} />
      <div className="fplc-stage">
        {layout !== 'wide' && activeTab !== 'info' ? <SignalStrip devices={devices} snapshot={snapshot} onToggle={toggleInput} /> : null}
        <div className="fplc-workspace">
          <div className="fplc-main" ref={mainRef}>
            {activeTab === 'ladder' ? <LadderView project={project} deviceMap={deviceMap} runtime={runtimeRef.current} /> : null}
            {activeTab === 'simulate' ? (
              <SimulateTab
                snapshot={snapshot}
                assertions={assertions}
                transitions={transitions}
                watch={watch}
                events={visibleEvents}
                duration={duration}
                scenario={scenario}
                running={running}
                onToggleWatch={toggleWatch}
                deviceMap={deviceMap}
                onOpenLadder={() => setActiveTab('ladder')}
                compact={compact}
              />
            ) : null}
            {activeTab === 'watch' ? <WatchTab analysis={analysis} snapshot={snapshot} search={search} onSearch={setSearch} onToggle={toggleInput} deviceMap={deviceMap} /> : null}
            {activeTab === 'info' ? <InfoTab project={project} analysis={analysis} document={document} path={document.path} /> : null}
          </div>
          {layout === 'wide' ? <SidePanel devices={devices} snapshot={snapshot} project={project} analysis={analysis} onToggle={toggleInput} /> : null}
        </div>
      </div>
    </div>
  )
}
