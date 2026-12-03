export const STYLE = `
.fplc-root{
  --fplc-panel:var(--surface);
  --fplc-canvas:var(--bg);
  --fplc-rail:color-mix(in srgb,var(--line-strong) 82%,transparent);
  --fplc-grid:color-mix(in srgb,var(--line) 62%,transparent);
  display:flex;flex-direction:column;height:100%;min-height:0;
  background:var(--fplc-canvas);color:var(--ink);
  font-family:var(--font-sans);font-size:13px;line-height:1.5;
  container-type:inline-size;
}
.fplc-root *{box-sizing:border-box}
.fplc-root :where(button,select,input){font-family:inherit;font-size:inherit;color:inherit}
.fplc-root :where(button){background:none;border:0;padding:0;margin:0;cursor:pointer}
.fplc-root :where(button:disabled){cursor:not-allowed;opacity:.42}
.fplc-root :focus-visible{outline:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 46%,transparent);border-radius:6px}
.fplc-root ::selection{background:color-mix(in srgb,var(--accent) 22%,transparent)}
.fplc-mono{font-family:var(--font-sans);font-variant-numeric:tabular-nums}
.fplc-grow{flex:1;min-width:0}
.fplc-dim{color:var(--ink-4)}
.fplc-muted{color:var(--ink-3)}

/* 顶部项目条 */
.fplc-head{display:flex;align-items:center;gap:10px;min-height:54px;padding:8px 14px;background:var(--fplc-panel);border-bottom:1px solid var(--line);flex:0 0 auto}
.fplc-emblem{display:flex;align-items:center;justify-content:center;width:32px;height:32px;flex:0 0 auto;border-radius:9px;border:1px solid color-mix(in srgb,var(--accent) 30%,var(--line));background:linear-gradient(145deg,var(--accent-soft),color-mix(in srgb,var(--accent-soft) 42%,var(--surface)));color:var(--accent-strong)}
.fplc-head-main{min-width:0;flex:1;display:flex;flex-direction:column;gap:2px}
.fplc-title-row{display:flex;align-items:center;gap:8px;min-width:0}
.fplc-name{margin:0;font-size:14.5px;font-weight:650;letter-spacing:-.015em;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.fplc-meta{display:flex;align-items:center;gap:10px;min-width:0;color:var(--ink-3);font-size:11.5px;white-space:nowrap;overflow:hidden}
.fplc-meta-item{display:inline-flex;align-items:center;gap:4px;min-width:0}
.fplc-meta-item svg{flex:0 0 auto;color:var(--ink-4)}
.fplc-meta-sep{width:1px;height:9px;background:var(--line);flex:0 0 auto}
.fplc-head-side{display:flex;align-items:center;gap:7px;flex:0 0 auto}
.fplc-offline{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 6px;border:1px solid color-mix(in srgb,var(--amber) 28%,transparent);border-radius:5px;background:var(--amber-soft);color:var(--amber);font-size:10.5px;font-weight:600;white-space:nowrap}
.fplc-status{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 7px;border-radius:5px;border:1px solid transparent;font-size:11px;font-weight:600;white-space:nowrap;flex:0 0 auto}
.fplc-status-dot{width:5px;height:5px;border-radius:50%;background:currentColor}
.fplc-status.is-ready{color:var(--ink-3);background:var(--surface-muted);border-color:var(--line)}
.fplc-status.is-running{color:var(--accent-strong);background:var(--accent-soft);border-color:color-mix(in srgb,var(--accent) 28%,transparent)}
.fplc-status.is-paused{color:var(--amber);background:var(--amber-soft);border-color:color-mix(in srgb,var(--amber) 28%,transparent)}
.fplc-status.is-done{color:var(--success);background:var(--success-soft);border-color:color-mix(in srgb,var(--success) 28%,transparent)}

/* 传输控制条 */
.fplc-deck{display:flex;align-items:center;gap:7px;min-height:44px;padding:6px 12px;background:var(--surface-muted);border-bottom:1px solid var(--line);flex:0 0 auto;flex-wrap:wrap}
.fplc-transport{display:flex;align-items:center;gap:5px;flex:0 0 auto}
.fplc-play{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 11px;border-radius:7px;background:var(--accent);color:var(--accent-ink);font-size:12px;font-weight:600;box-shadow:0 1px 2px color-mix(in srgb,var(--ink) 16%,transparent);transition:background-color 120ms ease,transform 120ms ease}
.fplc-play:hover:not(:disabled){background:var(--accent-strong)}
.fplc-play:active:not(:disabled){transform:translateY(.5px)}
.fplc-play.is-running{background:var(--amber);color:#fff}
.fplc-play.is-running:hover{background:color-mix(in srgb,var(--amber) 88%,#000)}
.fplc-seg{display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:7px;background:var(--surface);overflow:hidden;height:30px}
.fplc-seg .fplc-icon-btn{width:29px;height:28px;border-radius:0}
.fplc-seg .fplc-icon-btn + .fplc-icon-btn{border-left:1px solid var(--line)}
.fplc-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:6px;color:var(--ink-3);transition:background-color 120ms ease,color 120ms ease}
.fplc-icon-btn:hover:not(:disabled){background:var(--hover);color:var(--ink)}
.fplc-field{display:inline-flex;align-items:center;gap:5px;height:30px;flex:0 1 auto;min-width:0}
.fplc-field-label{font-size:11px;font-weight:600;letter-spacing:0;color:var(--ink-4);text-transform:none;white-space:nowrap}
.fplc-select{height:30px;max-width:186px;min-width:0;padding:0 24px 0 8px;border:1px solid var(--line);border-radius:7px;background:var(--surface);color:var(--ink-2);font-size:12px;appearance:none;background-image:linear-gradient(45deg,transparent 50%,var(--ink-4) 50%),linear-gradient(135deg,var(--ink-4) 50%,transparent 50%);background-position:calc(100% - 13px) 13px,calc(100% - 9px) 13px;background-size:4px 4px,4px 4px;background-repeat:no-repeat;transition:border-color 120ms ease,background-color 120ms ease}
.fplc-select:hover:not(:disabled){border-color:var(--line-strong);background-color:var(--hover)}
.fplc-select:disabled{opacity:.5}
.fplc-deck-spacer{flex:1 1 12px;min-width:2px}
.fplc-clock{display:flex;align-items:center;gap:6px;height:30px;padding:0 8px;border:1px solid var(--line);border-radius:7px;background:var(--surface);flex:0 0 auto}
.fplc-clock-time{display:inline-flex;align-items:baseline;gap:2px;font-family:var(--font-sans);font-variant-numeric:tabular-nums;font-weight:600;font-size:12.5px;color:var(--ink)}
.fplc-clock-time small{font-size:9px;font-weight:500;color:var(--ink-4);margin-left:1px}
.fplc-clock-meta{font-family:var(--font-sans);font-size:10.5px;color:var(--ink-4);font-variant-numeric:tabular-nums;white-space:nowrap}
.fplc-meter{display:flex;align-items:center;gap:7px;height:30px;padding:0 8px;border:1px solid var(--line);border-radius:7px;background:var(--surface);flex:0 0 auto;text-align:left;transition:border-color 120ms ease,background-color 120ms ease}
button.fplc-meter:hover:not(:disabled){border-color:var(--line-strong);background:var(--hover)}
.fplc-meter-copy{display:flex;align-items:baseline;gap:3px;font-size:11px;color:var(--ink-3);white-space:nowrap}
.fplc-meter-count{font-family:var(--font-sans);font-size:11.5px;font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums}
.fplc-meter-track{width:34px;height:3px;border-radius:999px;background:var(--line);overflow:hidden}
.fplc-meter-fill{display:block;height:100%;border-radius:999px;background:var(--success);transition:width 180ms cubic-bezier(.2,.7,.2,1)}
.fplc-meter.is-failed .fplc-meter-fill{background:var(--danger)}
.fplc-meter.is-pending .fplc-meter-fill{background:var(--ink-4)}

/* 页签 */

.fplc-tabs{display:flex;align-items:center;gap:14px;padding:0 12px;background:var(--fplc-panel);border-bottom:1px solid var(--line);flex:0 0 auto;min-height:37px}
.fplc-tabgroup{display:flex;align-items:stretch;gap:2px;padding:0;border:0;background:transparent;min-width:0;overflow-x:auto;scrollbar-width:none;-ms-overflow-style:none;-webkit-mask-image:linear-gradient(to right,transparent 0,#000 18px,#000 calc(100% - 18px),transparent 100%);mask-image:linear-gradient(to right,transparent 0,#000 18px,#000 calc(100% - 18px),transparent 100%)}
.fplc-tabgroup::-webkit-scrollbar{display:none}
.fplc-tab{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:36px;padding:0 7px;border-radius:0;border-bottom:2px solid transparent;color:var(--ink-3);font-size:12.5px;font-weight:500;white-space:nowrap;transition:color 120ms ease,border-color 120ms ease}
.fplc-tab:hover{color:var(--ink);background:transparent;border-bottom-color:var(--line-strong)}
.fplc-tab.is-active{background:transparent;color:var(--accent-strong);box-shadow:none;border-bottom-color:var(--accent)}
.fplc-tab-count{display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:16px;padding:0 4px;border-radius:4px;background:var(--surface-muted);color:var(--ink-4);font-family:var(--font-sans);font-size:9.5px;font-weight:600}
.fplc-tab.is-active .fplc-tab-count{background:var(--accent-soft);color:var(--accent-strong)}
.fplc-tabs-note{display:inline-flex;align-items:center;gap:4px;margin-left:auto;color:var(--ink-4);font-size:11px;white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis}

/* 阶段与工作区 */
.fplc-stage{flex:1;min-height:0;display:flex;flex-direction:column}
.fplc-workspace{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);background:var(--fplc-canvas)}
.fplc-main{min-width:0;min-height:0;overflow:auto;background:var(--fplc-canvas);scrollbar-width:thin}
.fplc-side{display:none;min-height:0;overflow:auto;border-left:1px solid var(--line);background:var(--fplc-panel);scrollbar-width:thin}

/* 窄幅信号条 */
.fplc-table-wrap::-webkit-scrollbar{height:5px;width:5px}
.fplc-table-wrap::-webkit-scrollbar-thumb{background:var(--line-strong);border-radius:99px}
.fplc-strip-shell{position:relative;flex:0 0 auto;background:var(--fplc-panel);border-bottom:1px solid var(--line);min-height:43px;overflow:hidden}
.fplc-strip{display:flex;align-items:center;gap:8px;padding:6px 12px;overflow-x:auto;overflow-y:hidden;min-height:43px;scrollbar-width:none;-ms-overflow-style:none}
.fplc-strip::-webkit-scrollbar{display:none}
.fplc-strip-fade{position:absolute;top:0;bottom:0;width:28px;pointer-events:none;z-index:2;opacity:0;transition:opacity 140ms ease}
.fplc-strip-fade.is-visible{opacity:1}
.fplc-strip-fade.is-left{left:0;background:linear-gradient(to right,var(--fplc-panel),transparent)}
.fplc-strip-fade.is-right{right:0;background:linear-gradient(to left,var(--fplc-panel),transparent)}
.fplc-strip-group{display:flex;align-items:center;gap:5px;flex:0 0 auto;min-width:0}
.fplc-strip-label{display:inline-flex;align-items:center;justify-content:center;height:18px;padding:0 6px;border-radius:4px;border:1px solid var(--line);background:var(--surface-muted);color:var(--ink-4);font-family:var(--font-sans);font-size:10px;font-weight:600;letter-spacing:0;flex:0 0 auto}
.fplc-strip-divider{width:1px;height:22px;background:var(--line);flex:0 0 auto;margin:0 1px}
.fplc-sig{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 7px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:var(--ink-3);flex:0 0 auto;max-width:154px;transition:background-color 120ms ease,border-color 120ms ease,color 120ms ease}
button.fplc-sig:hover{border-color:var(--line-strong);background:var(--hover)}
.fplc-sig.is-on{border-color:color-mix(in srgb,var(--accent) 36%,var(--line));background:var(--accent-soft);color:var(--accent-strong)}
.fplc-sig.is-out.is-on{border-color:color-mix(in srgb,var(--success) 36%,var(--line));background:var(--success-soft);color:var(--success)}
.fplc-sig-led{width:6px;height:6px;border-radius:50%;background:var(--line-strong);flex:0 0 auto;transition:background-color 120ms ease,box-shadow 120ms ease}
.fplc-sig.is-on .fplc-sig-led{background:var(--accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 18%,transparent)}
.fplc-sig.is-out.is-on .fplc-sig-led{background:var(--success);box-shadow:0 0 0 2px color-mix(in srgb,var(--success) 18%,transparent)}
.fplc-sig-addr{font-family:var(--font-sans);font-size:11px;font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums;flex:0 0 auto}
.fplc-sig-name{font-size:10.5px;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.fplc-strip-empty{font-size:10px;color:var(--ink-4);white-space:nowrap}

/* 侧栏 */
.fplc-side-section{padding:11px 12px;border-bottom:1px solid var(--line)}
.fplc-side-head{display:flex;align-items:center;gap:6px;margin-bottom:8px}
.fplc-side-title{font-size:11px;font-weight:600;letter-spacing:0;color:var(--ink-4);text-transform:none}
.fplc-side-count{margin-left:auto;font-family:var(--font-sans);font-size:10px;color:var(--ink-4)}
.fplc-side-group{display:flex;align-items:center;gap:5px;margin:5px 0 3px;font-size:10px;color:var(--ink-4);font-family:var(--font-sans);letter-spacing:0}
.fplc-side-group:first-of-type{margin-top:0}
.fplc-side-sig{display:flex;align-items:center;gap:6px;width:100%;height:29px;padding:0 6px;border-radius:6px;text-align:left;color:var(--ink-3);transition:background-color 120ms ease}
.fplc-side-sig + .fplc-side-sig{margin-top:4px}
.fplc-side-sig:hover{background:var(--hover)}
.fplc-side-sig.is-on{background:var(--accent-soft);color:var(--accent-strong)}
.fplc-side-sig.is-out.is-on{background:var(--success-soft);color:var(--success)}
.fplc-side-addr{font-family:var(--font-sans);font-size:11px;font-weight:600;color:var(--ink);min-width:26px;flex:0 0 auto}
.fplc-side-name{font-size:11px;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
.fplc-side-state{font-family:var(--font-sans);font-size:10px;color:var(--ink-4);flex:0 0 auto}
.fplc-side-sig.is-on .fplc-side-state{color:inherit}
.fplc-side-block{display:flex;flex-direction:column;gap:5px;padding:7px 8px;border:1px solid var(--line);border-radius:7px;background:var(--surface)}
.fplc-side-block + .fplc-side-block{margin-top:5px}
.fplc-side-block-top{display:flex;align-items:center;gap:6px;font-size:11px}
.fplc-side-block-name{color:var(--ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fplc-side-block-value{margin-left:auto;font-family:var(--font-sans);font-size:10.5px;color:var(--ink-3);font-variant-numeric:tabular-nums}
.fplc-side-progress{height:3px;border-radius:99px;background:var(--line);overflow:hidden}
.fplc-side-progress > span{display:block;height:100%;border-radius:99px;background:var(--accent)}
.fplc-side-note{padding:10px 12px;font-size:11px;line-height:1.65;color:var(--ink-4)}
.fplc-side-note strong{display:block;color:var(--ink-3);font-weight:600;margin-bottom:2px}

/* 内容容器 */
.fplc-content{padding:12px;display:flex;flex-direction:column;gap:10px;max-width:860px;width:100%;margin:0 auto}
.fplc-panel{border:1px solid var(--line);border-radius:9px;background:var(--surface);overflow:hidden}
.fplc-panel-head{display:flex;align-items:center;gap:7px;min-height:33px;padding:7px 10px;border-bottom:1px solid var(--line);background:color-mix(in srgb,var(--surface-muted) 64%,var(--surface))}
.fplc-panel-title{font-size:11px;font-weight:600;letter-spacing:0;color:var(--ink-4);text-transform:none}
.fplc-panel-meta{margin-left:auto;font-size:10.5px;color:var(--ink-4);white-space:nowrap}
.fplc-panel-body{padding:10px}

/* 程序表 */
.fplc-program{border:1px solid var(--line);border-radius:10px;background:var(--surface);overflow:hidden;max-width:760px;width:100%;margin:0 auto}
.fplc-program-head{display:flex;align-items:center;gap:7px;min-height:34px;padding:7px 11px;background:var(--surface-muted);border-bottom:1px solid var(--line)}
.fplc-program-title{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;letter-spacing:0;color:var(--ink-4);text-transform:none}
.fplc-program-meta{margin-left:auto;display:inline-flex;align-items:center;gap:7px;font-size:10.5px;color:var(--ink-4);white-space:nowrap}
.fplc-program-meta b{font-family:var(--font-sans);font-weight:500;color:var(--ink-3)}
.fplc-rung{border-top:1px solid color-mix(in srgb,var(--line) 76%,transparent);background:var(--surface);transition:background-color 120ms ease}
.fplc-program-head + .fplc-rung{border-top:0}
.fplc-rung:hover{background:color-mix(in srgb,var(--surface-muted) 52%,var(--surface))}
.fplc-rung-head{display:flex;align-items:center;gap:7px;min-height:27px;padding:4px 11px 0}
.fplc-rung-no{display:inline-flex;align-items:center;justify-content:center;min-width:25px;height:18px;padding:0 4px;border-radius:4px;background:var(--surface-muted);border:1px solid var(--line);color:var(--ink-4);font-family:var(--font-sans);font-size:10px;font-weight:600;flex:0 0 auto}
.fplc-rung-comment{min-width:0;flex:1;font-size:11.5px;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fplc-rung-chip{display:inline-flex;align-items:center;gap:4px;height:18px;padding:0 6px;border-radius:4px;border:1px solid var(--line);background:var(--surface-muted);color:var(--ink-4);font-size:10px;white-space:nowrap;flex:0 0 auto}
.fplc-rung.is-live .fplc-rung-chip{border-color:color-mix(in srgb,var(--accent) 30%,transparent);background:var(--accent-soft);color:var(--accent-strong)}
.fplc-rung-live-dot{width:4px;height:4px;border-radius:50%;background:var(--line-strong)}
.fplc-rung.is-live .fplc-rung-live-dot{background:var(--accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 16%,transparent)}
.fplc-rung-canvas{padding:1px 5px 6px;overflow:hidden}
.fplc-rung-canvas svg{display:block;width:100%;height:auto}
.fplc-svg{display:block;width:100%;height:auto}

/* 梯形图 SVG */
.fplc-wire{fill:none;stroke:var(--fplc-rail);stroke-width:1.25;stroke-linecap:round;stroke-linejoin:round}
.fplc-wire.is-live{stroke:var(--accent);stroke-width:1.55}
.fplc-output-bay{fill:color-mix(in srgb,var(--surface-muted) 34%,transparent)}
.fplc-output-bay-rule{stroke:color-mix(in srgb,var(--line) 78%,transparent);stroke-width:1;stroke-dasharray:2 3}
.fplc-rail{stroke:var(--line-strong);stroke-width:1.2;fill:none;stroke-linecap:round}
.fplc-contact-bar{stroke:var(--ink-3);stroke-width:1.35;fill:none;stroke-linecap:round}
.fplc-contact-bar.is-live{stroke:var(--accent)}
.fplc-contact-bridge{stroke:var(--accent);stroke-width:1.9;fill:none;stroke-linecap:round}
.fplc-contact-slash{stroke:var(--ink-4);stroke-width:1.1;fill:none;stroke-linecap:round}
.fplc-device{fill:var(--ink-2);font-family:var(--font-sans);font-size:10.5px;font-weight:600;font-variant-numeric:tabular-nums}
.fplc-device.is-live{fill:var(--accent-strong)}
.fplc-device-name{fill:var(--ink-4);font-family:var(--font-sans);font-size:9px}
.fplc-compare-box{fill:var(--surface);stroke:var(--line-strong);stroke-width:1.05}
.fplc-compare-box.is-live{fill:var(--accent-soft);stroke:color-mix(in srgb,var(--accent) 45%,var(--line))}
.fplc-compare-text{fill:var(--ink-2);font-family:var(--font-sans);font-size:9.5px;font-variant-numeric:tabular-nums}
.fplc-compare-text.is-live{fill:var(--accent-strong)}
.fplc-constant{fill:var(--ink-4);font-family:var(--font-sans);font-size:9.5px;letter-spacing:0}
.fplc-block-body{fill:var(--surface);stroke:var(--line-strong);stroke-width:1}
.fplc-block-body.is-live{fill:color-mix(in srgb,var(--accent-soft) 64%,var(--surface));stroke:color-mix(in srgb,var(--accent) 48%,var(--line))}
.fplc-block-head{fill:color-mix(in srgb,var(--surface-muted) 80%,var(--surface))}
.fplc-block-head.is-live{fill:var(--accent-soft)}
.fplc-block-title{fill:var(--ink-2);font-family:var(--font-sans);font-size:10.5px;font-weight:600}
.fplc-block-title.is-live{fill:var(--accent-strong)}
.fplc-block-kind{fill:var(--ink-4);font-family:var(--font-sans);font-size:8.5px;letter-spacing:0}
.fplc-block-sub{fill:var(--ink-3);font-family:var(--font-sans);font-size:9.5px;font-variant-numeric:tabular-nums}
.fplc-block-name{fill:var(--ink-4);font-family:var(--font-sans);font-size:9px}
.fplc-block-led{fill:var(--line-strong)}
.fplc-block-led.is-live{fill:var(--accent)}
.fplc-coil-gap{fill:color-mix(in srgb,var(--surface-muted) 34%,var(--surface))}
.fplc-coil{fill:none;stroke:var(--ink-3);stroke-width:1.35;stroke-linecap:round;stroke-linejoin:round}
.fplc-coil.is-live{stroke:var(--accent);fill:color-mix(in srgb,var(--accent-soft) 50%,var(--surface))}
.fplc-coil-label{fill:var(--ink-2);font-family:var(--font-sans);font-size:10.5px;font-weight:600}
.fplc-coil-label.is-live{fill:var(--accent-strong)}
.fplc-coil-name{fill:var(--ink-4);font-family:var(--font-sans);font-size:9px}
.fplc-coil-mark{fill:var(--ink-4);font-family:var(--font-sans);font-size:8.5px;font-weight:600}
.fplc-coil-mark.is-live{fill:var(--accent-strong)}

/* 运行摘要 */
.fplc-sim-progress{display:flex;align-items:center;gap:8px;min-height:22px;padding:1px 2px 2px}
.fplc-sim-progress-label{font-size:10.5px;color:var(--ink-3);white-space:nowrap;flex:0 0 auto}
.fplc-sim-progress-track{flex:1;height:3px;border-radius:99px;background:var(--line);overflow:hidden;min-width:40px}
.fplc-sim-progress-track > span{display:block;height:100%;border-radius:99px;background:var(--accent);transition:width 180ms cubic-bezier(.2,.7,.2,1)}
.fplc-sim-progress.is-done .fplc-sim-progress-track > span{background:var(--success)}
.fplc-sim-progress-duration{font-size:10px;color:var(--ink-4);white-space:nowrap;font-variant-numeric:tabular-nums}
.fplc-sim-progress-percent{font-size:10px;font-weight:600;color:var(--ink-3);white-space:nowrap;min-width:28px;text-align:right;font-variant-numeric:tabular-nums}
.fplc-run-summary{display:flex;align-items:stretch;flex-wrap:wrap;gap:0;border:1px solid var(--line);border-radius:10px;background:var(--surface);overflow:hidden}
.fplc-run-state{display:flex;align-items:center;gap:9px;padding:11px 12px;min-width:0;flex:1}
.fplc-run-icon{display:flex;align-items:center;justify-content:center;width:31px;height:31px;flex:0 0 auto;border-radius:8px;border:1px solid var(--line);background:var(--surface-muted);color:var(--ink-3)}
.fplc-run-summary.is-pass .fplc-run-icon{border-color:color-mix(in srgb,var(--success) 28%,var(--line));background:var(--success-soft);color:var(--success)}
.fplc-run-summary.is-fail .fplc-run-icon{border-color:color-mix(in srgb,var(--danger) 28%,var(--line));background:var(--danger-soft);color:var(--danger)}
.fplc-run-summary.is-running .fplc-run-icon{border-color:color-mix(in srgb,var(--accent) 28%,var(--line));background:var(--accent-soft);color:var(--accent-strong)}
.fplc-run-copy{min-width:0}
.fplc-run-copy strong{display:block;font-size:13px;font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fplc-run-copy span{display:block;margin-top:1px;font-size:11px;color:var(--ink-4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fplc-run-metrics{display:flex;align-items:stretch;border-left:1px solid var(--line);flex:0 0 auto}
.fplc-metric{display:flex;flex-direction:column;justify-content:center;gap:1px;padding:8px 11px;border-left:1px solid color-mix(in srgb,var(--line) 60%,transparent);min-width:62px}
.fplc-metric:first-child{border-left:0}
.fplc-metric span{font-size:10px;color:var(--ink-4);white-space:nowrap}
.fplc-metric strong{font-family:var(--font-sans);font-size:12px;font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums;white-space:nowrap}

/* 断言账本 */
.fplc-ledger{display:flex;flex-direction:column}
.fplc-assert{display:flex;align-items:flex-start;gap:8px;padding:7px 0;border-bottom:1px solid color-mix(in srgb,var(--line) 70%,transparent)}
.fplc-assert:last-child{border-bottom:0}
.fplc-assert-icon{display:flex;align-items:center;justify-content:center;width:18px;height:18px;flex:0 0 auto;border-radius:5px;border:1px solid var(--line);background:var(--surface-muted);color:var(--ink-4);margin-top:1px}
.fplc-assert.is-pass .fplc-assert-icon{border-color:color-mix(in srgb,var(--success) 25%,var(--line));background:var(--success-soft);color:var(--success)}
.fplc-assert.is-fail .fplc-assert-icon{border-color:color-mix(in srgb,var(--danger) 25%,var(--line));background:var(--danger-soft);color:var(--danger)}
.fplc-assert.is-missed .fplc-assert-icon{border-color:color-mix(in srgb,var(--amber) 28%,var(--line));background:var(--amber-soft);color:var(--amber)}
.fplc-assert-main{min-width:0;flex:1}
.fplc-assert-line{display:flex;align-items:center;gap:6px;min-width:0}
.fplc-assert-time{font-family:var(--font-sans);font-size:10px;color:var(--ink-4);flex:0 0 auto;min-width:42px}
.fplc-assert-expr{font-family:var(--font-sans);font-size:11.5px;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.fplc-assert-actual{margin-left:auto;font-family:var(--font-sans);font-size:10px;color:var(--ink-3);white-space:nowrap;flex:0 0 auto}
.fplc-assert-note{margin-top:1px;font-size:10.5px;color:var(--ink-4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fplc-assert.is-pass .fplc-assert-actual{color:var(--success)}
.fplc-assert.is-fail .fplc-assert-actual{color:var(--danger)}

/* 波形卡片 */
.fplc-wave-toolbar{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-bottom:8px}
.fplc-watch-chips{display:flex;flex-wrap:wrap;gap:5px;min-width:0}
.fplc-chip{display:inline-flex;align-items:center;justify-content:center;height:21px;padding:0 7px;border:1px solid var(--line);border-radius:5px;background:var(--surface);color:var(--ink-3);font-family:var(--font-sans);font-size:10.5px;font-weight:500;transition:background-color 120ms ease,border-color 120ms ease,color 120ms ease}
.fplc-chip:hover{border-color:var(--line-strong);background:var(--hover);color:var(--ink)}
.fplc-chip.is-on{border-color:color-mix(in srgb,var(--accent) 30%,var(--line));background:var(--accent-soft);color:var(--accent-strong)}
.fplc-legend{display:flex;align-items:center;gap:10px;margin-left:auto;font-size:10px;color:var(--ink-4);white-space:nowrap}
.fplc-legend span{display:inline-flex;align-items:center;gap:4px}
.fplc-legend i{display:inline-block;width:11px;height:2px;border-radius:2px;background:var(--accent)}
.fplc-legend i.is-off{background:var(--line-strong)}
.fplc-legend i.is-event{width:1.5px;height:8px;border-radius:1px;background:var(--amber)}
.fplc-legend i.is-assert{width:7px;height:7px;border:1px solid color-mix(in srgb,var(--success) 55%,transparent);border-radius:2px;background:var(--success-soft)}
.fplc-wave-wrap{width:100%;min-width:0}
.fplc-wave{display:block;width:100%;height:auto;shape-rendering:geometricPrecision}
.fplc-wave-label-zone{fill:color-mix(in srgb,var(--surface-muted) 28%,transparent)}
.fplc-wave-grid{stroke:color-mix(in srgb,var(--line) 58%,transparent);stroke-width:1;stroke-dasharray:2 4}
.fplc-wave-axis-rule{stroke:color-mix(in srgb,var(--line) 82%,transparent);stroke-width:1}
.fplc-wave-label-rule{stroke:color-mix(in srgb,var(--line) 74%,transparent);stroke-width:1}
.fplc-wave-axis{fill:var(--ink-4);font-family:var(--font-sans);font-size:10px;font-variant-numeric:tabular-nums}
.fplc-wave-label{fill:var(--ink-2);font-family:var(--font-sans);font-size:10.5px;font-weight:600;letter-spacing:0}
.fplc-wave-name{fill:var(--ink-4);font-family:var(--font-sans);font-size:9px}
.fplc-wave-row{stroke:color-mix(in srgb,var(--line) 64%,transparent);stroke-width:1}
.fplc-wave-high{stroke:var(--accent);stroke-width:1.35;stroke-linecap:butt;stroke-linejoin:miter}
.fplc-wave-edge{stroke:color-mix(in srgb,var(--accent) 46%,transparent);stroke-width:.9;stroke-linecap:butt}
.fplc-wave-event{stroke:var(--amber);stroke-width:1.5;stroke-linecap:round;opacity:.78}
.fplc-wave-assert{stroke-width:1.2;fill:var(--surface)}
.fplc-wave-assert.is-pass{stroke:var(--success);fill:var(--success-soft)}
.fplc-wave-assert.is-fail{stroke:var(--danger);fill:var(--danger-soft)}
.fplc-wave-assert.is-pending{stroke:var(--ink-4);fill:var(--surface)}

/* 事件时间线 */
.fplc-timeline{display:flex;flex-direction:column}
.fplc-event{display:flex;align-items:flex-start;gap:7px;padding:5px 0;border-bottom:1px solid color-mix(in srgb,var(--line) 58%,transparent)}
.fplc-event:last-child{border-bottom:0}
.fplc-event-time{width:44px;flex:0 0 auto;font-family:var(--font-sans);font-size:9.5px;color:var(--ink-4);text-align:right;padding-top:2px;font-variant-numeric:tabular-nums}
.fplc-event-rail{display:flex;flex-direction:column;align-items:center;gap:1px;width:7px;flex:0 0 auto;padding-top:4px}
.fplc-event-dot{width:5px;height:5px;border-radius:50%;background:var(--amber)}
.fplc-event-line{width:1px;flex:1;background:var(--line)}
.fplc-event-body{display:flex;align-items:center;gap:5px;min-width:0;flex:1;padding-top:1px}
.fplc-event-device{display:inline-flex;align-items:center;height:18px;padding:0 4px;border-radius:4px;border:1px solid var(--line);background:var(--surface-muted);font-family:var(--font-sans);font-size:10px;font-weight:600;color:var(--ink-2);flex:0 0 auto}
.fplc-event-value{font-family:var(--font-sans);font-size:10px;color:var(--ink-3);flex:0 0 auto}
.fplc-event-value.is-on{color:var(--accent-strong)}
.fplc-event-name{font-size:10.5px;color:var(--ink-4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}

/* 监视 */
.fplc-watch-toolbar{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.fplc-watch-title{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:600;letter-spacing:0;color:var(--ink-4);text-transform:none;white-space:nowrap}
.fplc-search{display:flex;align-items:center;gap:5px;height:27px;padding:0 7px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:var(--ink-4);min-width:0;flex:1 1 130px;max-width:210px}
.fplc-search:focus-within{border-color:color-mix(in srgb,var(--accent) 52%,var(--line));box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 12%,transparent)}
.fplc-search input{width:100%;min-width:0;border:0;background:transparent;outline:none;font-size:10.5px;color:var(--ink)}
.fplc-search input::placeholder{color:var(--ink-4)}
.fplc-watch-count{margin-left:auto;font-family:var(--font-sans);font-size:10px;color:var(--ink-4)}
.fplc-table-wrap{overflow:auto;border:1px solid var(--line);border-radius:8px;background:var(--surface)}
.fplc-table{width:100%;border-collapse:collapse;font-size:11.5px;white-space:nowrap}
.fplc-table th{position:sticky;top:0;z-index:1;background:var(--surface-muted);border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;font-size:10.5px;font-weight:600;letter-spacing:0;color:var(--ink-4);text-transform:none}
.fplc-table td{border-bottom:1px solid color-mix(in srgb,var(--line) 64%,transparent);padding:5px 8px;color:var(--ink-2);height:31px}
.fplc-table tr:last-child td{border-bottom:0}
.fplc-table tr:hover td{background:color-mix(in srgb,var(--hover) 62%,transparent)}
.fplc-table .fplc-col-addr{font-family:var(--font-sans);font-weight:600;font-size:11px;color:var(--ink)}
.fplc-table .fplc-col-value{font-family:var(--font-sans);font-variant-numeric:tabular-nums;font-size:11px;color:var(--ink-2)}
.fplc-table .fplc-col-value.is-on{color:var(--accent-strong);font-weight:600}
.fplc-type{display:inline-flex;align-items:center;height:18px;padding:0 4px;border-radius:3px;border:1px solid var(--line);background:var(--surface-muted);color:var(--ink-4);font-family:var(--font-sans);font-size:9.5px;letter-spacing:0}
.fplc-value{display:inline-flex;align-items:center;gap:5px}
.fplc-value-dot{width:5px;height:5px;border-radius:50%;background:var(--line-strong)}
.fplc-value-dot.is-on{background:var(--accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 14%,transparent)}
.fplc-bar{display:inline-block;width:42px;height:3px;border-radius:99px;background:var(--line);overflow:hidden;vertical-align:middle;margin-left:5px}
.fplc-bar > span{display:block;height:100%;border-radius:99px;background:var(--accent)}
.fplc-switch{display:inline-flex;align-items:center;justify-content:center;width:28px;height:15px;border-radius:99px;border:1px solid var(--line-strong);background:var(--surface-muted);transition:background-color 120ms ease,border-color 120ms ease}
.fplc-switch:after{content:"";width:9px;height:9px;border-radius:50%;background:var(--ink-4);transform:translateX(-5px);transition:transform 120ms ease,background-color 120ms ease}
.fplc-switch.is-on{border-color:var(--accent);background:var(--accent)}
.fplc-switch.is-on:after{background:#fff;transform:translateX(5px)}
.fplc-preset{font-family:var(--font-sans);font-size:10px;color:var(--ink-4);font-variant-numeric:tabular-nums}
.fplc-watch-note{padding:2px 1px 0;font-size:11px;line-height:1.7;color:var(--ink-4)}
.fplc-watch-note code{font-family:var(--font-mono);font-size:10px;padding:0 3px;border-radius:3px;background:var(--surface-muted);border:1px solid var(--line)}

/* 说明 */
.fplc-info{display:flex;flex-direction:column;gap:9px;padding:12px;max-width:820px;width:100%;margin:0 auto}
.fplc-info-hero{display:flex;align-items:flex-start;gap:10px;padding:12px;border:1px solid var(--line);border-radius:9px;background:var(--surface)}
.fplc-info-hero-icon{display:flex;align-items:center;justify-content:center;width:30px;height:30px;flex:0 0 auto;border-radius:8px;border:1px solid color-mix(in srgb,var(--accent) 24%,var(--line));background:var(--accent-soft);color:var(--accent-strong)}
.fplc-info-hero-main{min-width:0}
.fplc-info-hero-title{font-size:14px;font-weight:600;color:var(--ink)}
.fplc-info-hero-sub{margin-top:2px;font-size:11px;color:var(--ink-4);line-height:1.6}
.fplc-info-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.fplc-info-cell{padding:7px 8px;border:1px solid var(--line);border-radius:7px;background:var(--surface)}
.fplc-info-cell dt{font-size:9.5px;font-weight:600;letter-spacing:0;color:var(--ink-4);text-transform:none}
.fplc-info-cell dd{margin:2px 0 0;font-size:11.5px;color:var(--ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fplc-info-section{border:1px solid var(--line);border-radius:9px;background:var(--surface);padding:10px}
.fplc-info-section-title{display:flex;align-items:center;gap:5px;font-size:10.5px;font-weight:600;letter-spacing:0;color:var(--ink-4);text-transform:none;margin-bottom:6px}
.fplc-info-p{font-size:11.5px;line-height:1.7;color:var(--ink-3);margin:0}
.fplc-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:5px}
.fplc-list li{position:relative;padding-left:12px;font-size:11.5px;line-height:1.65;color:var(--ink-3)}
.fplc-list li:before{content:"";position:absolute;left:2px;top:7px;width:4px;height:4px;border-radius:50%;background:var(--amber)}
.fplc-list.is-info li:before{background:var(--accent)}
.fplc-details{border:1px solid var(--line);border-radius:9px;background:var(--surface);overflow:hidden}
.fplc-details summary{display:flex;align-items:center;gap:5px;padding:9px 10px;cursor:pointer;font-size:10.5px;font-weight:600;letter-spacing:0;color:var(--ink-4);text-transform:none;list-style:none}
.fplc-details summary::-webkit-details-marker{display:none}
.fplc-details summary:after{content:"+";margin-left:auto;font-family:var(--font-sans);font-size:12px;color:var(--ink-4)}
.fplc-details[open] summary:after{content:"−"}
.fplc-source{margin:0;padding:0 10px 10px;font-family:var(--font-mono);font-size:9.5px;line-height:1.65;color:var(--ink-3);max-height:220px;overflow:auto;white-space:pre}

/* 空 / 错误状态 */
.fplc-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:4px;padding:28px 16px;color:var(--ink-3)}
.fplc-empty-icon{display:flex;align-items:center;justify-content:center;width:34px;height:34px;margin-bottom:3px;border-radius:9px;border:1px solid var(--line);background:var(--surface-muted);color:var(--ink-4)}
.fplc-empty strong{font-size:11.5px;font-weight:600;color:var(--ink-2)}
.fplc-empty span{font-size:10px;line-height:1.65;max-width:260px}
.fplc-empty code{font-family:var(--font-mono);font-size:10px;padding:0 3px;border-radius:3px;background:var(--surface-muted);border:1px solid var(--line)}
.fplc-error{display:flex;flex-direction:column;align-items:flex-start;gap:7px;margin:12px;padding:14px;border:1px solid color-mix(in srgb,var(--danger) 28%,var(--line));border-radius:9px;background:var(--danger-soft);color:var(--ink)}
.fplc-error-title{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--danger)}
.fplc-error-list{margin:0;padding-left:15px;font-size:10px;line-height:1.7;color:var(--ink-2);max-height:220px;overflow:auto}
.fplc-error-list li{margin:1px 0}
.fplc-error code{font-family:var(--font-mono);font-size:10px}
.fplc-backlink{display:inline-flex;align-items:center;gap:5px;align-self:flex-start;height:26px;padding:0 8px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:var(--ink-3);font-size:10px;transition:background-color 120ms ease,border-color 120ms ease,color 120ms ease}
.fplc-backlink:hover{background:var(--hover);border-color:var(--line-strong);color:var(--ink)}
.fplc-hint{font-size:11px;line-height:1.7;color:var(--ink-3)}
.fplc-hint code{font-family:var(--font-mono);font-size:10px;padding:0 3px;border-radius:3px;background:var(--surface-muted);border:1px solid var(--line)}

/* 响应式 */
.fplc-root[data-layout="wide"] .fplc-workspace{grid-template-columns:minmax(0,1fr) 224px}
.fplc-root[data-layout="wide"] .fplc-side{display:block}
.fplc-root[data-layout="wide"] .fplc-strip-shell{display:none}
.fplc-root[data-layout="wide"] .fplc-tabs-note{display:inline-flex}
.fplc-root[data-layout="regular"] .fplc-field-label{display:none}
.fplc-root[data-layout="regular"] .fplc-select{max-width:172px}
.fplc-root[data-layout="regular"] .fplc-clock-meta{display:none}
.fplc-root[data-layout="regular"] .fplc-meter-track{width:24px}
.fplc-root[data-layout="compact"] .fplc-head{padding:7px 10px;min-height:50px}
.fplc-root[data-layout="compact"] .fplc-emblem{width:28px;height:28px;border-radius:8px}
.fplc-root[data-layout="compact"] .fplc-eyebrow{display:none}
.fplc-root[data-layout="compact"] .fplc-meta{display:none}
.fplc-root[data-layout="compact"] .fplc-offline{display:none}
.fplc-root[data-layout="compact"] .fplc-name{font-size:13px}
.fplc-root[data-layout="compact"] .fplc-deck{padding:5px 8px;gap:4px}
.fplc-root[data-layout="compact"] .fplc-deck-spacer{display:none}
.fplc-root[data-layout="compact"] .fplc-meter{padding:0 6px;gap:4px}
.fplc-root[data-layout="compact"] .fplc-meter-track{display:none}
.fplc-root[data-layout="compact"] .fplc-clock{padding:0 5px}
.fplc-root[data-layout="compact"] .fplc-play{padding:0 9px;height:29px}
.fplc-root[data-layout="compact"] .fplc-field-label{display:none}
.fplc-root[data-layout="compact"] .fplc-select{max-width:122px}
.fplc-root[data-layout="compact"] .fplc-clock{padding:0 6px}
.fplc-root[data-layout="compact"] .fplc-clock-meta{display:none}
.fplc-root[data-layout="compact"] .fplc-meter-track{width:24px}
.fplc-root[data-layout="compact"] .fplc-tabs{padding:0 9px;gap:8px;min-height:36px}
.fplc-root[data-layout="compact"] .fplc-tabs-note{display:none}
.fplc-root[data-layout="compact"] .fplc-tab{height:35px;padding:0 5px;font-size:11.5px}
.fplc-root[data-layout="compact"] .fplc-strip{padding:5px 9px;gap:5px}
.fplc-root[data-layout="compact"] .fplc-content{padding:9px;gap:8px}
.fplc-root[data-layout="compact"] .fplc-info{padding:9px}
.fplc-root[data-layout="compact"] .fplc-run-metrics{display:none}
.fplc-root[data-layout="compact"] .fplc-sim-progress-duration{display:none}
.fplc-root[data-layout="compact"] .fplc-run-state{padding:9px 10px}
.fplc-root[data-layout="compact"] .fplc-legend{display:none}
.fplc-root[data-layout="compact"] .fplc-rung-head{padding:4px 9px 0}
.fplc-root[data-layout="compact"] .fplc-rung-chip{display:none}
.fplc-root[data-layout="compact"] .fplc-rung-comment{font-size:9.5px}
.fplc-root[data-layout="compact"] .fplc-info-grid{grid-template-columns:1fr}
.fplc-root[data-layout="compact"] .fplc-device-name{display:none}
.fplc-root[data-layout="compact"] .fplc-block-name{display:none}
.fplc-root[data-layout="compact"] .fplc-coil-name{display:none}
.fplc-root[data-layout="compact"] .fplc-table th:nth-child(3),
.fplc-root[data-layout="compact"] .fplc-table td:nth-child(3),
.fplc-root[data-layout="compact"] .fplc-table th:nth-child(5),
.fplc-root[data-layout="compact"] .fplc-table td:nth-child(5){display:none}
@media (prefers-reduced-motion: reduce){
  .fplc-root *{transition:none !important;animation:none !important}
}
`
