# fabbox-plc · PLC 编程与离线仿真

对话式 PLC 编程插件：先澄清控制器、IO、动作顺序与安全联锁，再生成梯形图项目，
在右侧「PLC 工作台」里看梯形图、切换 X 输入、运行场景并核对断言；同时导出
`.st` / `.il` / IO `.csv` / 说明 `.md`。

**没有左侧菜单入口**：不注册 `sidebar.panellist` 或 `main`。插件只注册右侧预览
provider（`plc` kind）与五个 Agent 工具，入口是对话与 `.plc` 交付物。

## 安装与启用

插件在 `plugins/fabbox/fabbox-plc/`，属于宿主 + 客户端第一方插件：

```bash
pnpm run plugins:sync     # 同步到 .fabbox-dsh-runtime/home/plugins/fabbox-plc
```

重启 Fabbox（或彻底退出后重开）使宿主工具与客户端 bundle 重新加载。也可以
设置 → 插件 → 添加插件 → **本地文件夹**，选择该目录并设为全局作用域。
首次载入后插件默认启用；没有 npm 依赖、没有 Python、没有外部进程。

## 使用流程

1. **澄清**：对话里提出 PLC 需求后，Agent 先调用 `plc_clarify`，再用
   `ask_user_question` 只问 2–4 个关键项。需求缺少控制器、IO、动作顺序或
   安全/联锁时，插件不会直接猜。
2. **生成**：确认后调用 `plc_generate`。工具先校验，有错误不落盘；成功后
   写入 `.plc` 项目与 `.st` / `.il` / `.io.csv` / `.md`。
3. **仿真**：调用 `plc_simulate` 跑项目里的场景，返回断言与最终状态，并写
   `.simulation.md`。
4. **查看**：Agent 用 `present` 展示交付物；点击 `.plc` 文件即可在右侧打开
   PLC 工作台。

对话里的最小请求示例：

> 用 FX5U 做一条输送线：X0 启动、X1 停止、X2 光电、X3 安全回路常闭，
> Y0 输送电机、Y1 满料报警；启动自锁，光电后延时 1 s 计数，满 3 件报警。
> 先告诉我还缺哪些信息。

## 右侧 PLC 工作台

`.plc` 是 Fabbox 自己的 JSON 项目格式（`fabbox-plc/v1`）。宿主预览服务把它读成
`plc` kind，插件注册的 provider 负责渲染，**不执行项目内容**。

| 页签 | 内容 |
| --- | --- |
| 梯形图 | 触点、并联/串联、比较、线圈、SET/RESET、TON/TOF/CTU、MOVE/ADD/SUB；运行中按导通状态着色 |
| 仿真 | 断言列表、结束时状态、数字量时序图（跳变点绘制）、场景事件 |
| 监视 | IO 与内部软元件表：BOOL / INT / TON-TOF / CTU 当前值、预设、X 输入强制 |
| 说明 | 项目元数据、假设、待确认、校验提示、能力边界与只读源码 |

顶部运行条支持运行/暂停、单步、复位、场景选择、0.5×–4× 速度和断言计数。
X 输入在输入条或监视表里切换；Y/M/T/C/D 由扫描逻辑写入。

响应式布局：

- **≥ 760px**：程序区 + 224px 现场信号侧栏（IO、计时/计数、数据寄存器）；
- **560–759px**：单列工作区，顶部信号条横向滚动；
- **< 560px**：紧凑头部与单行控制条，页签保持可见，监视表自动隐藏“类型/预设”列；
  梯形图按画布等比缩放，不出现逐 rung 横向滚动条。

右侧预览和「在独立窗口打开」的预览窗口都会挂载客户端插件运行时，PLC provider 在两种窗口里都可用。

预览是**离线扫描级仿真**：固定 `scanMs` 推进，不连接真实 PLC，不模拟扫描抖动、
中断、硬件诊断、通信、运动控制与安全回路。

## 项目格式

```json
{
  "schema": "fabbox-plc/v1",
  "name": "输送线控制",
  "controller": { "vendor": "mitsubishi", "model": "FX5U-32MT/ES" },
  "scanMs": 20,
  "io": [
    { "address": "X0", "name": "启动按钮", "direction": "input" },
    { "address": "X1", "name": "停止按钮", "direction": "input", "comment": "常开" },
    { "address": "Y0", "name": "输送电机", "direction": "output" }
  ],
  "tags": [
    { "address": "M0", "name": "系统运行", "type": "bool" },
    { "address": "T0", "name": "启动延时", "type": "timer", "presetMs": 3000 },
    { "address": "C0", "name": "工件计数", "type": "counter", "preset": 3 }
  ],
  "rungs": [
    {
      "id": "R001",
      "comment": "启动自锁",
      "conditions": {
        "type": "and",
        "items": [
          { "type": "or", "items": [{ "type": "contact", "device": "X0" }, { "type": "contact", "device": "M0" }] },
          { "type": "contact", "device": "X1", "mode": "NC" }
        ]
      },
      "outputs": [{ "type": "coil", "device": "M0" }]
    }
  ],
  "scenarios": [
    {
      "id": "start",
      "name": "启动保持",
      "durationMs": 2000,
      "events": [{ "atMs": 100, "device": "X0", "value": true }],
      "expect": [{ "atMs": 500, "device": "M0", "value": true }]
    }
  ],
  "assumptions": ["X1 按常开按钮接线"],
  "openQuestions": ["急停回路是否由安全继电器独立实现？"]
}
```

### 条件树

| 类型 | 写法 |
| --- | --- |
| 常开/常闭触点 | `{ "type": "contact", "device": "X0", "mode": "NO" }` / `mode: "NC"`；字符串 `"X0"` 是常开简写 |
| 比较 | `{ "type": "compare", "left": "D0", "op": ">=", "right": 10 }`；左/右值可为 D/T/C 当前值 |
| 串联 / 并联 | `{ "type": "and", "items": [...] }` / `{ "type": "or", "items": [...] }` |
| 取反 | `{ "type": "not", "item": ... }`，引擎会归一化为反相触点/比较或 De Morgan |
| 常真/常假 | `{ "type": "always" }` / `{ "type": "never" }` |

### 输出

| 类型 | 语义 |
| --- | --- |
| `coil` | 普通线圈，每个扫描周期跟随条件 |
| `set` / `reset` | 条件为真时置位/复位，保持到下一次写 |
| `ton` | 通电延时：条件真累计 `scanMs`，到 `presetMs` 后 Q=ON；条件假清零 |
| `tof` | 断电延时：条件真立即 Q=ON；条件假累计到 `presetMs` 后 Q=OFF |
| `ctu` | 条件上升沿递增；`reset` 条件为真时清零；Q=COUNT ≥ preset |
| `move` | 条件真时把常数或 D 值写入 D |
| `add` / `sub` | 条件真时对该 D 累加/累减常数或 D 值 |

定时器/计数器可以在 `tags` 里声明预设，也可以由输出块的 `presetMs` / `preset`
直接定义；两处不一致时输出块优先并给出警告。`T`/`C` 触点读取 Q，比较读取
`elapsedMs` / 当前计数。

### 场景与断言

`scenarios[].events` 在 `atMs` 对应的扫描开始前写入软元件；`expect` 在扫描结束后
结算。断言支持 BOOL 的 `==` / `<>`，以及 D/T/C 的 `==`、`<>`、`>`、`>=`、`<`、`<=`。
断言的 `atMs` 之前不会提前判失败；场景结束仍未到达的断言标为「未到时刻」。

## Agent 工具

| 工具 | 作用 |
| --- | --- |
| `plc_clarify` | 生成澄清清单与可直接用于 `ask_user_question` 的 questions；不写文件 |
| `plc_generate` | 校验并创建/覆盖 `.plc`，同时导出 `.st` / `.il` / `.io.csv` / `.md` |
| `plc_validate` | 只读校验地址、类型、输出驱动、预设、场景/断言引用 |
| `plc_simulate` | 运行场景/自由仿真，返回断言、最终状态并写 `.simulation.md` |
| `plc_export` | 重新导出选定的 ST / IL / CSV / MD |

所有路径都限制在当前会话工作区；只读权限拒绝写入；覆盖已有 `.plc` 需要
`overwrite: true`。生成工具不会执行用户提供的脚本或命令。

## 程序文件边界

- `.plc` 是 Fabbox PLC 项目，供本插件预览与仿真；
- `.st` 是通用 IEC 61131-3 风格文本，`.il` 是三菱 FX 风格指令表参考；
- **没有生成 GX Works2/3、TIA Portal 或任何厂商原生工程**，也没有在目标 IDE
  中做导入/编译验证；下载真机前必须由 PLC 工程师复核，并按目标机型调整定时器
  基准、比较指令与软元件范围；
- 离线仿真通过不等于现场安全验收。急停、安全门、光栅与安全联锁必须由独立
  安全硬件或安全 PLC 实现，本程序只处理普通逻辑与联锁反馈。

## 验证

```bash
pnpm run verify:plc
```

验收脚本不启动 Electron、不调用模型，覆盖：项目校验、启动保持/停止复位、
计数与定时器、比较/MOVE/ADD/TOF、ST/IL/CSV/Markdown 导出、五个宿主工具、
路径穿越拒绝、只读拒绝、覆盖保护与客户端 bundle 注册（24 项）。

UI 截图可用宿主截图驱动：

```bash
FABBOX_UI_SHOTS=/tmp/plc-shots \
FABBOX_UI_SHOTS_PLC=1 \
FABBOX_UI_SHOTS_PLC_PATH=plc/conveyor/conveyor.plc \
pnpm run start:no-build
```

需要工作区里已有一个 `.plc` 文件；`FABBOX_UI_SHOTS_PLC_PATH` 是相对工作区的路径。
截图输出 `plc-ladder-light.png`、`plc-simulate-light.png`、`plc-monitor-light.png`、
`plc-info-light.png`、`plc-ladder-dark.png`、数字量时序的 `plc-waveform.png`，以及独立预览窗口的 `plc-popout.png`。

## 目录

```text
fabbox-plc/
├── plugin.json / package.json / README.md
├── host/
│   ├── index.js        # 五个工具、路径约束、交付物
│   ├── engine.js       # 归一化、校验、扫描引擎（宿主与浏览器共用）
│   ├── export.js       # ST / IL / CSV / Markdown
│   └── clarify.js      # 澄清清单与提问
├── client/
│   ├── client.jsx      # 预览 provider 注册（构建源）
│   ├── workbench.jsx   # 工作台
│   ├── ladder.jsx      # 梯形图 SVG
│   ├── waveform.jsx    # 数字量时序图
│   ├── styles.js       # 只消费宿主 token
│   └── index.js        # 构建产物，勿直接编辑
├── scripts/build-client.mjs
└── benchmark/
    ├── fixtures/conveyor.plc
    └── verify/verify-plc.mjs
```

修改 `client/*.jsx` 或 `host/engine.js` 后：

```bash
node plugins/fabbox/fabbox-plc/scripts/build-client.mjs
pnpm run plugins:sync
pnpm run verify:plc
```

## 已知限制

- 只支持梯形图作为源语言，导出 ST / IL；不支持 FBD/SFC 原生工程；
- 不支持中断、子程序、高速计数器、脉冲定位、模拟量滤波、PID 整定、通信与
  运动控制；这些应由目标 PLC 的专用指令/工程实现；
- 仿真按固定扫描周期推进，不建模真实扫描抖动与 I/O 刷新延迟；
- 安全逻辑仅为普通联锁反馈，不构成安全认证；
- 项目 JSON 可由 Agent 生成，也可手工编辑；手工编辑后请先运行 `plc_validate`。
