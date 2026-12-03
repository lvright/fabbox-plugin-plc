import React, { useEffect, useMemo, useRef, useState } from 'react'
import engine from '../host/engine.js'

const { evaluateCondition, readBool, readNumber } = engine

const CONTACT_W = 56
const COMPARE_W = 112
const LEAF_H = 50
const SERIES_GAP = 10
const PARALLEL_GAP = 8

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

function shiftLayout(layout, dx, dy) {
  return {
    w: layout.w,
    h: layout.h,
    node: layout.node,
    ports: {
      inX: layout.ports.inX + dx,
      inY: layout.ports.inY + dy,
      outX: layout.ports.outX + dx,
      outY: layout.ports.outY + dy,
    },
    symbols: layout.symbols.map((symbol) => ({ ...symbol, x: symbol.x + dx, y: symbol.y + dy })),
    wires: layout.wires.map((wire) => ({
      node: wire.node,
      points: wire.points.map(([x, y]) => [x + dx, y + dy]),
    })),
  }
}

function layoutContact(node) {
  const centerY = LEAF_H / 2
  return {
    w: CONTACT_W,
    h: LEAF_H,
    node,
    ports: { inX: 0, inY: centerY, outX: CONTACT_W, outY: centerY },
    symbols: [{ kind: 'contact', node, x: 0, y: 0, w: CONTACT_W, h: LEAF_H }],
    wires: [
      { node, points: [[0, centerY], [17, centerY]] },
      { node, points: [[39, centerY], [CONTACT_W, centerY]] },
    ],
  }
}

function layoutCompare(node) {
  const centerY = LEAF_H / 2
  return {
    w: COMPARE_W,
    h: LEAF_H,
    node,
    ports: { inX: 0, inY: centerY, outX: COMPARE_W, outY: centerY },
    symbols: [{ kind: 'compare', node, x: 0, y: 0, w: COMPARE_W, h: LEAF_H }],
    wires: [
      { node, points: [[0, centerY], [3, centerY]] },
      { node, points: [[COMPARE_W - 3, centerY], [COMPARE_W, centerY]] },
    ],
  }
}

function layoutConstant(node, value) {
  const centerY = LEAF_H / 2
  return {
    w: 42,
    h: LEAF_H,
    node,
    ports: { inX: 0, inY: centerY, outX: 42, outY: centerY },
    symbols: [{ kind: 'constant', node, value, x: 0, y: 0, w: 42, h: LEAF_H }],
    wires: [{ node, points: [[0, centerY], [42, centerY]] }],
  }
}

function layoutCondition(node) {
  if (!node) return layoutConstant({ type: 'always' }, 'TRUE')
  if (node.type === 'contact') return layoutContact(node)
  if (node.type === 'compare') return layoutCompare(node)
  if (node.type === 'always' || node.type === 'never') return layoutConstant(node, node.type === 'always' ? 'TRUE' : 'FALSE')
  if (node.type === 'and') {
    const children = node.items.map(layoutCondition)
    const width = children.reduce((sum, child) => sum + child.w, 0) + SERIES_GAP * Math.max(0, children.length - 1)
    const height = Math.max(LEAF_H, ...children.map((child) => child.h))
    const symbols = []
    const wires = []
    const placed = []
    let cursor = 0
    children.forEach((child, index) => {
      const y = Math.round((height - child.h) / 2)
      const shifted = shiftLayout(child, cursor, y)
      placed.push(shifted)
      symbols.push(...shifted.symbols)
      wires.push(...shifted.wires)
      if (index > 0) {
        const previous = placed[index - 1]
        const midX = (previous.ports.outX + shifted.ports.inX) / 2
        wires.push({
          node: child.node,
          points: [[previous.ports.outX, previous.ports.outY], [midX, previous.ports.outY], [midX, shifted.ports.inY], [shifted.ports.inX, shifted.ports.inY]],
        })
      }
      cursor += child.w + SERIES_GAP
    })
    return {
      w: width,
      h: height,
      node,
      ports: { inX: placed[0].ports.inX, inY: placed[0].ports.inY, outX: placed[placed.length - 1].ports.outX, outY: placed[placed.length - 1].ports.outY },
      symbols,
      wires,
    }
  }
  if (node.type === 'or') {
    const children = node.items.map(layoutCondition)
    const width = Math.max(...children.map((child) => child.w)) + 20
    const height = children.reduce((sum, child) => sum + child.h, 0) + PARALLEL_GAP * Math.max(0, children.length - 1)
    const symbols = []
    const wires = []
    const placed = []
    let cursor = 0
    const center = height / 2
    children.forEach((child) => {
      const shifted = shiftLayout(child, 10, cursor)
      placed.push(shifted)
      symbols.push(...shifted.symbols)
      wires.push(...shifted.wires)
      const y = shifted.ports.inY
      wires.push({ node: child.node, points: [[0, y], [shifted.ports.inX, y]] })
      wires.push({ node: child.node, points: [[shifted.ports.outX, y], [width, y]] })
      cursor += child.h + PARALLEL_GAP
    })
    const firstY = placed[0].ports.inY
    const lastY = placed[placed.length - 1].ports.inY
    wires.push({ node, points: [[0, firstY], [0, lastY]] })
    wires.push({ node, points: [[width, firstY], [width, lastY]] })
    return {
      w: width,
      h: height,
      node,
      ports: { inX: 0, inY: center, outX: width, outY: center },
      symbols,
      wires,
    }
  }
  return layoutConstant({ type: 'never' }, 'FALSE')
}

function layoutOutput(output, deviceMap) {
  const device = deviceMap.get(output.device)
  if (output.type === 'ton' || output.type === 'tof' || output.type === 'ctu') {
    return { output, device, w: 152, h: 60, symbols: [{ kind: 'block', output, x: 0, y: 0, w: 152, h: 60 }], ports: { inX: 0, inY: 30, outX: 152, outY: 30 } }
  }
  if (output.type === 'move' || output.type === 'add' || output.type === 'sub') {
    return { output, device, w: 142, h: 54, symbols: [{ kind: 'block', output, x: 0, y: 0, w: 142, h: 54 }], ports: { inX: 0, inY: 27, outX: 142, outY: 27 } }
  }
  return { output, device, w: 112, h: 40, symbols: [{ kind: 'coil', output, x: 0, y: 0, w: 112, h: 40 }], ports: { inX: 77, inY: 20, outX: 103, outY: 20 } }
}

function outputIsLive(output, runtime) {
  if (!runtime) return false
  try {
    if (output.type === 'coil' || output.type === 'set' || output.type === 'reset') return readBool(runtime, output.device)
    if (output.type === 'ton' || output.type === 'tof' || output.type === 'ctu') return readBool(runtime, output.device)
    return false
  } catch {
    return false
  }
}

function layoutRung(rung, deviceMap, geometry) {
  const condition = layoutCondition(rung.condition)
  const outputs = rung.outputs.map((output) => layoutOutput(output, deviceMap))
  const gap = 8
  const outputsHeight = outputs.reduce((sum, output) => sum + output.h, 0) + gap * Math.max(0, outputs.length - 1)
  const height = Math.max(condition.h, outputsHeight, 44) + 10
  const conditionY = Math.round((height - condition.h) / 2)
  const conditionLayout = shiftLayout(condition, 12, conditionY)
  const width = geometry.width || 520
  const rightPad = Math.max(28, Math.round(width * 0.16))
  const maxOutputWidth = Math.max(112, ...outputs.map((output) => output.w))
  const outputsTop = Math.round((height - outputsHeight) / 2)
  const outputLayouts = []
  let cursorY = outputsTop
  for (const output of outputs) {
    outputLayouts.push({ ...output, x: width - output.w - rightPad, y: cursorY })
    cursorY += output.h + gap
  }
  const wires = conditionLayout.wires.slice()
  const junctionX = width - maxOutputWidth - rightPad - 14
  wires.push({ node: rung.condition, points: [[2, conditionLayout.ports.inY], [conditionLayout.ports.inX, conditionLayout.ports.inY]] })
  wires.push({ node: rung.condition, points: [[conditionLayout.ports.outX, conditionLayout.ports.outY], [junctionX, conditionLayout.ports.outY]] })
  for (const output of outputLayouts) {
    const inputY = output.y + output.ports.inY
    wires.push({ node: rung.condition, points: [[junctionX, conditionLayout.ports.outY], [junctionX, inputY], [output.x + output.ports.inX, inputY]] })
    wires.push({ node: rung.condition, points: [[output.x + output.ports.outX, inputY], [width - 3, inputY]] })
  }
  const bayX = width - Math.max(152, maxOutputWidth) - rightPad - 12
  return { w: width, h: height, bayX, condition: conditionLayout, outputs: outputLayouts, wires }
}

function Wire({ wire, runtime }) {
  let live = false
  try {
    live = Boolean(runtime && wire.node && evaluateCondition(wire.node, runtime))
  } catch {
    live = false
  }
  return <polyline className={'fplc-wire' + (live ? ' is-live' : '')} points={wire.points.map(([x, y]) => x + ',' + y).join(' ')} />
}

function ContactSymbol({ symbol, runtime, device }) {
  const node = symbol.node
  let closed = false
  try {
    closed = Boolean(runtime && evaluateCondition(node, runtime))
  } catch {
    closed = false
  }
  const x = symbol.x
  const y = symbol.y
  const centerY = y + 25
  const barLeft = x + 17
  const barRight = x + 39
  const barTop = centerY - 9
  const barBottom = centerY + 9
  const name = device && device.name && device.name !== node.device ? device.name : ''
  return (
    <g>
      <line className={'fplc-contact-bar' + (closed ? ' is-live' : '')} x1={barLeft} y1={barTop} x2={barLeft} y2={barBottom} />
      <line className={'fplc-contact-bar' + (closed ? ' is-live' : '')} x1={barRight} y1={barTop} x2={barRight} y2={barBottom} />
      {node.mode === 'NC' ? <line className="fplc-contact-slash" x1={barLeft - 2} y1={barBottom + 2} x2={barRight + 2} y2={barTop - 2} /> : null}
      {node.mode === 'NO' && closed ? <line className="fplc-contact-bridge" x1={barLeft} y1={centerY} x2={barRight} y2={centerY} /> : null}
      <text className={'fplc-device' + (closed ? ' is-live' : '')} x={x + 28} y={y + 13} textAnchor="middle">{node.device}</text>
      {name ? <text className="fplc-device-name" x={x + 28} y={y + 46} textAnchor="middle">{name.length > 8 ? name.slice(0, 8) : name}</text> : null}
    </g>
  )
}

function CompareSymbol({ symbol, runtime, device }) {
  const node = symbol.node
  let live = false
  try {
    live = Boolean(runtime && evaluateCondition(node, runtime))
  } catch {
    live = false
  }
  const x = symbol.x + 2
  const y = symbol.y + 15
  const w = symbol.w - 4
  const h = 20
  const right = node.rightKind === 'device' ? node.right : String(node.right)
  const name = device && device.name && device.name !== node.device ? device.name : ''
  return (
    <g>
      <rect className={'fplc-compare-box' + (live ? ' is-live' : '')} x={x} y={y} width={w} height={h} rx={4} />
      <text className={'fplc-compare-text' + (live ? ' is-live' : '')} x={x + 6} y={y + 14}>{node.left + ' ' + node.op + ' ' + right}</text>
      {name ? <text className="fplc-device-name" x={symbol.x + symbol.w / 2} y={symbol.y + 46} textAnchor="middle">{name.length > 10 ? name.slice(0, 10) : name}</text> : null}
    </g>
  )
}

function ConstantSymbol({ symbol }) {
  return (
    <g>
      <rect className="fplc-compare-box" x={symbol.x + 4} y={symbol.y + 18} width={symbol.w - 8} height={14} rx={3} />
      <text className="fplc-constant" x={symbol.x + symbol.w / 2} y={symbol.y + 28} textAnchor="middle">{symbol.value}</text>
    </g>
  )
}

function CoilSymbol({ output, device, x, y, w, h, runtime }) {
  const live = outputIsLive(output, runtime)
  const centerY = y + h / 2
  const glyphX = x + w - 20
  const name = device && device.name && device.name !== output.device ? device.name : ''
  return (
    <g>
      <circle className={'fplc-block-led' + (live ? ' is-live' : '')} cx={x + 5} cy={centerY - 6} r={1.9} />
      <rect className="fplc-coil-gap" x={glyphX - 15} y={centerY - 5} width={26} height={10} rx={1} />
      <path className={'fplc-coil' + (live ? ' is-live' : '')} d={'M ' + (glyphX - 6) + ' ' + (centerY - 8) + ' C ' + (glyphX - 15) + ' ' + (centerY - 8) + ', ' + (glyphX - 15) + ' ' + (centerY + 8) + ', ' + (glyphX - 6) + ' ' + (centerY + 8)} />
      <path className={'fplc-coil' + (live ? ' is-live' : '')} d={'M ' + (glyphX + 2) + ' ' + (centerY - 8) + ' C ' + (glyphX + 11) + ' ' + (centerY - 8) + ', ' + (glyphX + 11) + ' ' + (centerY + 8) + ', ' + (glyphX + 2) + ' ' + (centerY + 8)} />
      {output.type === 'set' ? <text className={'fplc-coil-mark' + (live ? ' is-live' : '')} x={glyphX - 2} y={centerY - 10} textAnchor="middle">S</text> : null}
      {output.type === 'reset' ? <text className={'fplc-coil-mark' + (live ? ' is-live' : '')} x={glyphX - 2} y={centerY - 10} textAnchor="middle">R</text> : null}
      <text className={'fplc-coil-label' + (live ? ' is-live' : '')} x={x + 12} y={centerY - 5}>{output.device}</text>
      {name ? <text className="fplc-coil-name" x={x + 12} y={centerY + 14}>{name.length > 9 ? name.slice(0, 9) : name}</text> : null}
    </g>
  )
}

function blockTitle(output) {
  if (output.type === 'ton' || output.type === 'tof') return output.device
  if (output.type === 'ctu') return output.device
  return output.device
}

function blockKind(output) {
  if (output.type === 'ton') return 'TON'
  if (output.type === 'tof') return 'TOF'
  if (output.type === 'ctu') return 'CTU'
  if (output.type === 'move') return 'MOVE'
  if (output.type === 'add') return 'ADD'
  if (output.type === 'sub') return 'SUB'
  return ''
}

function blockSub(output, runtime) {
  if (output.type === 'ton' || output.type === 'tof') return 'PT ' + output.presetMs + ' ms'
  if (output.type === 'ctu') {
    let current = ''
    try { current = runtime ? ' · ' + readNumber(runtime, output.device) : '' } catch { current = '' }
    return 'PV ' + output.preset + current
  }
  if (output.type === 'move') return '← ' + (output.value.kind === 'device' ? output.value.value : output.value.value)
  if (output.type === 'add') return '+ ' + (output.value.kind === 'device' ? output.value.value : output.value.value)
  if (output.type === 'sub') return '− ' + (output.value.kind === 'device' ? output.value.value : output.value.value)
  return ''
}

function BlockSymbol({ output, device, x, y, w, h, runtime }) {
  const live = outputIsLive(output, runtime)
  const name = device && device.name && device.name !== output.device ? device.name : ''
  const headerH = 20
  return (
    <g>
      <rect className={'fplc-block-body' + (live ? ' is-live' : '')} x={x + 1} y={y + 2} width={w - 2} height={h - 4} rx={5} />
      <path className={'fplc-block-head' + (live ? ' is-live' : '')} d={'M ' + (x + 1) + ' ' + (y + 7) + ' Q ' + (x + 1) + ' ' + (y + 2) + ' ' + (x + 6) + ' ' + (y + 2) + ' H ' + (x + w - 6) + ' Q ' + (x + w - 1) + ' ' + (y + 2) + ' ' + (x + w - 1) + ' ' + (y + 7) + ' V ' + (y + headerH) + ' H ' + (x + 1) + ' Z'} />
      <text className={'fplc-block-title' + (live ? ' is-live' : '')} x={x + 8} y={y + 14}>{blockTitle(output)}</text>
      <text className="fplc-block-kind" x={x + w - 8} y={y + 14} textAnchor="end">{blockKind(output)}</text>
      <circle className={'fplc-block-led' + (live ? ' is-live' : '')} cx={x + w - 9} cy={y + 27} r={1.9} />
      <text className="fplc-block-sub" x={x + 8} y={y + 33}>{blockSub(output, runtime)}</text>
      {name ? <text className="fplc-block-name" x={x + 8} y={y + h - 10}>{name.length > 12 ? name.slice(0, 12) : name}</text> : null}
    </g>
  )
}

function Rung({ rung, index, deviceMap, runtime, geometry }) {
  const layout = useMemo(() => layoutRung(rung, deviceMap, geometry), [rung, deviceMap, geometry])
  let conditionLive = false
  try {
    conditionLive = Boolean(runtime && evaluateCondition(rung.condition, runtime))
  } catch {
    conditionLive = false
  }
  return (
    <div className={'fplc-rung' + (conditionLive ? ' is-live' : '')}>
      <div className="fplc-rung-head">
        <span className="fplc-rung-no">{String(index + 1).padStart(2, '0')}</span>
        <span className="fplc-rung-comment">{rung.comment || '未命名逻辑'}</span>
        <span className="fplc-rung-chip"><span className="fplc-rung-live-dot" />{conditionLive ? '导通' : '断开'}</span>
      </div>
      <div className="fplc-rung-canvas">
        <svg className="fplc-svg" viewBox={'0 0 ' + layout.w + ' ' + layout.h} role="img" aria-label={'Rung ' + rung.id + ' ' + (rung.comment || '')}>
          {layout.bayX > 0 ? <rect className="fplc-output-bay" x={layout.bayX} y={2} width={Math.max(0, layout.w - layout.bayX - 3)} height={layout.h - 4} rx={4} /> : null}
          {layout.bayX > 0 ? <line className="fplc-output-bay-rule" x1={layout.bayX} y1={4} x2={layout.bayX} y2={layout.h - 4} /> : null}
          <line className="fplc-rail" x1={2} y1={5} x2={2} y2={layout.h - 5} />
          <line className="fplc-rail" x1={layout.w - 3} y1={5} x2={layout.w - 3} y2={layout.h - 5} />
          {layout.wires.map((wire, wireIndex) => <Wire key={'w' + wireIndex} wire={wire} runtime={runtime} />)}
          {layout.condition.symbols.map((symbol, symbolIndex) => {
            if (symbol.kind === 'contact') return <ContactSymbol key={'c' + symbolIndex} symbol={symbol} runtime={runtime} device={deviceMap.get(symbol.node.device)} />
            if (symbol.kind === 'compare') return <CompareSymbol key={'m' + symbolIndex} symbol={symbol} runtime={runtime} device={deviceMap.get(symbol.node.left)} />
            return <ConstantSymbol key={'k' + symbolIndex} symbol={symbol} />
          })}
          {layout.outputs.map((output, outputIndex) => (
            <g key={'o' + outputIndex} transform={'translate(' + output.x + ' ' + output.y + ')'}>
              {output.symbols.map((symbol) => (
                symbol.kind === 'coil'
                  ? <CoilSymbol key="coil" output={output.output} device={output.device} x={0} y={0} w={output.w} h={output.h} runtime={runtime} />
                  : <BlockSymbol key="block" output={output.output} device={output.device} x={0} y={0} w={output.w} h={output.h} runtime={runtime} />
              ))}
            </g>
          ))}
        </svg>
      </div>
    </div>
  )
}

export function LadderView({ project, deviceMap, runtime }) {
  const programRef = useRef(null)
  const measured = useElementWidth(programRef)
  const available = measured > 0 ? Math.max(320, measured - 12) : 560
  const rungs = project && Array.isArray(project.rungs) ? project.rungs : []
  const geometry = useMemo(() => {
    if (!rungs.length) return { conditionWidth: 0, width: available }
    let conditionWidth = 0
    let maxOutputWidth = 112
    for (const rung of rungs) {
      conditionWidth = Math.max(conditionWidth, layoutCondition(rung.condition).w)
      for (const output of rung.outputs) maxOutputWidth = Math.max(maxOutputWidth, layoutOutput(output, deviceMap).w)
    }
    const rightPad = Math.max(28, Math.round(available * 0.16))
    const minimum = 12 + conditionWidth + 28 + maxOutputWidth + rightPad
    return { conditionWidth, width: Math.max(available, minimum) }
  }, [rungs, deviceMap, available])
  if (!rungs.length) {
    return (
      <div className="fplc-content">
        <div className="fplc-empty">
          <div className="fplc-empty-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 6h18M3 12h18M3 18h18" /></svg></div>
          <strong>还没有梯形图</strong>
          <span>在对话中让 Agent 用 <code>plc_generate</code> 写入 rung，或补充 IO 与动作顺序后重新生成。</span>
        </div>
      </div>
    )
  }
  return (
    <div className="fplc-content">
      <section className="fplc-program" ref={programRef}>
        <div className="fplc-program-head">
          <span className="fplc-program-title"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 6h18M3 12h18M3 18h18" /></svg>程序列表</span>
          <span className="fplc-program-meta"><b>{rungs.length}</b> 条 rung · <b>{project.scanMs}</b> ms 扫描</span>
        </div>
        {rungs.map((rung, index) => <Rung key={rung.id} rung={rung} index={index} deviceMap={deviceMap} runtime={runtime} geometry={geometry} />)}
      </section>
    </div>
  )
}
