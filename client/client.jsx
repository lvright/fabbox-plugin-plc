import React from 'react'
import { PlcWorkbench } from './workbench.jsx'
import { STYLE } from './styles.js'

const PLUGIN_ID = 'fabbox-plc'
const STYLE_ID = 'fabbox-plc-style'

/**
 * 客户端半部：只注册右侧预览 provider，不注册左侧菜单或整页。
 * .plc 文件由宿主预览服务识别为 plc kind，点击交付物即可进入工作台。
 */
function apply(ctx) {
  const disposers = []
  let style = document.getElementById(STYLE_ID)
  if (!style) {
    style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = STYLE
    document.head.appendChild(style)
  }
  disposers.push(() => {
    try {
      if (style && style.parentNode) style.parentNode.removeChild(style)
    } catch {
      // 样式节点可能已被宿主清理。
    }
  })

  const preview = ctx && ctx.preview
  if (preview && typeof preview.register === 'function') {
    disposers.push(preview.register({
      id: 'plc-workbench',
      title: 'PLC 工作台',
      kinds: ['plc'],
      order: 20,
      render: (document, context) => <PlcWorkbench document={document} context={context} />,
    }))
  }

  if (ctx && ctx.locale && typeof ctx.locale.register === 'function') {
    try {
      ctx.locale.register(PLUGIN_ID, {
        zh: {
          workbench: 'PLC 工作台',
          offline: '离线扫描仿真',
          ladder: '梯形图',
          simulate: '仿真',
          monitor: '监视',
          info: '说明',
        },
        en: {
          workbench: 'PLC Workbench',
          offline: 'Offline scan simulation',
          ladder: 'Ladder',
          simulate: 'Simulate',
          monitor: 'Monitor',
          info: 'Info',
        },
      })
    } catch {
      // 文案不是关键路径。
    }
  }

  return () => {
    for (const dispose of disposers) {
      try {
        if (typeof dispose === 'function') dispose()
      } catch {
        // 卸载单个资源失败不应阻塞其他清理。
      }
    }
  }
}

function PluginIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="9" y="9" width="6" height="6" rx="1" />
      <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M18 9h4M2 15h4M18 15h4" />
    </svg>
  )
}

export { apply, PluginIcon }
export default { apply }
