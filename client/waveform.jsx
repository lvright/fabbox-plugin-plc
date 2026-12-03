import React, { useEffect, useRef, useState } from 'react'

const TOP_PAD = 36
const BOTTOM_PAD = 26
const RIGHT_PAD = 12

function useWidth(ref) {
  const [width, setWidth] = useState(560)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => setWidth(Math.max(240, element.getBoundingClientRect().width))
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

function formatTime(timeMs) {
  if (timeMs >= 1000) {
    const seconds = timeMs / 1000
    return (seconds >= 10 ? seconds.toFixed(0) : seconds.toFixed(1)) + 's'
  }
  return Math.round(timeMs) + 'ms'
}

function signalIntervals(points, durationMs) {
  const sorted = points
    .filter((point) => Number.isFinite(point.t) && point.t >= 0)
    .slice()
    .sort((a, b) => a.t - b.t)
  let level = sorted.length > 0 && sorted[0].t === 0 ? sorted[0].v === true : false
  let openedAt = level ? 0 : null
  const intervals = []
  for (const point of sorted) {
    if (point.t <= 0) continue
    const next = point.v === true
    if (next === level) continue
    if (level && openedAt !== null) intervals.push([openedAt, point.t])
    level = next
    openedAt = level ? point.t : null
  }
  if (level && openedAt !== null) intervals.push([openedAt, durationMs])
  return intervals
}

/**
 * 数字量时序图：用方形脉冲表示 ON 区间，跳变沿只画在外侧，不做整高虚线。
 * 宽度由容器实测，viewBox 与 CSS 宽度一致，因此文字与线条都不会被整体缩放。
 */
export function Waveform({ transitions, watch, durationMs, events, assertions, deviceMap, compact }) {
  const wrapRef = useRef(null)
  const width = useWidth(wrapRef)
  const rows = (watch || []).filter((address) => Array.isArray(transitions && transitions[address]) && transitions[address].length > 0)
  const labelWidth = compact ? 64 : 104
  const rowHeight = compact ? 26 : 30
  const chartLeft = labelWidth + 8
  const chartRight = width - RIGHT_PAD
  const chartWidth = Math.max(80, chartRight - chartLeft)
  const height = TOP_PAD + Math.max(1, rows.length) * rowHeight + BOTTOM_PAD
  const chartBottom = TOP_PAD + Math.max(1, rows.length) * rowHeight
  const pointX = (timeMs) => chartLeft + Math.max(0, Math.min(1, timeMs / Math.max(1, durationMs))) * chartWidth
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(durationMs * ratio))
  if (!rows.length) {
    return (
      <div ref={wrapRef} className="fplc-empty">
        <div className="fplc-empty-icon">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M3 12h4l2-6 4 12 2-6h6" />
          </svg>
        </div>
        <strong>没有可绘制的数字量</strong>
        <span>在上方选择 X/Y/M/T/C 位，运行时序后会显示跳变。</span>
      </div>
    )
  }
  return (
    <div ref={wrapRef} className="fplc-wave-wrap">
      <svg className="fplc-wave" viewBox={'0 0 ' + width + ' ' + height} role="img" aria-label="PLC 数字量时序图">
        <rect className="fplc-wave-label-zone" x="0" y={TOP_PAD} width={labelWidth} height={chartBottom - TOP_PAD} />

        {assertions && assertions.length ? assertions.map((assertion, index) => {
          const x = pointX(assertion.atMs)
          const status = assertion.status || 'pending'
          return (
            <g key={'assert' + index}>
              <title>{'断言 ' + assertion.atMs + ' ms · ' + assertion.device + ' ' + assertion.op + ' ' + assertion.value + ' · ' + (status === 'pass' ? '通过' : status === 'fail' ? '失败' : status === 'missed' ? '未到时刻' : '待运行')}</title>
              <rect className={'fplc-wave-assert is-' + status} x={x - 3} y={TOP_PAD - 23} width="6" height="6" rx="2" />
            </g>
          )
        }) : null}

        {events && events.length ? events.map((event, index) => {
          const x = pointX(event.atMs)
          const device = deviceMap && deviceMap.get(event.device)
          return (
            <g key={'event' + index}>
              <title>{(event.atMs / 1000).toFixed(2) + ' s · ' + event.device + ' = ' + (typeof event.value === 'boolean' ? (event.value ? 'ON' : 'OFF') : event.value) + (device ? ' · ' + device.name : '')}</title>
              <line className="fplc-wave-event" x1={x} y1={TOP_PAD - 11} x2={x} y2={TOP_PAD - 4} />
            </g>
          )
        }) : null}

        {ticks.map((tick, index) => {
          const x = pointX(tick)
          return (
            <g key={'tick' + index}>
              <line className="fplc-wave-grid" x1={x} y1={TOP_PAD} x2={x} y2={chartBottom} />
              <text className="fplc-wave-axis" x={x} y={height - 7} textAnchor={index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'middle'}>{formatTime(tick)}</text>
            </g>
          )
        })}
        <line className="fplc-wave-axis-rule" x1={chartLeft} y1={chartBottom} x2={chartRight} y2={chartBottom} />
        <line className="fplc-wave-label-rule" x1={labelWidth} y1={TOP_PAD} x2={labelWidth} y2={chartBottom} />

        {rows.map((address, rowIndex) => {
          const points = transitions[address] || []
          const device = deviceMap && deviceMap.get(address)
          const top = TOP_PAD + rowIndex * rowHeight
          const baseline = top + rowHeight - 8
          const high = baseline - 9
          const intervals = signalIntervals(points, durationMs)
          return (
            <g key={address}>
              <line className="fplc-wave-row" x1={chartLeft} y1={baseline} x2={chartRight} y2={baseline} />
              <text className="fplc-wave-label" x="6" y={top + 14}>{address}</text>
              {!compact && device ? <text className="fplc-wave-name" x="6" y={top + 26}>{device.name && device.name !== address ? (device.name.length > 9 ? device.name.slice(0, 9) : device.name) : ''}</text> : null}
              {intervals.map(([start, end], index) => {
                const x1 = pointX(start)
                const x2 = pointX(end)
                return (
                  <g key={address + '-' + index}>
                    <line className="fplc-wave-high" x1={x1} y1={high} x2={x2} y2={high} />
                    {start > 0 ? <line className="fplc-wave-edge" x1={x1} y1={baseline} x2={x1} y2={high} /> : null}
                    {end < durationMs ? <line className="fplc-wave-edge" x1={x2} y1={baseline} x2={x2} y2={high} /> : null}
                  </g>
                )
              })}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
