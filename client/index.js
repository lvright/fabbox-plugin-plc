// fabbox-plc —— 浏览器半部（由 client/client.jsx 构建，请勿直接编辑）。
// 构建：node plugins/fabbox/fabbox-plc/scripts/build-client.mjs
// 宿主协议：window.__ModuleLoader__.load({ id, factory(require) { return { apply } } })
window.__ModuleLoader__.load({
  id: 'fabbox-plc',
  factory: (require) => {
var __PLC_ENTRY = (() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x)(function(x) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x + '" is not supported');
  });
  var __commonJS = (cb, mod) => function __require2() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // plugins/fabbox/fabbox-plc/host/engine.js
  var require_engine = __commonJS({
    "plugins/fabbox/fabbox-plc/host/engine.js"(exports, module) {
      "use strict";
      var SCHEMA = "fabbox-plc/v1";
      var DEFAULT_SCAN_MS = 20;
      var MIN_SCAN_MS = 1;
      var MAX_SCAN_MS = 1e3;
      var MAX_SIM_MS = 12e4;
      var MAX_CYCLES = 2e5;
      var MAX_WATCH = 24;
      var ADDRESS_PATTERN = /^([XYMTCD])(\d{1,4})$/;
      var BOOL_PREFIXES = /* @__PURE__ */ new Set(["X", "Y", "M", "T", "C"]);
      var OUTPUT_BOOL_PREFIXES = /* @__PURE__ */ new Set(["Y", "M"]);
      var COMPARE_OPS = /* @__PURE__ */ new Set(["==", "=", "<>", "!=", ">", ">=", "<", "<="]);
      var INVERSE_OPS = { "==": "<>", "=": "<>", "<>": "==", "!=": "==", ">": "<=", ">=": "<", "<": ">=", "<=": ">" };
      var PlcProjectError = class extends Error {
        constructor(errors, warnings) {
          super("PLC 项目校验未通过：" + errors.slice(0, 3).join("；"));
          this.name = "PlcProjectError";
          this.code = "PLC_PROJECT_INVALID";
          this.errors = errors.slice();
          this.warnings = (warnings || []).slice();
        }
      };
      function text(value, fallback = "") {
        return typeof value === "string" ? value.trim() : fallback;
      }
      function finiteNumber(value, fallback) {
        const number = typeof value === "number" ? value : Number(value);
        return Number.isFinite(number) ? number : fallback;
      }
      function clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
      }
      function uniquePush(list, value) {
        if (!list.includes(value)) list.push(value);
      }
      function parseAddress(value) {
        const raw = text(value).toUpperCase();
        const match = ADDRESS_PATTERN.exec(raw);
        if (!match) return null;
        return { address: raw, prefix: match[1], number: Number(match[2]) };
      }
      function normalizeAddress(value) {
        const parsed = parseAddress(value);
        return parsed ? parsed.address : text(value).toUpperCase();
      }
      function kindOfPrefix(prefix) {
        if (prefix === "D") return "word";
        if (prefix === "T") return "timer";
        if (prefix === "C") return "counter";
        return "bool";
      }
      function isBoolDevice(address) {
        const parsed = parseAddress(address);
        return Boolean(parsed && BOOL_PREFIXES.has(parsed.prefix));
      }
      function isWordDevice(address) {
        const parsed = parseAddress(address);
        return Boolean(parsed && parsed.prefix === "D");
      }
      function isNumericDevice(address) {
        const parsed = parseAddress(address);
        return Boolean(parsed && (parsed.prefix === "D" || parsed.prefix === "T" || parsed.prefix === "C"));
      }
      function toStringArray(value) {
        if (Array.isArray(value)) return value.map((item) => text(item)).filter(Boolean);
        if (typeof value === "string" && value.trim()) return [value.trim()];
        return [];
      }
      function describeCondition(node) {
        if (!node) return "TRUE";
        switch (node.type) {
          case "contact":
            return node.mode === "NC" ? "NOT " + node.device : node.device;
          case "compare":
            return node.left + " " + node.op + " " + (node.rightKind === "device" ? node.right : String(node.right));
          case "and":
            return node.items.map((item) => {
              const value = describeCondition(item);
              return item.type === "or" ? "(" + value + ")" : value;
            }).join(" AND ");
          case "or":
            return node.items.map((item) => {
              const value = describeCondition(item);
              return item.type === "and" ? "(" + value + ")" : value;
            }).join(" OR ");
          case "always":
            return "TRUE";
          case "never":
            return "FALSE";
          default:
            return "TRUE";
        }
      }
      function describeValue(value) {
        if (!value) return "0";
        if (value.kind === "device") return value.value;
        return String(value.value);
      }
      function describeOutput(output) {
        switch (output.type) {
          case "coil":
            return "OUT " + output.device;
          case "set":
            return "SET " + output.device;
          case "reset":
            return "RST " + output.device;
          case "ton":
            return "TON " + output.device + " · " + output.presetMs + " ms";
          case "tof":
            return "TOF " + output.device + " · " + output.presetMs + " ms";
          case "ctu":
            return "CTU " + output.device + " · " + output.preset;
          case "move":
            return "MOVE " + describeValue(output.value) + " → " + output.device;
          case "add":
            return "ADD " + output.device + " + " + describeValue(output.value);
          case "sub":
            return "SUB " + output.device + " − " + describeValue(output.value);
          default:
            return output.type;
        }
      }
      function normalizeScalar(value, path, errors) {
        if (typeof value === "number" && Number.isFinite(value)) return { kind: "const", value };
        if (typeof value === "boolean") return { kind: "const", value: value ? 1 : 0 };
        if (typeof value === "string") {
          const address = normalizeAddress(value);
          if (parseAddress(address)) return { kind: "device", value: address };
          const number = Number(value);
          if (Number.isFinite(number)) return { kind: "const", value: number };
        }
        errors.push(path + " 的数值必须是数字或 D 寄存器地址");
        return { kind: "const", value: 0 };
      }
      function invertCondition(node) {
        if (node.type === "contact") return { ...node, mode: node.mode === "NC" ? "NO" : "NC" };
        if (node.type === "compare") return { ...node, op: INVERSE_OPS[node.op] || "<>" };
        if (node.type === "and") return { type: "or", items: node.items.map(invertCondition) };
        if (node.type === "or") return { type: "and", items: node.items.map(invertCondition) };
        if (node.type === "always") return { type: "never" };
        if (node.type === "never") return { type: "always" };
        return node;
      }
      function normalizeCondition(input, path, errors) {
        if (input === void 0 || input === null) return { type: "always" };
        if (typeof input === "string") {
          const address = normalizeAddress(input);
          if (!parseAddress(address)) {
            errors.push(path + " 的触点地址无效：" + input);
            return { type: "never" };
          }
          return { type: "contact", device: address, mode: "NO" };
        }
        if (Array.isArray(input)) {
          if (input.length === 0) return { type: "always" };
          return { type: "and", items: input.map((item, index) => normalizeCondition(item, path + "[" + index + "]", errors)) };
        }
        if (typeof input !== "object") {
          errors.push(path + " 必须是字符串、数组或条件对象");
          return { type: "never" };
        }
        const type = text(input.type || input.kind).toLowerCase();
        if (!type && (input.device || input.address)) {
          return normalizeCondition({ type: "contact", device: input.device || input.address, mode: input.mode || input.normally }, path, errors);
        }
        switch (type) {
          case "contact":
          case "no":
          case "nc": {
            const address = normalizeAddress(input.device || input.address);
            if (!parseAddress(address)) {
              errors.push(path + " 的触点地址无效：" + (input.device || input.address));
              return { type: "never" };
            }
            const mode = type === "nc" ? "NC" : text(input.mode || input.normally).toUpperCase() === "NC" ? "NC" : "NO";
            return { type: "contact", device: address, mode };
          }
          case "compare":
          case "cmp": {
            const left = normalizeAddress(input.left || input.device);
            if (!parseAddress(left)) {
              errors.push(path + " 的比较左值不是有效地址：" + (input.left || input.device));
            } else if (!isNumericDevice(left)) {
              errors.push(path + " 的比较左值必须是 D/T/C 数值软元件：" + left);
            }
            const op = text(input.op || input.operator || "==");
            if (!COMPARE_OPS.has(op)) {
              errors.push(path + " 的比较运算符不支持：" + op + "（可用 ==、<>、>、>=、<、<=）");
            }
            const rawRight = input.right !== void 0 ? input.right : input.value;
            let rightKind = "const";
            let right = 0;
            if (typeof rawRight === "string" && parseAddress(normalizeAddress(rawRight))) {
              rightKind = "device";
              right = normalizeAddress(rawRight);
              if (!isNumericDevice(right)) errors.push(path + " 的比较右值必须是 D/T/C 数值软元件：" + right);
            } else {
              right = finiteNumber(rawRight, Number.NaN);
              if (!Number.isFinite(right)) {
                errors.push(path + " 的比较右值必须是数字或 D 寄存器地址");
                right = 0;
              }
            }
            return { type: "compare", left, op: COMPARE_OPS.has(op) ? op : "==", rightKind, right };
          }
          case "and":
          case "series": {
            const items = Array.isArray(input.items) ? input.items : Array.isArray(input.conditions) ? input.conditions : [];
            if (items.length === 0) return { type: "always" };
            return { type: "and", items: items.map((item, index) => normalizeCondition(item, path + ".items[" + index + "]", errors)) };
          }
          case "or":
          case "parallel": {
            const items = Array.isArray(input.items) ? input.items : Array.isArray(input.conditions) ? input.conditions : [];
            if (items.length === 0) return { type: "never" };
            return { type: "or", items: items.map((item, index) => normalizeCondition(item, path + ".items[" + index + "]", errors)) };
          }
          case "not":
          case "invert": {
            const inner = normalizeCondition(input.item || input.condition || input.node, path + ".not", errors);
            return invertCondition(inner);
          }
          case "always":
          case "true":
            return { type: "always" };
          case "never":
          case "false":
            return { type: "never" };
          default:
            errors.push(path + " 的条件类型不支持：" + (type || "未指定"));
            return { type: "never" };
        }
      }
      function normalizeOutput(input, path, errors, warnings) {
        if (!input || typeof input !== "object") {
          errors.push(path + " 必须是输出对象");
          return null;
        }
        const rawType = text(input.type || input.kind || "coil").toLowerCase();
        const aliases = {
          out: "coil",
          rst: "reset",
          timer: "ton",
          ton_timer: "ton",
          off_delay: "tof",
          counter: "ctu",
          cnt: "ctu",
          mov: "move",
          inc: "add",
          dec: "sub"
        };
        const type = aliases[rawType] || rawType;
        if (!["coil", "set", "reset", "ton", "tof", "ctu", "move", "add", "sub"].includes(type)) {
          errors.push(path + " 的输出类型不支持：" + rawType);
          return null;
        }
        const address = normalizeAddress(input.device || input.address || input.target);
        if (!parseAddress(address)) {
          errors.push(path + " 的输出地址无效：" + (input.device || input.address || input.target));
          return null;
        }
        const output = { type, device: address };
        if (type === "ton" || type === "tof") {
          const preset = finiteNumber(input.presetMs !== void 0 ? input.presetMs : input.preset, Number.NaN);
          if (!Number.isFinite(preset) || preset < 0) {
            errors.push(path + " 的定时器需要非负 presetMs（毫秒）");
            output.presetMs = 0;
          } else {
            output.presetMs = Math.round(preset);
          }
          if (output.presetMs === 0) warnings.push(path + " 的定时器预设为 0 ms，输出会立即导通");
        }
        if (type === "ctu") {
          const preset = finiteNumber(input.preset !== void 0 ? input.preset : input.presetValue, Number.NaN);
          if (!Number.isFinite(preset) || preset < 1) {
            errors.push(path + " 的计数器需要不小于 1 的 preset");
            output.preset = 1;
          } else {
            output.preset = Math.floor(preset);
          }
          if (input.reset !== void 0) {
            output.reset = normalizeCondition(input.reset, path + ".reset", errors);
          }
        }
        if (type === "move" || type === "add" || type === "sub") {
          output.value = normalizeScalar(input.value !== void 0 ? input.value : input.source, path + ".value", errors);
        }
        return output;
      }
      function normalizeProject(raw) {
        const errors = [];
        const warnings = [];
        const source = raw && typeof raw === "object" ? raw : {};
        const project = {
          schema: SCHEMA,
          name: text(source.name) || "未命名 PLC 项目",
          description: text(source.description),
          controller: {
            vendor: text(source.controller && source.controller.vendor) || text(source.vendor) || "generic",
            model: text(source.controller && source.controller.model) || text(source.model) || "通用 PLC",
            family: text(source.controller && source.controller.family) || ""
          },
          scanMs: Math.round(finiteNumber(source.scanMs, DEFAULT_SCAN_MS)),
          language: "ladder",
          io: [],
          tags: [],
          rungs: [],
          scenarios: [],
          watch: [],
          assumptions: toStringArray(source.assumptions),
          openQuestions: toStringArray(source.openQuestions),
          notes: toStringArray(source.notes),
          createdAt: text(source.createdAt) || (/* @__PURE__ */ new Date()).toISOString(),
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        project.scanMs = clamp(project.scanMs, MIN_SCAN_MS, MAX_SCAN_MS);
        if (project.scanMs > 200) warnings.push("扫描周期 " + project.scanMs + " ms 偏大，仿真中的定时器与响应会变慢");
        const rawIo = Array.isArray(source.io) ? source.io : [];
        const ioSeen = /* @__PURE__ */ new Map();
        for (let index = 0; index < rawIo.length; index += 1) {
          const item = rawIo[index];
          const path = "io[" + index + "]";
          if (!item || typeof item !== "object") {
            errors.push(path + " 必须是对象");
            continue;
          }
          const address = normalizeAddress(item.address || item.device);
          const parsed = parseAddress(address);
          if (!parsed) {
            errors.push(path + " 的地址无效：" + (item.address || item.device));
            continue;
          }
          if (ioSeen.has(address)) {
            errors.push("地址重复声明：" + address);
            continue;
          }
          ioSeen.set(address, true);
          const defaultDirection = parsed.prefix === "Y" ? "output" : "input";
          const direction = text(item.direction).toLowerCase() === "output" ? "output" : text(item.direction).toLowerCase() === "input" ? "input" : defaultDirection;
          if (parsed.prefix === "X" && direction !== "input") errors.push(address + " 是输入地址，direction 必须是 input");
          if (parsed.prefix === "Y" && direction !== "output") errors.push(address + " 是输出地址，direction 必须是 output");
          if (parsed.prefix === "M" || parsed.prefix === "T" || parsed.prefix === "C") {
            warnings.push(address + " 通常作为内部软元件，建议放在 tags 而不是 io");
          }
          project.io.push({
            address,
            name: text(item.name) || address,
            comment: text(item.comment),
            direction,
            type: parsed.prefix === "D" ? "word" : "bool",
            activeLow: item.activeLow === true,
            initial: parsed.prefix === "D" ? finiteNumber(item.initial, 0) : item.initial === true
          });
        }
        const rawTags = Array.isArray(source.tags) ? source.tags : [];
        const tagSeen = /* @__PURE__ */ new Map();
        for (let index = 0; index < rawTags.length; index += 1) {
          const item = rawTags[index];
          const path = "tags[" + index + "]";
          if (!item || typeof item !== "object") {
            errors.push(path + " 必须是对象");
            continue;
          }
          const address = normalizeAddress(item.address || item.device);
          const parsed = parseAddress(address);
          if (!parsed) {
            errors.push(path + " 的地址无效：" + (item.address || item.device));
            continue;
          }
          if (ioSeen.has(address) || tagSeen.has(address)) {
            errors.push("地址重复声明：" + address);
            continue;
          }
          tagSeen.set(address, true);
          const kind = kindOfPrefix(parsed.prefix);
          const rawType = text(item.type).toLowerCase();
          if (kind === "bool" && rawType && rawType !== "bool" && rawType !== "boolean") {
            errors.push(address + " 是位软元件，type 必须是 bool");
          }
          if (kind === "word" && rawType && rawType !== "word" && rawType !== "int" && rawType !== "number") {
            errors.push(address + " 是字软元件，type 必须是 word");
          }
          if (kind === "timer" && rawType && rawType !== "timer") {
            errors.push(address + " 是定时器，type 必须是 timer");
          }
          if (kind === "counter" && rawType && rawType !== "counter") {
            errors.push(address + " 是计数器，type 必须是 counter");
          }
          project.tags.push({
            address,
            name: text(item.name) || address,
            comment: text(item.comment),
            kind,
            initial: kind === "word" ? finiteNumber(item.initial, 0) : kind === "bool" ? item.initial === true : 0,
            presetMs: kind === "timer" ? Math.max(0, Math.round(finiteNumber(item.presetMs, 0))) : void 0,
            preset: kind === "counter" ? Math.max(1, Math.floor(finiteNumber(item.preset, 1))) : void 0
          });
        }
        const rawRungs = Array.isArray(source.rungs) ? source.rungs : Array.isArray(source.program && source.program.rungs) ? source.program.rungs : [];
        if (rawRungs.length === 0) warnings.push("项目还没有梯形图 rung，只能作为 IO 清单查看");
        const rungIds = /* @__PURE__ */ new Set();
        for (let index = 0; index < rawRungs.length; index += 1) {
          const item = rawRungs[index];
          const path = "rungs[" + index + "]";
          if (!item || typeof item !== "object") {
            errors.push(path + " 必须是对象");
            continue;
          }
          const id = text(item.id) || "R" + String(index + 1).padStart(3, "0");
          if (rungIds.has(id)) errors.push("rung id 重复：" + id);
          rungIds.add(id);
          const condition = normalizeCondition(item.conditions !== void 0 ? item.conditions : item.condition !== void 0 ? item.condition : item.logic, path + ".conditions", errors);
          const rawOutputs = Array.isArray(item.outputs) ? item.outputs : item.output ? [item.output] : [];
          if (rawOutputs.length === 0) errors.push(path + " 至少需要一个输出（coil / set / reset / ton / tof / ctu / move / add / sub）");
          const outputs = [];
          for (let outputIndex = 0; outputIndex < rawOutputs.length; outputIndex += 1) {
            const output = normalizeOutput(rawOutputs[outputIndex], path + ".outputs[" + outputIndex + "]", errors, warnings);
            if (output) outputs.push(output);
          }
          project.rungs.push({
            id,
            comment: text(item.comment),
            condition,
            outputs
          });
        }
        const rawScenarios = Array.isArray(source.scenarios) ? source.scenarios : source.scenario ? [source.scenario] : [];
        const scenarioIds = /* @__PURE__ */ new Set();
        for (let index = 0; index < rawScenarios.length; index += 1) {
          const item = rawScenarios[index];
          const path = "scenarios[" + index + "]";
          if (!item || typeof item !== "object") {
            errors.push(path + " 必须是对象");
            continue;
          }
          const id = text(item.id) || "S" + (index + 1);
          if (scenarioIds.has(id)) errors.push("场景 id 重复：" + id);
          scenarioIds.add(id);
          const events = [];
          const rawEvents = Array.isArray(item.events) ? item.events : [];
          for (let eventIndex = 0; eventIndex < rawEvents.length; eventIndex += 1) {
            const event = rawEvents[eventIndex];
            if (!event || typeof event !== "object") {
              errors.push(path + ".events[" + eventIndex + "] 必须是对象");
              continue;
            }
            const address = normalizeAddress(event.device || event.address);
            if (!parseAddress(address)) {
              errors.push(path + ".events[" + eventIndex + "] 的地址无效：" + (event.device || event.address));
              continue;
            }
            const atMs = Math.max(0, Math.round(finiteNumber(event.atMs !== void 0 ? event.atMs : event.at, 0)));
            const value = isWordDevice(address) ? finiteNumber(event.value, 0) : parseBool(event.value);
            events.push({ atMs, device: address, value });
          }
          events.sort((a, b) => a.atMs - b.atMs);
          const expect = [];
          const rawExpect = Array.isArray(item.expect) ? item.expect : Array.isArray(item.assertions) ? item.assertions : [];
          for (let expectIndex = 0; expectIndex < rawExpect.length; expectIndex += 1) {
            const assertion = rawExpect[expectIndex];
            if (!assertion || typeof assertion !== "object") {
              errors.push(path + ".expect[" + expectIndex + "] 必须是对象");
              continue;
            }
            const address = normalizeAddress(assertion.device || assertion.address);
            if (!parseAddress(address)) {
              errors.push(path + ".expect[" + expectIndex + "] 的地址无效：" + (assertion.device || assertion.address));
              continue;
            }
            const atMs = Math.max(0, Math.round(finiteNumber(assertion.atMs !== void 0 ? assertion.atMs : assertion.at, 0)));
            const value = isNumericDevice(address) ? finiteNumber(assertion.value, 0) : parseBool(assertion.value);
            expect.push({
              atMs,
              device: address,
              op: text(assertion.op) || "==",
              value,
              comment: text(assertion.comment || assertion.name)
            });
          }
          expect.sort((a, b) => a.atMs - b.atMs);
          project.scenarios.push({
            id,
            name: text(item.name) || id,
            description: text(item.description),
            durationMs: Math.max(1, Math.round(finiteNumber(item.durationMs, 1e4))),
            events,
            expect
          });
        }
        const rawWatch = Array.isArray(source.watch) ? source.watch : [];
        for (const item of rawWatch) {
          const address = normalizeAddress(item);
          if (parseAddress(address)) uniquePush(project.watch, address);
        }
        return { project, errors, warnings };
      }
      function parseBool(value) {
        if (typeof value === "boolean") return value;
        if (typeof value === "number") return value !== 0;
        if (typeof value === "string") {
          const lower = value.trim().toLowerCase();
          if (["true", "1", "on", "yes", "高", "导通"].includes(lower)) return true;
          return false;
        }
        return false;
      }
      function buildCompiled(project, errors, warnings) {
        const devices = /* @__PURE__ */ new Map();
        const addDevice = (entry) => {
          devices.set(entry.address, entry);
        };
        for (const item of project.io) {
          addDevice({
            address: item.address,
            prefix: parseAddress(item.address).prefix,
            kind: parseAddress(item.address).prefix === "D" ? "word" : "bool",
            direction: item.direction,
            name: item.name,
            comment: item.comment,
            initial: item.initial,
            declared: "io"
          });
        }
        for (const item of project.tags) {
          addDevice({
            address: item.address,
            prefix: parseAddress(item.address).prefix,
            kind: item.kind,
            direction: "internal",
            name: item.name,
            comment: item.comment,
            initial: item.initial,
            presetMs: item.presetMs,
            preset: item.preset,
            declared: "tag"
          });
        }
        const referenced = /* @__PURE__ */ new Set();
        const written = /* @__PURE__ */ new Map();
        const timerModes = /* @__PURE__ */ new Map();
        const timerDriven = /* @__PURE__ */ new Set();
        const counterDriven = /* @__PURE__ */ new Set();
        const counterResets = /* @__PURE__ */ new Map();
        const touch = (address, path) => {
          referenced.add(address);
          if (devices.has(address)) return devices.get(address);
          const parsed = parseAddress(address);
          if (!parsed) {
            errors.push(path + " 的地址无效：" + address);
            return null;
          }
          const kind = kindOfPrefix(parsed.prefix);
          if (kind === "timer" || kind === "counter") {
            const placeholder = {
              address,
              prefix: parsed.prefix,
              kind,
              direction: "internal",
              name: address,
              comment: "",
              initial: 0,
              presetMs: void 0,
              preset: void 0,
              declared: "inferred"
            };
            addDevice(placeholder);
            warnings.push(address + " 未显式声明，已先按" + (kind === "timer" ? "定时器" : "计数器") + "占位；请确认有 ton/tof 或 ctu 输出驱动");
            return placeholder;
          }
          warnings.push(address + " 未显式声明，已按 " + (kind === "word" ? "字软元件" : "位软元件") + " 推断（建议补进 io/tags）");
          const entry = {
            address,
            prefix: parsed.prefix,
            kind,
            direction: parsed.prefix === "X" ? "input" : parsed.prefix === "Y" ? "output" : "internal",
            name: address,
            comment: "",
            initial: kind === "word" ? 0 : false,
            declared: "inferred"
          };
          addDevice(entry);
          return entry;
        };
        const visitCondition = (node, path) => {
          if (!node) return;
          if (node.type === "contact") {
            touch(node.device, path);
            return;
          }
          if (node.type === "compare") {
            touch(node.left, path);
            if (node.rightKind === "device") touch(node.right, path);
            return;
          }
          if (node.items) node.items.forEach((item, index) => visitCondition(item, path + ".items[" + index + "]"));
        };
        const outputPrefixes = {
          coil: OUTPUT_BOOL_PREFIXES,
          set: OUTPUT_BOOL_PREFIXES,
          reset: OUTPUT_BOOL_PREFIXES,
          ton: /* @__PURE__ */ new Set(["T"]),
          tof: /* @__PURE__ */ new Set(["T"]),
          ctu: /* @__PURE__ */ new Set(["C"]),
          move: /* @__PURE__ */ new Set(["D"]),
          add: /* @__PURE__ */ new Set(["D"]),
          sub: /* @__PURE__ */ new Set(["D"])
        };
        for (let rungIndex = 0; rungIndex < project.rungs.length; rungIndex += 1) {
          const rung = project.rungs[rungIndex];
          visitCondition(rung.condition, "rungs[" + rungIndex + "].conditions");
          for (let outputIndex = 0; outputIndex < rung.outputs.length; outputIndex += 1) {
            const output = rung.outputs[outputIndex];
            const path = "rungs[" + rungIndex + "].outputs[" + outputIndex + "]";
            const parsed = parseAddress(output.device);
            const allowed = outputPrefixes[output.type];
            if (!parsed || !allowed.has(parsed.prefix)) {
              errors.push(path + " 的 " + output.type + " 不能驱动 " + output.device + "；允许的前缀是 " + Array.from(allowed).join("/"));
              continue;
            }
            if ((output.type === "ton" || output.type === "tof") && !devices.has(output.device)) {
              addDevice({
                address: output.device,
                prefix: "T",
                kind: "timer",
                direction: "internal",
                name: output.device,
                comment: "",
                initial: 0,
                presetMs: output.presetMs,
                declared: "output"
              });
            }
            if (output.type === "ctu" && !devices.has(output.device)) {
              addDevice({
                address: output.device,
                prefix: "C",
                kind: "counter",
                direction: "internal",
                name: output.device,
                comment: "",
                initial: 0,
                preset: output.preset,
                declared: "output"
              });
            }
            const entry = touch(output.device, path);
            if (entry && entry.kind === "word" && output.type !== "move" && output.type !== "add" && output.type !== "sub") {
              errors.push(path + " 需要位软元件，" + output.device + " 是字软元件");
            }
            if (output.type === "ton" || output.type === "tof") {
              const mode = output.type.toUpperCase();
              const previous2 = timerModes.get(output.device);
              if (previous2 && previous2 !== mode) errors.push(output.device + " 同时被 " + previous2 + " 与 " + mode + " 驱动，仿真无法同时满足");
              timerModes.set(output.device, mode);
              timerDriven.add(output.device);
              if (entry) {
                if (entry.presetMs === void 0) entry.presetMs = output.presetMs;
                else if (entry.presetMs !== output.presetMs) warnings.push(output.device + " 的 presetMs 在 tags（" + entry.presetMs + " ms）与输出块（" + output.presetMs + " ms）不一致，以输出块为准");
                entry.presetMs = output.presetMs;
              }
            }
            if (output.type === "ctu") {
              counterDriven.add(output.device);
              if (entry) {
                if (entry.preset === void 0) entry.preset = output.preset;
                else if (entry.preset !== output.preset) warnings.push(output.device + " 的 preset 在 tags（" + entry.preset + "）与输出块（" + output.preset + "）不一致，以输出块为准");
                entry.preset = output.preset;
              }
              if (output.reset) {
                visitCondition(output.reset, path + ".reset");
                counterResets.set(output.device, true);
              }
            }
            if (output.value && output.value.kind === "device") {
              const valueEntry = touch(output.value.value, path + ".value");
              if (valueEntry && valueEntry.kind !== "word") errors.push(path + " 的源值 " + output.value.value + " 必须是 D 字软元件");
            }
            const previous = written.get(output.device);
            const latching = output.type === "set" || output.type === "reset";
            if (previous) {
              if (!(previous.latching && latching)) {
                warnings.push(output.device + " 被多个输出驱动（" + previous.rung + " 与 rung " + rung.id + "），后执行的写入会覆盖前一个");
              }
            } else {
              written.set(output.device, { rung: "rung " + rung.id, latching });
            }
          }
        }
        for (const scenario of project.scenarios) {
          for (const event of scenario.events) {
            const entry = touch(event.device, "scenario " + scenario.id);
            if (entry && entry.kind === "word" && typeof event.value !== "number") errors.push(event.device + " 是字软元件，事件值必须是数字");
            if (entry && (entry.kind === "timer" || entry.kind === "counter")) errors.push(event.device + " 是定时器/计数器，场景事件只能强制 X/Y/M/D");
          }
          for (const assertion of scenario.expect) {
            touch(assertion.device, "scenario " + scenario.id);
            if (isNumericDevice(assertion.device)) {
              if (!["==", "!=", "<>", ">", ">=", "<", "<="].includes(assertion.op)) errors.push(assertion.device + " 的比较运算符无效：" + assertion.op);
            } else if (assertion.op !== "==" && assertion.op !== "!=" && assertion.op !== "<>") {
              errors.push(assertion.device + " 是位软元件，断言运算符只能是 == 或 <>");
            }
          }
        }
        if (project.watch.length === 0) {
          for (const entry of devices.values()) {
            if (entry.kind === "bool" && (entry.prefix === "X" || entry.prefix === "Y")) uniquePush(project.watch, entry.address);
          }
          for (const entry of devices.values()) {
            if (project.watch.length >= MAX_WATCH) break;
            if (entry.kind === "bool" && (entry.prefix === "M" || entry.prefix === "T" || entry.prefix === "C")) uniquePush(project.watch, entry.address);
          }
        } else {
          project.watch = project.watch.filter((address) => devices.has(address)).slice(0, MAX_WATCH);
        }
        const timerDevices = [];
        const counterDevices = [];
        for (const entry of devices.values()) {
          if (entry.kind === "timer") {
            if (entry.presetMs === void 0) {
              errors.push(entry.address + " 是定时器但没有 presetMs；请补充 tags 或 ton/tof 输出");
            }
            if (!timerDriven.has(entry.address)) warnings.push(entry.address + " 没有 ton/tof 输出驱动，触点会一直为 OFF");
            timerDevices.push(entry.address);
          }
          if (entry.kind === "counter") {
            if (entry.preset === void 0) {
              errors.push(entry.address + " 是计数器但没有 preset；请补充 tags 或 ctu 输出");
            }
            if (!counterDriven.has(entry.address)) warnings.push(entry.address + " 没有 ctu 输出驱动，触点会一直为 OFF");
            counterDevices.push(entry.address);
          }
        }
        const declaredAddresses = new Set(project.io.map((item) => item.address).concat(project.tags.map((item) => item.address)));
        for (const entry of devices.values()) {
          if (declaredAddresses.has(entry.address)) continue;
          if (entry.declared !== "inferred" && entry.declared !== "output") continue;
          if (entry.prefix === "X" || entry.prefix === "Y") {
            project.io.push({
              address: entry.address,
              name: entry.name,
              comment: entry.comment || "自动补全",
              direction: entry.direction,
              type: "bool",
              activeLow: false,
              initial: entry.initial === true
            });
            entry.declared = "io";
          } else {
            project.tags.push({
              address: entry.address,
              name: entry.name,
              comment: entry.comment || "自动补全",
              kind: entry.kind,
              initial: entry.initial,
              presetMs: entry.presetMs,
              preset: entry.preset
            });
            entry.declared = "tag";
          }
          declaredAddresses.add(entry.address);
        }
        if (project.rungs.length > 0) {
          const hasSafety = project.io.some((item) => /急停|安全|光栅|门|互锁|联锁|estop|e-stop|safety|guard/i.test(item.name + " " + item.comment));
          if (!hasSafety) warnings.push("未发现急停/安全门/光栅类输入；交付前请确认安全回路由独立硬件或安全 PLC 实现，不能只靠本程序");
          if (!project.io.some((item) => item.address.startsWith("X"))) warnings.push("没有声明任何 X 输入，仿真只能手动强制软元件");
        }
        const stats = {
          io: project.io.length,
          tags: project.tags.length,
          devices: devices.size,
          rungs: project.rungs.length,
          outputs: project.rungs.reduce((sum, rung) => sum + rung.outputs.length, 0),
          timers: timerDevices.length,
          counters: counterDevices.length,
          scenarios: project.scenarios.length,
          assertions: project.scenarios.reduce((sum, scenario) => sum + scenario.expect.length, 0),
          watch: project.watch.length
        };
        return {
          project,
          devices,
          timerModes,
          counterResets,
          stats,
          errors,
          warnings
        };
      }
      function analyzeProject2(raw) {
        const { project, errors, warnings } = normalizeProject(raw);
        const compiled = buildCompiled(project, errors, warnings);
        return {
          ok: compiled.errors.length === 0,
          compiled,
          project: compiled.project,
          errors: compiled.errors.slice(),
          warnings: compiled.warnings.slice(),
          stats: compiled.stats
        };
      }
      function ensureDevice(runtime, address) {
        return runtime.devices.get(address) || null;
      }
      function readBool3(runtime, address) {
        const entry = ensureDevice(runtime, address);
        if (!entry) return false;
        if (entry.kind === "bool") return runtime.bools[address] === true;
        if (entry.kind === "timer") return runtime.timers[address] ? runtime.timers[address].q === true : false;
        if (entry.kind === "counter") return runtime.counters[address] ? runtime.counters[address].q === true : false;
        return false;
      }
      function readWord(runtime, address) {
        const entry = ensureDevice(runtime, address);
        if (!entry || entry.kind !== "word") return 0;
        return runtime.words[address] || 0;
      }
      function readNumber3(runtime, address) {
        const entry = ensureDevice(runtime, address);
        if (!entry) return 0;
        if (entry.kind === "word") return runtime.words[address] || 0;
        if (entry.kind === "timer") return runtime.timers[address] ? runtime.timers[address].elapsedMs : 0;
        if (entry.kind === "counter") return runtime.counters[address] ? runtime.counters[address].value : 0;
        return readBool3(runtime, address) ? 1 : 0;
      }
      function readScalar(runtime, scalar) {
        if (!scalar) return 0;
        return scalar.kind === "device" ? readWord(runtime, scalar.value) : finiteNumber(scalar.value, 0);
      }
      function evaluateCondition2(node, runtime) {
        if (!node) return true;
        switch (node.type) {
          case "contact": {
            const value = readBool3(runtime, node.device);
            return node.mode === "NC" ? !value : value;
          }
          case "compare": {
            const left = readNumber3(runtime, node.left);
            const right = node.rightKind === "device" ? readNumber3(runtime, node.right) : node.right;
            switch (node.op) {
              case "=":
              case "==":
                return left === right;
              case "!=":
              case "<>":
                return left !== right;
              case ">":
                return left > right;
              case ">=":
                return left >= right;
              case "<":
                return left < right;
              case "<=":
                return left <= right;
              default:
                return false;
            }
          }
          case "and":
            return node.items.every((item) => evaluateCondition2(item, runtime));
          case "or":
            return node.items.some((item) => evaluateCondition2(item, runtime));
          case "always":
            return true;
          case "never":
            return false;
          default:
            return false;
        }
      }
      function writeBool(runtime, address, value) {
        const entry = ensureDevice(runtime, address);
        if (!entry || entry.kind !== "bool") return;
        if (entry.prefix !== "Y" && entry.prefix !== "M") return;
        runtime.bools[address] = value === true;
      }
      function executeOutput(runtime, output, condition) {
        switch (output.type) {
          case "coil":
            writeBool(runtime, output.device, condition);
            return;
          case "set":
            if (condition) writeBool(runtime, output.device, true);
            return;
          case "reset":
            if (condition) writeBool(runtime, output.device, false);
            return;
          case "ton": {
            const timer = runtime.timers[output.device];
            if (!timer) return;
            if (condition) {
              timer.elapsedMs = Math.min(timer.presetMs, timer.elapsedMs + runtime.scanMs);
              timer.q = timer.elapsedMs >= timer.presetMs;
            } else {
              timer.elapsedMs = 0;
              timer.q = false;
            }
            return;
          }
          case "tof": {
            const timer = runtime.timers[output.device];
            if (!timer) return;
            if (condition) {
              timer.elapsedMs = 0;
              timer.q = true;
            } else if (timer.q) {
              timer.elapsedMs = Math.min(timer.presetMs, timer.elapsedMs + runtime.scanMs);
              if (timer.elapsedMs >= timer.presetMs) timer.q = false;
            }
            return;
          }
          case "ctu": {
            const counter = runtime.counters[output.device];
            if (!counter) return;
            const reset = output.reset ? evaluateCondition2(output.reset, runtime) : false;
            if (reset) {
              counter.value = 0;
              counter.q = false;
              counter.prev = condition;
              return;
            }
            if (condition && !counter.prev) counter.value += 1;
            counter.q = counter.value >= counter.preset;
            counter.prev = condition;
            return;
          }
          case "move":
            if (condition) runtime.words[output.device] = readScalar(runtime, output.value);
            return;
          case "add":
            if (condition) runtime.words[output.device] = readWord(runtime, output.device) + readScalar(runtime, output.value);
            return;
          case "sub":
            if (condition) runtime.words[output.device] = readWord(runtime, output.device) - readScalar(runtime, output.value);
            return;
          default:
            return;
        }
      }
      function createRuntime2(raw) {
        const analysis = analyzeProject2(raw);
        if (!analysis.ok) throw new PlcProjectError(analysis.errors, analysis.warnings);
        const compiled = analysis.compiled;
        const runtime = {
          project: compiled.project,
          devices: compiled.devices,
          rungs: compiled.project.rungs,
          scenarios: compiled.project.scenarios,
          watch: compiled.project.watch.slice(),
          timerModes: compiled.timerModes,
          warnings: analysis.warnings.slice(),
          scanMs: compiled.project.scanMs,
          scan: 0,
          timeMs: 0,
          bools: {},
          words: {},
          timers: {},
          counters: {}
        };
        for (const entry of compiled.devices.values()) {
          if (entry.kind === "bool") runtime.bools[entry.address] = entry.initial === true;
          else if (entry.kind === "word") runtime.words[entry.address] = finiteNumber(entry.initial, 0);
          else if (entry.kind === "timer") runtime.timers[entry.address] = { elapsedMs: 0, q: false, presetMs: finiteNumber(entry.presetMs, 0) };
          else if (entry.kind === "counter") runtime.counters[entry.address] = { value: 0, q: false, prev: false, preset: finiteNumber(entry.preset, 1) };
        }
        return runtime;
      }
      function snapshotRuntime2(runtime) {
        const bools = {};
        const words = {};
        const timers = {};
        const counters = {};
        for (const entry of runtime.devices.values()) {
          if (entry.kind === "bool") bools[entry.address] = runtime.bools[entry.address] === true;
          else if (entry.kind === "word") words[entry.address] = runtime.words[entry.address] || 0;
          else if (entry.kind === "timer") {
            const timer = runtime.timers[entry.address];
            timers[entry.address] = { q: timer.q, elapsedMs: timer.elapsedMs, presetMs: timer.presetMs };
          } else if (entry.kind === "counter") {
            const counter = runtime.counters[entry.address];
            counters[entry.address] = { q: counter.q, value: counter.value, preset: counter.preset };
          }
        }
        return {
          timeMs: runtime.timeMs,
          scan: runtime.scan,
          scanMs: runtime.scanMs,
          bools,
          words,
          timers,
          counters,
          inputs: Object.fromEntries(Array.from(runtime.devices.values()).filter((entry) => entry.prefix === "X").map((entry) => [entry.address, bools[entry.address]])),
          outputs: Object.fromEntries(Array.from(runtime.devices.values()).filter((entry) => entry.prefix === "Y").map((entry) => [entry.address, bools[entry.address]]))
        };
      }
      function stepRuntime2(runtime) {
        for (const rung of runtime.rungs) {
          const condition = evaluateCondition2(rung.condition, runtime);
          for (const output of rung.outputs) executeOutput(runtime, output, condition);
        }
        runtime.scan += 1;
        runtime.timeMs = runtime.scan * runtime.scanMs;
        return snapshotRuntime2(runtime);
      }
      function applyEvent2(runtime, event) {
        const entry = runtime.devices.get(event.device);
        if (!entry) return;
        if (entry.kind === "bool") runtime.bools[event.device] = event.value === true;
        else if (entry.kind === "word") runtime.words[event.device] = finiteNumber(event.value, 0);
      }
      function compareExpectation(actual, op, expected) {
        switch (op) {
          case "=":
          case "==":
            return actual === expected;
          case "!=":
          case "<>":
            return actual !== expected;
          case ">":
            return actual > expected;
          case ">=":
            return actual >= expected;
          case "<":
            return actual < expected;
          case "<=":
            return actual <= expected;
          default:
            return false;
        }
      }
      function evaluateAssertion2(assertion, runtime) {
        const entry = runtime.devices.get(assertion.device);
        if (!entry) return { pass: false, actual: null };
        if (isNumericDevice(assertion.device)) {
          const actual2 = readNumber3(runtime, assertion.device);
          return { pass: compareExpectation(actual2, assertion.op, assertion.value), actual: actual2 };
        }
        const actual = readBool3(runtime, assertion.device);
        const expected = assertion.op === "<>" || assertion.op === "!=" ? !assertion.value : assertion.value;
        return { pass: actual === expected, actual };
      }
      function cloneTransitions2(transitions) {
        return Object.fromEntries(Object.entries(transitions).map(([key, value]) => [key, value.map((item) => ({ ...item }))]));
      }
      function runSimulation(raw, options = {}) {
        const runtime = createRuntime2(raw);
        const scenario = options.scenario || runtime.scenarios.find((item) => item.id === options.scenarioId) || null;
        const durationMs = clamp(Math.round(finiteNumber(options.durationMs, scenario ? scenario.durationMs : 1e4)), runtime.scanMs, MAX_SIM_MS);
        const sampleMs = clamp(Math.round(finiteNumber(options.sampleMs, 50)), runtime.scanMs, 1e3);
        const events = (Array.isArray(options.events) ? options.events : scenario ? scenario.events : []).slice().sort((a, b) => a.atMs - b.atMs);
        const expectations = (Array.isArray(options.expect) ? options.expect : scenario ? scenario.expect : []).slice().sort((a, b) => a.atMs - b.atMs);
        const assertionResults = expectations.map((assertion) => ({
          ...assertion,
          status: "pending",
          actual: null
        }));
        const transitions = {};
        for (const address of runtime.watch) {
          const entry = runtime.devices.get(address);
          if (!entry || entry.kind === "word") continue;
          transitions[address] = [{ t: 0, v: readBool3(runtime, address) }];
        }
        let eventIndex = 0;
        let nextSample = 0;
        const samples = [];
        while (runtime.timeMs < durationMs && runtime.scan < MAX_CYCLES) {
          while (eventIndex < events.length && events[eventIndex].atMs <= runtime.timeMs) {
            applyEvent2(runtime, events[eventIndex]);
            eventIndex += 1;
          }
          stepRuntime2(runtime);
          for (let index = 0; index < assertionResults.length; index += 1) {
            const result = assertionResults[index];
            if (result.status !== "pending" || result.atMs > runtime.timeMs) continue;
            const evaluated = evaluateAssertion2(result, runtime);
            result.actual = evaluated.actual;
            result.status = evaluated.pass ? "pass" : "fail";
            result.evaluatedAtMs = runtime.timeMs;
          }
          for (const [address, list] of Object.entries(transitions)) {
            const value = readBool3(runtime, address);
            if (list[list.length - 1].v !== value) {
              if (list.length < 1200) list.push({ t: runtime.timeMs, v: value });
            }
          }
          if (runtime.timeMs >= nextSample) {
            const sample = { t: runtime.timeMs, bools: {}, words: {} };
            for (const address of runtime.watch) {
              const entry = runtime.devices.get(address);
              if (!entry) continue;
              if (entry.kind === "word") sample.words[address] = readWord(runtime, address);
              else sample.bools[address] = readBool3(runtime, address);
            }
            samples.push(sample);
            nextSample += sampleMs;
          }
        }
        for (const result of assertionResults) {
          if (result.status === "pending") {
            result.status = "missed";
            result.actual = isNumericDevice(result.device) ? readNumber3(runtime, result.device) : readBool3(runtime, result.device);
            result.evaluatedAtMs = runtime.timeMs;
          }
        }
        const failed = assertionResults.filter((item) => item.status !== "pass").length;
        return {
          ok: failed === 0,
          name: runtime.project.name,
          controller: runtime.project.controller,
          scanMs: runtime.scanMs,
          durationMs,
          cycles: runtime.scan,
          scenario: scenario ? { id: scenario.id, name: scenario.name } : null,
          events: events.length,
          assertions: assertionResults,
          failed,
          summary: snapshotRuntime2(runtime),
          transitions: cloneTransitions2(transitions),
          samples,
          warnings: runtime.warnings
        };
      }
      function listProjectsInText(value) {
        if (typeof value !== "string") return [];
        return Array.from(value.matchAll(/[\w\u4e00-\u9fa5./\\-]+\.plc/gi)).map((match) => match[0]);
      }
      module.exports = {
        SCHEMA,
        DEFAULT_SCAN_MS,
        MIN_SCAN_MS,
        MAX_SCAN_MS,
        MAX_SIM_MS,
        ADDRESS_PATTERN,
        PlcProjectError,
        parseAddress,
        normalizeAddress,
        kindOfPrefix,
        isBoolDevice,
        isWordDevice,
        isNumericDevice,
        describeCondition,
        describeOutput,
        normalizeProject,
        analyzeProject: analyzeProject2,
        createRuntime: createRuntime2,
        stepRuntime: stepRuntime2,
        runSimulation,
        snapshotRuntime: snapshotRuntime2,
        evaluateCondition: evaluateCondition2,
        evaluateAssertion: evaluateAssertion2,
        readBool: readBool3,
        readWord,
        readNumber: readNumber3,
        applyEvent: applyEvent2,
        listProjectsInText
      };
    }
  });

  // plugins/fabbox/fabbox-plc/client/client.jsx
  var client_exports = {};
  __export(client_exports, {
    PluginIcon: () => PluginIcon,
    apply: () => apply,
    default: () => client_default
  });
  var import_react5 = __toESM(__require("react"));

  // plugins/fabbox/fabbox-plc/client/workbench.jsx
  var import_react4 = __toESM(__require("react"));
  var import_engine2 = __toESM(require_engine());

  // plugins/fabbox/fabbox-plc/client/icons.jsx
  var import_react = __toESM(__require("react"));
  var import_jsx_runtime = __require("react/jsx-runtime");
  var PATHS = {
    play: ["M8 5v14l11-7z"],
    pause: ["M8 5v14", "M16 5v14"],
    step: ["M5 5v14l9-7z", "M18 5v14"],
    reset: ["M3 12a9 9 0 1 0 3-6.7", "M3 4v5h5"],
    activity: ["M3 12h4l2.5-7 5 14 2.5-7H21"],
    table: ["M3 4h18v16H3z", "M3 10h18", "M9 10v10"],
    info: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 11v5", "M12 8h.01"],
    code: ["M8 8l-4 4 4 4", "M16 8l4 4-4 4", "M13 5l-2 14"],
    cpu: ["M6 6h12v12H6z", "M9 9h6v6H9z", "M9 2v4", "M15 2v4", "M9 18v4", "M15 18v4", "M2 9h4", "M18 9h4", "M2 15h4", "M18 15h4"],
    clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7v5l3 2"],
    alert: ["M10.3 3.7 2.4 18a2 2 0 0 0 1.8 3h15.6a2 2 0 0 0 1.8-3L13.7 3.7a2 2 0 0 0-3.4 0z", "M12 9v4", "M12 17h.01"],
    check: ["M20 6 9 17l-5-5"],
    x: ["M18 6 6 18", "M6 6l12 12"],
    timer: ["M10 2h4", "M12 14l3-3", "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z"],
    hash: ["M4 9h16", "M4 15h16", "M10 3 8 21", "M16 3l-2 18"],
    gauge: ["M20.5 15a9 9 0 1 0-17 0", "M12 12l4-3"],
    layers: ["M12 3 2 8l10 5 10-5-10-5z", "M2 13l10 5 10-5", "M2 18l10 5 10-5"],
    chevron: ["M6 9l6 6 6-6"],
    bolt: ["M13 2 4 14h7l-1 8 9-12h-7l1-8z"],
    chip: ["M9 3h6", "M9 21h6", "M3 9v6", "M21 9v6", "M6 6h12v12H6z"],
    file: ["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6"],
    search: ["M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z", "M21 21l-4.3-4.3"],
    target: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M12 12h.01"]
  };
  function Icon({ name, size = 14, strokeWidth = 1.8, className = "", fill = "none" }) {
    const paths = PATHS[name] || PATHS.info;
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      "svg",
      {
        className,
        width: size,
        height: size,
        viewBox: "0 0 24 24",
        fill,
        stroke: "currentColor",
        strokeWidth,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": "true",
        focusable: "false",
        children: paths.map((d, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d }, index))
      }
    );
  }

  // plugins/fabbox/fabbox-plc/client/ladder.jsx
  var import_react2 = __toESM(__require("react"));
  var import_engine = __toESM(require_engine());
  var import_jsx_runtime2 = __require("react/jsx-runtime");
  var { evaluateCondition, readBool, readNumber } = import_engine.default;
  var CONTACT_W = 56;
  var COMPARE_W = 112;
  var LEAF_H = 50;
  var SERIES_GAP = 10;
  var PARALLEL_GAP = 8;
  function useElementWidth(ref) {
    const [width, setWidth] = (0, import_react2.useState)(0);
    (0, import_react2.useEffect)(() => {
      const element = ref.current;
      if (!element) return;
      const measure = () => setWidth(element.getBoundingClientRect().width);
      measure();
      if (typeof ResizeObserver === "function") {
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
      }
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }, [ref]);
    return width;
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
        outY: layout.ports.outY + dy
      },
      symbols: layout.symbols.map((symbol) => ({ ...symbol, x: symbol.x + dx, y: symbol.y + dy })),
      wires: layout.wires.map((wire) => ({
        node: wire.node,
        points: wire.points.map(([x, y]) => [x + dx, y + dy])
      }))
    };
  }
  function layoutContact(node) {
    const centerY = LEAF_H / 2;
    return {
      w: CONTACT_W,
      h: LEAF_H,
      node,
      ports: { inX: 0, inY: centerY, outX: CONTACT_W, outY: centerY },
      symbols: [{ kind: "contact", node, x: 0, y: 0, w: CONTACT_W, h: LEAF_H }],
      wires: [
        { node, points: [[0, centerY], [17, centerY]] },
        { node, points: [[39, centerY], [CONTACT_W, centerY]] }
      ]
    };
  }
  function layoutCompare(node) {
    const centerY = LEAF_H / 2;
    return {
      w: COMPARE_W,
      h: LEAF_H,
      node,
      ports: { inX: 0, inY: centerY, outX: COMPARE_W, outY: centerY },
      symbols: [{ kind: "compare", node, x: 0, y: 0, w: COMPARE_W, h: LEAF_H }],
      wires: [
        { node, points: [[0, centerY], [3, centerY]] },
        { node, points: [[COMPARE_W - 3, centerY], [COMPARE_W, centerY]] }
      ]
    };
  }
  function layoutConstant(node, value) {
    const centerY = LEAF_H / 2;
    return {
      w: 42,
      h: LEAF_H,
      node,
      ports: { inX: 0, inY: centerY, outX: 42, outY: centerY },
      symbols: [{ kind: "constant", node, value, x: 0, y: 0, w: 42, h: LEAF_H }],
      wires: [{ node, points: [[0, centerY], [42, centerY]] }]
    };
  }
  function layoutCondition(node) {
    if (!node) return layoutConstant({ type: "always" }, "TRUE");
    if (node.type === "contact") return layoutContact(node);
    if (node.type === "compare") return layoutCompare(node);
    if (node.type === "always" || node.type === "never") return layoutConstant(node, node.type === "always" ? "TRUE" : "FALSE");
    if (node.type === "and") {
      const children = node.items.map(layoutCondition);
      const width = children.reduce((sum, child) => sum + child.w, 0) + SERIES_GAP * Math.max(0, children.length - 1);
      const height = Math.max(LEAF_H, ...children.map((child) => child.h));
      const symbols = [];
      const wires = [];
      const placed = [];
      let cursor = 0;
      children.forEach((child, index) => {
        const y = Math.round((height - child.h) / 2);
        const shifted = shiftLayout(child, cursor, y);
        placed.push(shifted);
        symbols.push(...shifted.symbols);
        wires.push(...shifted.wires);
        if (index > 0) {
          const previous = placed[index - 1];
          const midX = (previous.ports.outX + shifted.ports.inX) / 2;
          wires.push({
            node: child.node,
            points: [[previous.ports.outX, previous.ports.outY], [midX, previous.ports.outY], [midX, shifted.ports.inY], [shifted.ports.inX, shifted.ports.inY]]
          });
        }
        cursor += child.w + SERIES_GAP;
      });
      return {
        w: width,
        h: height,
        node,
        ports: { inX: placed[0].ports.inX, inY: placed[0].ports.inY, outX: placed[placed.length - 1].ports.outX, outY: placed[placed.length - 1].ports.outY },
        symbols,
        wires
      };
    }
    if (node.type === "or") {
      const children = node.items.map(layoutCondition);
      const width = Math.max(...children.map((child) => child.w)) + 20;
      const height = children.reduce((sum, child) => sum + child.h, 0) + PARALLEL_GAP * Math.max(0, children.length - 1);
      const symbols = [];
      const wires = [];
      const placed = [];
      let cursor = 0;
      const center = height / 2;
      children.forEach((child) => {
        const shifted = shiftLayout(child, 10, cursor);
        placed.push(shifted);
        symbols.push(...shifted.symbols);
        wires.push(...shifted.wires);
        const y = shifted.ports.inY;
        wires.push({ node: child.node, points: [[0, y], [shifted.ports.inX, y]] });
        wires.push({ node: child.node, points: [[shifted.ports.outX, y], [width, y]] });
        cursor += child.h + PARALLEL_GAP;
      });
      const firstY = placed[0].ports.inY;
      const lastY = placed[placed.length - 1].ports.inY;
      wires.push({ node, points: [[0, firstY], [0, lastY]] });
      wires.push({ node, points: [[width, firstY], [width, lastY]] });
      return {
        w: width,
        h: height,
        node,
        ports: { inX: 0, inY: center, outX: width, outY: center },
        symbols,
        wires
      };
    }
    return layoutConstant({ type: "never" }, "FALSE");
  }
  function layoutOutput(output, deviceMap) {
    const device = deviceMap.get(output.device);
    if (output.type === "ton" || output.type === "tof" || output.type === "ctu") {
      return { output, device, w: 152, h: 60, symbols: [{ kind: "block", output, x: 0, y: 0, w: 152, h: 60 }], ports: { inX: 0, inY: 30, outX: 152, outY: 30 } };
    }
    if (output.type === "move" || output.type === "add" || output.type === "sub") {
      return { output, device, w: 142, h: 54, symbols: [{ kind: "block", output, x: 0, y: 0, w: 142, h: 54 }], ports: { inX: 0, inY: 27, outX: 142, outY: 27 } };
    }
    return { output, device, w: 112, h: 40, symbols: [{ kind: "coil", output, x: 0, y: 0, w: 112, h: 40 }], ports: { inX: 77, inY: 20, outX: 103, outY: 20 } };
  }
  function outputIsLive(output, runtime) {
    if (!runtime) return false;
    try {
      if (output.type === "coil" || output.type === "set" || output.type === "reset") return readBool(runtime, output.device);
      if (output.type === "ton" || output.type === "tof" || output.type === "ctu") return readBool(runtime, output.device);
      return false;
    } catch {
      return false;
    }
  }
  function layoutRung(rung, deviceMap, geometry) {
    const condition = layoutCondition(rung.condition);
    const outputs = rung.outputs.map((output) => layoutOutput(output, deviceMap));
    const gap = 8;
    const outputsHeight = outputs.reduce((sum, output) => sum + output.h, 0) + gap * Math.max(0, outputs.length - 1);
    const height = Math.max(condition.h, outputsHeight, 44) + 10;
    const conditionY = Math.round((height - condition.h) / 2);
    const conditionLayout = shiftLayout(condition, 12, conditionY);
    const width = geometry.width || 520;
    const rightPad = Math.max(28, Math.round(width * 0.16));
    const maxOutputWidth = Math.max(112, ...outputs.map((output) => output.w));
    const outputsTop = Math.round((height - outputsHeight) / 2);
    const outputLayouts = [];
    let cursorY = outputsTop;
    for (const output of outputs) {
      outputLayouts.push({ ...output, x: width - output.w - rightPad, y: cursorY });
      cursorY += output.h + gap;
    }
    const wires = conditionLayout.wires.slice();
    const junctionX = width - maxOutputWidth - rightPad - 14;
    wires.push({ node: rung.condition, points: [[2, conditionLayout.ports.inY], [conditionLayout.ports.inX, conditionLayout.ports.inY]] });
    wires.push({ node: rung.condition, points: [[conditionLayout.ports.outX, conditionLayout.ports.outY], [junctionX, conditionLayout.ports.outY]] });
    for (const output of outputLayouts) {
      const inputY = output.y + output.ports.inY;
      wires.push({ node: rung.condition, points: [[junctionX, conditionLayout.ports.outY], [junctionX, inputY], [output.x + output.ports.inX, inputY]] });
      wires.push({ node: rung.condition, points: [[output.x + output.ports.outX, inputY], [width - 3, inputY]] });
    }
    const bayX = width - Math.max(152, maxOutputWidth) - rightPad - 12;
    return { w: width, h: height, bayX, condition: conditionLayout, outputs: outputLayouts, wires };
  }
  function Wire({ wire, runtime }) {
    let live = false;
    try {
      live = Boolean(runtime && wire.node && evaluateCondition(wire.node, runtime));
    } catch {
      live = false;
    }
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("polyline", { className: "fplc-wire" + (live ? " is-live" : ""), points: wire.points.map(([x, y]) => x + "," + y).join(" ") });
  }
  function ContactSymbol({ symbol, runtime, device }) {
    const node = symbol.node;
    let closed = false;
    try {
      closed = Boolean(runtime && evaluateCondition(node, runtime));
    } catch {
      closed = false;
    }
    const x = symbol.x;
    const y = symbol.y;
    const centerY = y + 25;
    const barLeft = x + 17;
    const barRight = x + 39;
    const barTop = centerY - 9;
    const barBottom = centerY + 9;
    const name = device && device.name && device.name !== node.device ? device.name : "";
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("g", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("line", { className: "fplc-contact-bar" + (closed ? " is-live" : ""), x1: barLeft, y1: barTop, x2: barLeft, y2: barBottom }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("line", { className: "fplc-contact-bar" + (closed ? " is-live" : ""), x1: barRight, y1: barTop, x2: barRight, y2: barBottom }),
      node.mode === "NC" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("line", { className: "fplc-contact-slash", x1: barLeft - 2, y1: barBottom + 2, x2: barRight + 2, y2: barTop - 2 }) : null,
      node.mode === "NO" && closed ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("line", { className: "fplc-contact-bridge", x1: barLeft, y1: centerY, x2: barRight, y2: centerY }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-device" + (closed ? " is-live" : ""), x: x + 28, y: y + 13, textAnchor: "middle", children: node.device }),
      name ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-device-name", x: x + 28, y: y + 46, textAnchor: "middle", children: name.length > 8 ? name.slice(0, 8) : name }) : null
    ] });
  }
  function CompareSymbol({ symbol, runtime, device }) {
    const node = symbol.node;
    let live = false;
    try {
      live = Boolean(runtime && evaluateCondition(node, runtime));
    } catch {
      live = false;
    }
    const x = symbol.x + 2;
    const y = symbol.y + 15;
    const w = symbol.w - 4;
    const h = 20;
    const right = node.rightKind === "device" ? node.right : String(node.right);
    const name = device && device.name && device.name !== node.device ? device.name : "";
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("g", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { className: "fplc-compare-box" + (live ? " is-live" : ""), x, y, width: w, height: h, rx: 4 }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-compare-text" + (live ? " is-live" : ""), x: x + 6, y: y + 14, children: node.left + " " + node.op + " " + right }),
      name ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-device-name", x: symbol.x + symbol.w / 2, y: symbol.y + 46, textAnchor: "middle", children: name.length > 10 ? name.slice(0, 10) : name }) : null
    ] });
  }
  function ConstantSymbol({ symbol }) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("g", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { className: "fplc-compare-box", x: symbol.x + 4, y: symbol.y + 18, width: symbol.w - 8, height: 14, rx: 3 }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-constant", x: symbol.x + symbol.w / 2, y: symbol.y + 28, textAnchor: "middle", children: symbol.value })
    ] });
  }
  function CoilSymbol({ output, device, x, y, w, h, runtime }) {
    const live = outputIsLive(output, runtime);
    const centerY = y + h / 2;
    const glyphX = x + w - 20;
    const name = device && device.name && device.name !== output.device ? device.name : "";
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("g", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { className: "fplc-block-led" + (live ? " is-live" : ""), cx: x + 5, cy: centerY - 6, r: 1.9 }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { className: "fplc-coil-gap", x: glyphX - 15, y: centerY - 5, width: 26, height: 10, rx: 1 }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { className: "fplc-coil" + (live ? " is-live" : ""), d: "M " + (glyphX - 6) + " " + (centerY - 8) + " C " + (glyphX - 15) + " " + (centerY - 8) + ", " + (glyphX - 15) + " " + (centerY + 8) + ", " + (glyphX - 6) + " " + (centerY + 8) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { className: "fplc-coil" + (live ? " is-live" : ""), d: "M " + (glyphX + 2) + " " + (centerY - 8) + " C " + (glyphX + 11) + " " + (centerY - 8) + ", " + (glyphX + 11) + " " + (centerY + 8) + ", " + (glyphX + 2) + " " + (centerY + 8) }),
      output.type === "set" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-coil-mark" + (live ? " is-live" : ""), x: glyphX - 2, y: centerY - 10, textAnchor: "middle", children: "S" }) : null,
      output.type === "reset" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-coil-mark" + (live ? " is-live" : ""), x: glyphX - 2, y: centerY - 10, textAnchor: "middle", children: "R" }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-coil-label" + (live ? " is-live" : ""), x: x + 12, y: centerY - 5, children: output.device }),
      name ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-coil-name", x: x + 12, y: centerY + 14, children: name.length > 9 ? name.slice(0, 9) : name }) : null
    ] });
  }
  function blockTitle(output) {
    if (output.type === "ton" || output.type === "tof") return output.device;
    if (output.type === "ctu") return output.device;
    return output.device;
  }
  function blockKind(output) {
    if (output.type === "ton") return "TON";
    if (output.type === "tof") return "TOF";
    if (output.type === "ctu") return "CTU";
    if (output.type === "move") return "MOVE";
    if (output.type === "add") return "ADD";
    if (output.type === "sub") return "SUB";
    return "";
  }
  function blockSub(output, runtime) {
    if (output.type === "ton" || output.type === "tof") return "PT " + output.presetMs + " ms";
    if (output.type === "ctu") {
      let current = "";
      try {
        current = runtime ? " · " + readNumber(runtime, output.device) : "";
      } catch {
        current = "";
      }
      return "PV " + output.preset + current;
    }
    if (output.type === "move") return "← " + (output.value.kind === "device" ? output.value.value : output.value.value);
    if (output.type === "add") return "+ " + (output.value.kind === "device" ? output.value.value : output.value.value);
    if (output.type === "sub") return "− " + (output.value.kind === "device" ? output.value.value : output.value.value);
    return "";
  }
  function BlockSymbol({ output, device, x, y, w, h, runtime }) {
    const live = outputIsLive(output, runtime);
    const name = device && device.name && device.name !== output.device ? device.name : "";
    const headerH = 20;
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("g", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { className: "fplc-block-body" + (live ? " is-live" : ""), x: x + 1, y: y + 2, width: w - 2, height: h - 4, rx: 5 }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { className: "fplc-block-head" + (live ? " is-live" : ""), d: "M " + (x + 1) + " " + (y + 7) + " Q " + (x + 1) + " " + (y + 2) + " " + (x + 6) + " " + (y + 2) + " H " + (x + w - 6) + " Q " + (x + w - 1) + " " + (y + 2) + " " + (x + w - 1) + " " + (y + 7) + " V " + (y + headerH) + " H " + (x + 1) + " Z" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-block-title" + (live ? " is-live" : ""), x: x + 8, y: y + 14, children: blockTitle(output) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-block-kind", x: x + w - 8, y: y + 14, textAnchor: "end", children: blockKind(output) }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { className: "fplc-block-led" + (live ? " is-live" : ""), cx: x + w - 9, cy: y + 27, r: 1.9 }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-block-sub", x: x + 8, y: y + 33, children: blockSub(output, runtime) }),
      name ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("text", { className: "fplc-block-name", x: x + 8, y: y + h - 10, children: name.length > 12 ? name.slice(0, 12) : name }) : null
    ] });
  }
  function Rung({ rung, index, deviceMap, runtime, geometry }) {
    const layout = (0, import_react2.useMemo)(() => layoutRung(rung, deviceMap, geometry), [rung, deviceMap, geometry]);
    let conditionLive = false;
    try {
      conditionLive = Boolean(runtime && evaluateCondition(rung.condition, runtime));
    } catch {
      conditionLive = false;
    }
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "fplc-rung" + (conditionLive ? " is-live" : ""), children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "fplc-rung-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "fplc-rung-no", children: String(index + 1).padStart(2, "0") }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "fplc-rung-comment", children: rung.comment || "未命名逻辑" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "fplc-rung-chip", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "fplc-rung-live-dot" }),
          conditionLive ? "导通" : "断开"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "fplc-rung-canvas", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { className: "fplc-svg", viewBox: "0 0 " + layout.w + " " + layout.h, role: "img", "aria-label": "Rung " + rung.id + " " + (rung.comment || ""), children: [
        layout.bayX > 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { className: "fplc-output-bay", x: layout.bayX, y: 2, width: Math.max(0, layout.w - layout.bayX - 3), height: layout.h - 4, rx: 4 }) : null,
        layout.bayX > 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("line", { className: "fplc-output-bay-rule", x1: layout.bayX, y1: 4, x2: layout.bayX, y2: layout.h - 4 }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("line", { className: "fplc-rail", x1: 2, y1: 5, x2: 2, y2: layout.h - 5 }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("line", { className: "fplc-rail", x1: layout.w - 3, y1: 5, x2: layout.w - 3, y2: layout.h - 5 }),
        layout.wires.map((wire, wireIndex) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Wire, { wire, runtime }, "w" + wireIndex)),
        layout.condition.symbols.map((symbol, symbolIndex) => {
          if (symbol.kind === "contact") return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ContactSymbol, { symbol, runtime, device: deviceMap.get(symbol.node.device) }, "c" + symbolIndex);
          if (symbol.kind === "compare") return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(CompareSymbol, { symbol, runtime, device: deviceMap.get(symbol.node.left) }, "m" + symbolIndex);
          return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ConstantSymbol, { symbol }, "k" + symbolIndex);
        }),
        layout.outputs.map((output, outputIndex) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("g", { transform: "translate(" + output.x + " " + output.y + ")", children: output.symbols.map((symbol) => symbol.kind === "coil" ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(CoilSymbol, { output: output.output, device: output.device, x: 0, y: 0, w: output.w, h: output.h, runtime }, "coil") : /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(BlockSymbol, { output: output.output, device: output.device, x: 0, y: 0, w: output.w, h: output.h, runtime }, "block")) }, "o" + outputIndex))
      ] }) })
    ] });
  }
  function LadderView({ project, deviceMap, runtime }) {
    const programRef = (0, import_react2.useRef)(null);
    const measured = useElementWidth(programRef);
    const available = measured > 0 ? Math.max(320, measured - 12) : 560;
    const rungs = project && Array.isArray(project.rungs) ? project.rungs : [];
    const geometry = (0, import_react2.useMemo)(() => {
      if (!rungs.length) return { conditionWidth: 0, width: available };
      let conditionWidth = 0;
      let maxOutputWidth = 112;
      for (const rung of rungs) {
        conditionWidth = Math.max(conditionWidth, layoutCondition(rung.condition).w);
        for (const output of rung.outputs) maxOutputWidth = Math.max(maxOutputWidth, layoutOutput(output, deviceMap).w);
      }
      const rightPad = Math.max(28, Math.round(available * 0.16));
      const minimum = 12 + conditionWidth + 28 + maxOutputWidth + rightPad;
      return { conditionWidth, width: Math.max(available, minimum) };
    }, [rungs, deviceMap, available]);
    if (!rungs.length) {
      return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "fplc-content", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "fplc-empty", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "fplc-empty-icon", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M3 6h18M3 12h18M3 18h18" }) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("strong", { children: "还没有梯形图" }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { children: [
          "在对话中让 Agent 用 ",
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("code", { children: "plc_generate" }),
          " 写入 rung，或补充 IO 与动作顺序后重新生成。"
        ] })
      ] }) });
    }
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "fplc-content", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("section", { className: "fplc-program", ref: programRef, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "fplc-program-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "fplc-program-title", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { width: "11", height: "11", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M3 6h18M3 12h18M3 18h18" }) }),
          "程序列表"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "fplc-program-meta", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("b", { children: rungs.length }),
          " 条 rung · ",
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("b", { children: project.scanMs }),
          " ms 扫描"
        ] })
      ] }),
      rungs.map((rung, index) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Rung, { rung, index, deviceMap, runtime, geometry }, rung.id))
    ] }) });
  }

  // plugins/fabbox/fabbox-plc/client/waveform.jsx
  var import_react3 = __toESM(__require("react"));
  var import_jsx_runtime3 = __require("react/jsx-runtime");
  var TOP_PAD = 36;
  var BOTTOM_PAD = 26;
  var RIGHT_PAD = 12;
  function useWidth(ref) {
    const [width, setWidth] = (0, import_react3.useState)(560);
    (0, import_react3.useEffect)(() => {
      const element = ref.current;
      if (!element) return;
      const measure = () => setWidth(Math.max(240, element.getBoundingClientRect().width));
      measure();
      if (typeof ResizeObserver === "function") {
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
      }
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }, [ref]);
    return width;
  }
  function formatTime(timeMs) {
    if (timeMs >= 1e3) {
      const seconds = timeMs / 1e3;
      return (seconds >= 10 ? seconds.toFixed(0) : seconds.toFixed(1)) + "s";
    }
    return Math.round(timeMs) + "ms";
  }
  function signalIntervals(points, durationMs) {
    const sorted = points.filter((point) => Number.isFinite(point.t) && point.t >= 0).slice().sort((a, b) => a.t - b.t);
    let level = sorted.length > 0 && sorted[0].t === 0 ? sorted[0].v === true : false;
    let openedAt = level ? 0 : null;
    const intervals = [];
    for (const point of sorted) {
      if (point.t <= 0) continue;
      const next = point.v === true;
      if (next === level) continue;
      if (level && openedAt !== null) intervals.push([openedAt, point.t]);
      level = next;
      openedAt = level ? point.t : null;
    }
    if (level && openedAt !== null) intervals.push([openedAt, durationMs]);
    return intervals;
  }
  function Waveform({ transitions, watch, durationMs, events, assertions, deviceMap, compact }) {
    const wrapRef = (0, import_react3.useRef)(null);
    const width = useWidth(wrapRef);
    const rows = (watch || []).filter((address) => Array.isArray(transitions && transitions[address]) && transitions[address].length > 0);
    const labelWidth = compact ? 64 : 104;
    const rowHeight = compact ? 26 : 30;
    const chartLeft = labelWidth + 8;
    const chartRight = width - RIGHT_PAD;
    const chartWidth = Math.max(80, chartRight - chartLeft);
    const height = TOP_PAD + Math.max(1, rows.length) * rowHeight + BOTTOM_PAD;
    const chartBottom = TOP_PAD + Math.max(1, rows.length) * rowHeight;
    const pointX = (timeMs) => chartLeft + Math.max(0, Math.min(1, timeMs / Math.max(1, durationMs))) * chartWidth;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(durationMs * ratio));
    if (!rows.length) {
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { ref: wrapRef, className: "fplc-empty", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "fplc-empty-icon", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("svg", { width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("path", { d: "M3 12h4l2-6 4 12 2-6h6" }) }) }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("strong", { children: "没有可绘制的数字量" }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "在上方选择 X/Y/M/T/C 位，运行时序后会显示跳变。" })
      ] });
    }
    return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { ref: wrapRef, className: "fplc-wave-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("svg", { className: "fplc-wave", viewBox: "0 0 " + width + " " + height, role: "img", "aria-label": "PLC 数字量时序图", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("rect", { className: "fplc-wave-label-zone", x: "0", y: TOP_PAD, width: labelWidth, height: chartBottom - TOP_PAD }),
      assertions && assertions.length ? assertions.map((assertion, index) => {
        const x = pointX(assertion.atMs);
        const status = assertion.status || "pending";
        return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("g", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("title", { children: "断言 " + assertion.atMs + " ms · " + assertion.device + " " + assertion.op + " " + assertion.value + " · " + (status === "pass" ? "通过" : status === "fail" ? "失败" : status === "missed" ? "未到时刻" : "待运行") }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("rect", { className: "fplc-wave-assert is-" + status, x: x - 3, y: TOP_PAD - 23, width: "6", height: "6", rx: "2" })
        ] }, "assert" + index);
      }) : null,
      events && events.length ? events.map((event, index) => {
        const x = pointX(event.atMs);
        const device = deviceMap && deviceMap.get(event.device);
        return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("g", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("title", { children: (event.atMs / 1e3).toFixed(2) + " s · " + event.device + " = " + (typeof event.value === "boolean" ? event.value ? "ON" : "OFF" : event.value) + (device ? " · " + device.name : "") }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("line", { className: "fplc-wave-event", x1: x, y1: TOP_PAD - 11, x2: x, y2: TOP_PAD - 4 })
        ] }, "event" + index);
      }) : null,
      ticks.map((tick, index) => {
        const x = pointX(tick);
        return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("g", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("line", { className: "fplc-wave-grid", x1: x, y1: TOP_PAD, x2: x, y2: chartBottom }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("text", { className: "fplc-wave-axis", x, y: height - 7, textAnchor: index === 0 ? "start" : index === ticks.length - 1 ? "end" : "middle", children: formatTime(tick) })
        ] }, "tick" + index);
      }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("line", { className: "fplc-wave-axis-rule", x1: chartLeft, y1: chartBottom, x2: chartRight, y2: chartBottom }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("line", { className: "fplc-wave-label-rule", x1: labelWidth, y1: TOP_PAD, x2: labelWidth, y2: chartBottom }),
      rows.map((address, rowIndex) => {
        const points = transitions[address] || [];
        const device = deviceMap && deviceMap.get(address);
        const top = TOP_PAD + rowIndex * rowHeight;
        const baseline = top + rowHeight - 8;
        const high = baseline - 9;
        const intervals = signalIntervals(points, durationMs);
        return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("g", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("line", { className: "fplc-wave-row", x1: chartLeft, y1: baseline, x2: chartRight, y2: baseline }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("text", { className: "fplc-wave-label", x: "6", y: top + 14, children: address }),
          !compact && device ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("text", { className: "fplc-wave-name", x: "6", y: top + 26, children: device.name && device.name !== address ? device.name.length > 9 ? device.name.slice(0, 9) : device.name : "" }) : null,
          intervals.map(([start, end], index) => {
            const x1 = pointX(start);
            const x2 = pointX(end);
            return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("g", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("line", { className: "fplc-wave-high", x1, y1: high, x2, y2: high }),
              start > 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("line", { className: "fplc-wave-edge", x1, y1: baseline, x2: x1, y2: high }) : null,
              end < durationMs ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("line", { className: "fplc-wave-edge", x1: x2, y1: baseline, x2, y2: high }) : null
            ] }, address + "-" + index);
          })
        ] }, address);
      })
    ] }) });
  }

  // plugins/fabbox/fabbox-plc/client/workbench.jsx
  var import_jsx_runtime4 = __require("react/jsx-runtime");
  var {
    analyzeProject,
    createRuntime,
    stepRuntime,
    snapshotRuntime,
    evaluateAssertion,
    readBool: readBool2,
    readNumber: readNumber2,
    applyEvent
  } = import_engine2.default;
  var TAB_ITEMS = [
    { id: "ladder", label: "梯形图", icon: "activity" },
    { id: "simulate", label: "仿真", icon: "play" },
    { id: "watch", label: "监视", icon: "table" },
    { id: "info", label: "说明", icon: "info" }
  ];
  var PREFIX_ORDER = { X: 0, Y: 1, M: 2, T: 3, C: 4, D: 5 };
  var MANUAL_DURATION = 12e4;
  function productName() {
    try {
      return window.__FABBOX__.useApp.getState().settings.brand.name || "Fabbox";
    } catch (error) {
      return "Fabbox";
    }
  }
  var WIDE_BREAKPOINT = 760;
  var COMPACT_BREAKPOINT = 560;
  function useElementWidth2(ref) {
    const [width, setWidth] = (0, import_react4.useState)(0);
    (0, import_react4.useEffect)(() => {
      const element = ref.current;
      if (!element) return;
      const measure = () => setWidth(element.getBoundingClientRect().width);
      measure();
      if (typeof ResizeObserver === "function") {
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
      }
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }, [ref]);
    return width;
  }
  function sortDevices(devices) {
    return Array.from(devices.values()).sort((a, b) => {
      const order = (PREFIX_ORDER[a.prefix] ?? 9) - (PREFIX_ORDER[b.prefix] ?? 9);
      if (order !== 0) return order;
      return Number(a.address.slice(1)) - Number(b.address.slice(1));
    });
  }
  function formatTime2(ms) {
    if (ms < 1e3) return Math.round(ms) + " ms";
    return (ms / 1e3).toFixed(2) + " s";
  }
  function formatValue(value) {
    if (typeof value === "boolean") return value ? "ON" : "OFF";
    if (value === void 0 || value === null) return "—";
    return String(value);
  }
  function deviceTypeLabel(entry) {
    if (!entry) return "—";
    if (entry.kind === "timer") return entry.prefix === "T" ? "TON" : "TOF";
    if (entry.kind === "counter") return "CTU";
    if (entry.kind === "word") return "INT";
    return "BOOL";
  }
  function statusMeta(running, snapshot, duration, hasRuntime) {
    if (!hasRuntime) return { label: "不可用", className: "is-ready" };
    if (running) return { label: "运行中", className: "is-running" };
    if (snapshot.timeMs >= duration) return { label: "已完成", className: "is-done" };
    if (snapshot.scan > 0) return { label: "已暂停", className: "is-paused" };
    return { label: "就绪", className: "is-ready" };
  }
  function initialAssertions(scenario) {
    if (!scenario) return [];
    return scenario.expect.map((assertion) => ({ ...assertion, status: "pending", actual: null }));
  }
  function initialTransitions(runtime, watch) {
    const transitions = {};
    for (const address of watch || []) {
      const entry = runtime && runtime.devices.get(address);
      if (!entry || entry.kind === "word") continue;
      let value = false;
      try {
        value = readBool2(runtime, address);
      } catch {
        value = false;
      }
      transitions[address] = [{ t: 0, v: value }];
    }
    return transitions;
  }
  function cloneTransitions(transitions) {
    return Object.fromEntries(Object.entries(transitions).map(([key, value]) => [key, value.map((point) => ({ ...point }))]));
  }
  function allBoolDevices(deviceMap) {
    return sortDevices(deviceMap).filter((entry) => entry.kind !== "word").map((entry) => entry.address);
  }
  function defaultWatch(project, deviceMap) {
    const declared = Array.isArray(project.watch) ? project.watch : [];
    const bools = allBoolDevices(deviceMap);
    const wanted = declared.filter((address) => bools.includes(address));
    const fallback = bools.filter((address) => address.startsWith("X") || address.startsWith("Y"));
    return Array.from(new Set(wanted.concat(fallback, bools))).slice(0, 12);
  }
  function shortPath(value, fallback = "") {
    const text = String(value || "").replace(/\\/g, "/");
    if (!text) return fallback;
    const parts = text.split("/").filter(Boolean);
    return parts.length > 3 ? "…/" + parts.slice(-3).join("/") : text;
  }
  function readEntryValue(entry, snapshot) {
    if (!entry) return null;
    if (entry.kind === "word") return snapshot.words[entry.address];
    if (entry.kind === "timer") return snapshot.timers[entry.address];
    if (entry.kind === "counter") return snapshot.counters[entry.address];
    return snapshot.bools[entry.address] === true;
  }
  function Header({ project, analysis, running, snapshot, duration, layout }) {
    const status = statusMeta(running, snapshot, duration, Boolean(project));
    const controller = project && project.controller ? project.controller : {};
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-emblem", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "cpu", size: 16 }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-head-main", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-title-row", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("h1", { className: "fplc-name", children: project ? project.name : "PLC 工作台" }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-meta", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-meta-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "chip", size: 10 }),
            controller.vendor || "generic",
            " · ",
            controller.model || "通用 PLC"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-meta-sep" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-meta-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "clock", size: 10 }),
            "扫描 ",
            project ? project.scanMs : "—",
            " ms"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-meta-sep" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-meta-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "activity", size: 10 }),
            analysis ? analysis.stats.rungs : 0,
            " rung · ",
            analysis ? analysis.stats.io : 0,
            " IO"
          ] })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-head-side", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-offline", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "bolt", size: 9 }),
          "离线仿真"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-status " + status.className, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-status-dot" }),
          status.label
        ] })
      ] })
    ] });
  }
  function Transport({ running, speed, scenarioId, scenarios, snapshot, duration, assertionStats, onPlay, onPause, onStep, onReset, onScenario, onSpeed, onOpenAssertions }) {
    const atEnd = snapshot.timeMs >= duration;
    const playLabel = running ? "暂停" : atEnd ? "重跑" : "运行";
    const scenarioName = scenarioId === "manual" ? "手动模式" : (scenarios.find((item) => item.id === scenarioId) || {}).name || scenarioId;
    const percent = assertionStats.total ? Math.round(assertionStats.passed / assertionStats.total * 100) : 0;
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-deck", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-transport", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
          "button",
          {
            type: "button",
            className: "fplc-play" + (running ? " is-running" : ""),
            onClick: running ? onPause : onPlay,
            "aria-label": running ? "暂停仿真" : atEnd ? "重新运行仿真" : "运行仿真",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: running ? "pause" : "play", size: 12 }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: playLabel })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-seg", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: "fplc-icon-btn", onClick: onStep, disabled: running || atEnd, "aria-label": "单步一个扫描周期", title: "单步一个扫描周期", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "step", size: 12 }) }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: "fplc-icon-btn", onClick: onReset, "aria-label": "复位仿真", title: "复位仿真", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "reset", size: 12 }) })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "fplc-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-field-label", children: "场景" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("select", { className: "fplc-select", value: scenarioId, onChange: (event) => onScenario(event.target.value), "aria-label": "仿真场景", title: scenarioName, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "manual", children: "手动模式" }),
          (scenarios || []).map((scenario) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: scenario.id, children: scenario.name }, scenario.id))
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "fplc-field", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-field-label", children: "速度" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("select", { className: "fplc-select", value: String(speed), onChange: (event) => onSpeed(Number(event.target.value)), "aria-label": "仿真速度", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "0.5", children: "0.5×" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "1", children: "1×" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "2", children: "2×" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "4", children: "4×" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-deck-spacer" }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-clock", title: "仿真时间与扫描周期数", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-clock-time", children: [
          (snapshot.timeMs / 1e3).toFixed(2),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("small", { children: "s" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-clock-meta", children: [
          snapshot.scan,
          " 周期"
        ] })
      ] }),
      assertionStats.total ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
        "button",
        {
          type: "button",
          className: "fplc-meter" + (assertionStats.failed ? " is-failed" : assertionStats.passed === assertionStats.total ? " is-pass" : " is-pending"),
          onClick: onOpenAssertions,
          title: "查看断言结果",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-meter-copy", children: "断言" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-meter-count", children: [
              assertionStats.passed,
              "/",
              assertionStats.total
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-meter-track", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-meter-fill", style: { width: percent + "%" } }) })
          ]
        }
      ) : /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-meter is-pending", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-meter-copy", children: "断言" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-meter-count", children: "—" })
      ] })
    ] });
  }
  function Tabs({ active, onChange, assertionStats }) {
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("nav", { className: "fplc-tabs", role: "tablist", "aria-label": "PLC 工作台页签", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-tabgroup", children: TAB_ITEMS.map((item) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
        "button",
        {
          type: "button",
          role: "tab",
          "aria-selected": active === item.id,
          className: "fplc-tab" + (active === item.id ? " is-active" : ""),
          onClick: () => onChange(item.id),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: item.icon, size: 11 }),
            item.label,
            item.id === "simulate" && assertionStats.total ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-tab-count", children: [
              assertionStats.passed,
              "/",
              assertionStats.total
            ] }) : null
          ]
        },
        item.id
      )) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-tabs-note", children: "扫描级离线仿真 · 不代表真机验收" })
    ] });
  }
  function SignalPill({ entry, value, onToggle }) {
    const output = entry.direction === "output";
    const className = "fplc-sig" + (output ? " is-out" : "") + (value ? " is-on" : "");
    const title = entry.address + " · " + entry.name + (entry.comment ? " · " + entry.comment : "");
    const content = /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-sig-led" }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-sig-addr", children: entry.address }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-sig-name", children: entry.name })
    ] });
    return output ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className, title, children: content }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className, onClick: () => onToggle(entry.address, !value), "aria-pressed": value, "aria-label": "切换输入 " + entry.address + " " + entry.name, title, children: content });
  }
  function SignalStrip({ devices, snapshot, onToggle }) {
    const inputs = devices.filter((entry) => entry.declared === "io" && entry.direction === "input");
    const outputs = devices.filter((entry) => entry.declared === "io" && entry.direction === "output");
    const stripRef = (0, import_react4.useRef)(null);
    const [edges, setEdges] = (0, import_react4.useState)({ left: false, right: false });
    const measureEdges = (0, import_react4.useCallback)(() => {
      const element = stripRef.current;
      if (!element) return;
      const left = element.scrollLeft > 2;
      const right = element.scrollLeft + element.clientWidth < element.scrollWidth - 2;
      setEdges((current) => current.left === left && current.right === right ? current : { left, right });
    }, []);
    (0, import_react4.useEffect)(() => {
      const element = stripRef.current;
      if (!element) return;
      measureEdges();
      if (typeof ResizeObserver === "function") {
        const observer = new ResizeObserver(measureEdges);
        observer.observe(element);
        return () => observer.disconnect();
      }
      window.addEventListener("resize", measureEdges);
      return () => window.removeEventListener("resize", measureEdges);
    }, [measureEdges, inputs.length, outputs.length]);
    if (!inputs.length && !outputs.length) {
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-strip-shell", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-strip", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-strip-empty", children: "项目没有声明 IO；可在监视页强制 X 点或让 Agent 补充 IO。" }) }) });
    }
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-strip-shell", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-strip", ref: stripRef, role: "group", "aria-label": "PLC 输入输出", onScroll: measureEdges, children: [
        inputs.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-strip-group", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-strip-label", children: "输入" }),
          inputs.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SignalPill, { entry, value: snapshot.bools[entry.address] === true, onToggle }, entry.address))
        ] }) : null,
        inputs.length && outputs.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-strip-divider" }) : null,
        outputs.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-strip-group", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-strip-label", children: "输出" }),
          outputs.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SignalPill, { entry, value: snapshot.bools[entry.address] === true, onToggle }, entry.address))
        ] }) : null
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-strip-fade is-left" + (edges.left ? " is-visible" : ""), "aria-hidden": "true" }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-strip-fade is-right" + (edges.right ? " is-visible" : ""), "aria-hidden": "true" })
    ] });
  }
  function SideSignal({ entry, value, onToggle }) {
    const output = entry.direction === "output";
    const content = /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-sig-led" }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-addr", children: entry.address }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-name", children: entry.name }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-state", children: value ? "ON" : "OFF" })
    ] });
    if (output) return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-side-sig is-out" + (value ? " is-on" : ""), title: entry.comment || entry.name, children: content });
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: "fplc-side-sig" + (value ? " is-on" : ""), onClick: () => onToggle(entry.address, !value), "aria-pressed": value, title: entry.comment || entry.name, children: content });
  }
  function SidePanel({ devices, snapshot, project, analysis, onToggle }) {
    const inputs = devices.filter((entry) => entry.declared === "io" && entry.direction === "input");
    const outputs = devices.filter((entry) => entry.declared === "io" && entry.direction === "output");
    const timers = devices.filter((entry) => entry.kind === "timer");
    const counters = devices.filter((entry) => entry.kind === "counter");
    const words = devices.filter((entry) => entry.kind === "word").slice(0, 4);
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("aside", { className: "fplc-side", "aria-label": "现场信号与运行监视", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "fplc-side-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-side-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-title", children: "现场信号" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-side-count", children: [
            inputs.length + outputs.length,
            " IO"
          ] })
        ] }),
        inputs.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-side-group", children: "输入" }) : null,
        inputs.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SideSignal, { entry, value: snapshot.bools[entry.address] === true, onToggle }, entry.address)),
        outputs.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-side-group", children: "输出" }) : null,
        outputs.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SideSignal, { entry, value: snapshot.bools[entry.address] === true, onToggle }, entry.address)),
        !inputs.length && !outputs.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-side-note", children: "没有声明 IO。" }) : null
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "fplc-side-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-side-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-title", children: "计时与计数" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-count", children: timers.length + counters.length })
        ] }),
        timers.map((entry) => {
          const timer = snapshot.timers[entry.address] || { elapsedMs: 0, presetMs: entry.presetMs || 0, q: false };
          const percent = timer.presetMs > 0 ? Math.min(100, Math.round(timer.elapsedMs / timer.presetMs * 100)) : 0;
          return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-side-block", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-side-block-top", children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-addr", children: entry.address }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-block-name", children: entry.name }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-block-value", children: timer.q ? "ON" : "OFF" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-side-progress", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { width: percent + "%" } }) }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-side-block-top", children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-side-block-name", children: [
                timer.elapsedMs,
                " / ",
                timer.presetMs,
                " ms"
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-block-value", children: entry.prefix === "T" ? "TON" : "TOF" })
            ] })
          ] }, entry.address);
        }),
        counters.map((entry) => {
          const counter = snapshot.counters[entry.address] || { value: 0, preset: entry.preset || 1, q: false };
          const percent = counter.preset > 0 ? Math.min(100, Math.round(counter.value / counter.preset * 100)) : 0;
          return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-side-block", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-side-block-top", children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-addr", children: entry.address }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-block-name", children: entry.name }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-block-value", children: counter.q ? "ON" : "OFF" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-side-progress", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { width: percent + "%" } }) }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-side-block-top", children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-side-block-name", children: [
                counter.value,
                " / ",
                counter.preset
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-block-value", children: "CTU" })
            ] })
          ] }, entry.address);
        }),
        !timers.length && !counters.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-side-note", children: "没有定时器或计数器。" }) : null
      ] }),
      words.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "fplc-side-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-side-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-title", children: "数据寄存器" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-count", children: words.length })
        ] }),
        words.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-side-sig", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-addr", children: entry.address }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-name", children: entry.name }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-side-state", children: formatValue(snapshot.words[entry.address]) })
        ] }, entry.address))
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-side-note", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: "离线扫描仿真" }),
        "固定 ",
        project.scanMs,
        " ms 推进，不连接真实 PLC；断言与波形只代表本机模型。"
      ] })
    ] });
  }
  function RunSummary({ snapshot, assertions, scenario, running, duration }) {
    const passed = assertions.filter((item) => item.status === "pass").length;
    const failed = assertions.filter((item) => item.status === "fail" || item.status === "missed").length;
    const total = assertions.length;
    const state = failed ? "is-fail" : running ? "is-running" : total && passed === total ? "is-pass" : "is-idle";
    const title = failed ? "断言未通过" : running ? "仿真运行中" : total && passed === total ? "全部断言通过" : total ? "等待运行" : "手动仿真";
    const subtitle = scenario ? scenario.name + " · " + formatTime2(duration) : "无预置场景 · 手动切换 X 输入";
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-run-summary " + state, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-run-state", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-run-icon", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: failed ? "alert" : running ? "activity" : total ? "check" : "target", size: 15 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-run-copy", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: title }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: subtitle })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-run-metrics", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-metric", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "时间" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: formatTime2(snapshot.timeMs) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-metric", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "周期" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: snapshot.scan })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-metric", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "断言" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("strong", { children: [
            passed,
            "/",
            total || "—"
          ] })
        ] })
      ] })
    ] });
  }
  function SimulationProgress({ snapshot, duration, running }) {
    if (!running && snapshot.timeMs <= 0) return null;
    const percent = Math.max(0, Math.min(100, Math.round(snapshot.timeMs / Math.max(1, duration) * 100)));
    const done = snapshot.timeMs >= duration;
    const label = done ? "仿真已完成" : "仿真进度";
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-sim-progress" + (done ? " is-done" : running ? " is-running" : ""), role: "progressbar", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": percent, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-sim-progress-label", children: label }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-sim-progress-track", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { width: percent + "%" } }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-sim-progress-duration", children: [
        formatTime2(snapshot.timeMs),
        " / ",
        formatTime2(duration)
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-sim-progress-percent", children: [
        percent,
        "%"
      ] })
    ] });
  }
  function AssertionLedger({ assertions }) {
    if (!assertions.length) {
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-empty", style: { padding: "16px 10px" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-empty-icon", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "target", size: 15 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: "没有断言" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { children: [
          "在项目的 ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: "scenarios[].expect" }),
          " 里补充期望，运行场景后会在扫描时刻结算。"
        ] })
      ] });
    }
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-ledger", children: assertions.map((assertion, index) => {
      const status = assertion.status || "pending";
      const meta = status === "pass" ? "通过" : status === "fail" ? "失败" : status === "missed" ? "未到时刻" : "待运行";
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-assert is-" + status, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-assert-icon", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: status === "pass" ? "check" : status === "fail" ? "x" : status === "missed" ? "clock" : "target", size: 11 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-assert-main", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-assert-line", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-assert-time", children: [
              assertion.atMs,
              " ms"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-assert-expr", children: [
              assertion.device,
              " ",
              assertion.op,
              " ",
              typeof assertion.value === "boolean" ? assertion.value ? "TRUE" : "FALSE" : assertion.value
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-assert-actual", children: status === "pending" ? "待运行" : meta + " · " + formatValue(assertion.actual) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-assert-note", children: assertion.comment || meta })
        ] })
      ] }, index);
    }) });
  }
  function WatchChips({ devices, watch, onToggle }) {
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-watch-chips", children: devices.map((address) => {
      const active = watch.includes(address);
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: "fplc-chip" + (active ? " is-on" : ""), onClick: () => onToggle(address), "aria-pressed": active, title: "切换时序监视 " + address, children: address }, address);
    }) });
  }
  function WavePanel({ transitions, watch, duration, events, assertions, deviceMap, boolDevices, onToggleWatch, compact }) {
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "fplc-panel", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-panel-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-panel-title", children: "数字量时序" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-panel-meta", children: "点击地址切换" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-panel-body", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-wave-toolbar", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(WatchChips, { devices: boolDevices, watch, onToggle: onToggleWatch }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-legend", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("i", {}),
              "ON"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("i", { className: "is-off" }),
              "OFF"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("i", { className: "is-event" }),
              "事件"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("i", { className: "is-assert" }),
              "断言"
            ] })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-wave-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Waveform, { transitions, watch, durationMs: duration, events, assertions, deviceMap, compact }) })
      ] })
    ] });
  }
  function EventsPanel({ events, deviceMap }) {
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "fplc-panel", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-panel-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-panel-title", children: "场景事件" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-panel-meta", children: [
          events.length,
          " 个"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-panel-body", children: events.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-timeline", children: events.map((event, index) => {
        const entry = deviceMap.get(event.device);
        return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-event", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-event-time", children: [
            event.atMs,
            " ms"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-event-rail", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-event-dot" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-event-line" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-event-body", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-event-device", children: event.device }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-event-value" + (event.value === true ? " is-on" : ""), children: typeof event.value === "boolean" ? event.value ? "ON" : "OFF" : event.value }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-event-name", children: entry ? entry.name : "" })
          ] })
        ] }, index);
      }) }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-hint", children: "手动模式没有预置事件；在上方输入条切换 X 点，或选择项目里的场景。" }) })
    ] });
  }
  function SimulateTab({ snapshot, assertions, transitions, watch, events, duration, scenario, running, onToggleWatch, deviceMap, onOpenLadder, compact }) {
    const boolDevices = allBoolDevices(deviceMap);
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-content", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SimulationProgress, { snapshot, duration, running }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(RunSummary, { snapshot, assertions, scenario, running, duration }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "fplc-panel", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-panel-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-panel-title", children: "断言账本" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-panel-meta", children: [
            assertions.filter((item) => item.status === "pass").length,
            "/",
            assertions.length,
            " 通过"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-panel-body", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(AssertionLedger, { assertions }) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(WavePanel, { transitions, watch, duration, events, assertions, deviceMap, boolDevices, onToggleWatch, compact }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(EventsPanel, { events, deviceMap }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { type: "button", className: "fplc-backlink", onClick: onOpenLadder, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "activity", size: 12 }),
        "回到梯形图查看实时导通状态"
      ] })
    ] });
  }
  function WatchValue({ entry, snapshot }) {
    const value = readEntryValue(entry, snapshot);
    if (entry.kind === "timer" && value) {
      const percent = value.presetMs > 0 ? Math.min(100, Math.round(value.elapsedMs / value.presetMs * 100)) : 0;
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-value", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-col-value", children: [
          value.elapsedMs,
          " / ",
          value.presetMs,
          " ms"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-bar", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { width: percent + "%" } }) })
      ] });
    }
    if (entry.kind === "counter" && value) {
      const percent = value.preset > 0 ? Math.min(100, Math.round(value.value / value.preset * 100)) : 0;
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-value", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-col-value", children: [
          value.value,
          " / ",
          value.preset
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-bar", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { width: percent + "%" } }) })
      ] });
    }
    const on = entry.kind === "bool" ? value === true : false;
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-value", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-value-dot" + (on ? " is-on" : "") }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-col-value" + (on ? " is-on" : ""), children: formatValue(value) })
    ] });
  }
  function WatchRow({ entry, snapshot, onToggle }) {
    const value = readEntryValue(entry, snapshot);
    const on = entry.kind === "bool" ? value === true : entry.kind === "timer" || entry.kind === "counter" ? value && value.q : false;
    const preset = entry.kind === "timer" ? (entry.presetMs || 0) + " ms" : entry.kind === "counter" ? String(entry.preset || 1) : entry.kind === "word" ? String(entry.initial || 0) : "—";
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("tr", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-col-addr", children: entry.address }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { children: entry.name || entry.address }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-type", children: deviceTypeLabel(entry) }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(WatchValue, { entry, snapshot }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-preset", children: preset }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("td", { children: entry.prefix === "X" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: "fplc-switch" + (on ? " is-on" : ""), onClick: () => onToggle(entry.address, !on), role: "switch", "aria-checked": on, "aria-label": "切换 " + entry.address }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-muted", children: entry.comment || (entry.direction === "output" ? "输出" : "内部") }) })
    ] });
  }
  function WatchTable({ title, rows, snapshot, onToggle }) {
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "fplc-panel", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-panel-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-panel-title", children: title }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-panel-meta", children: [
          rows.length,
          " 点"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-table-wrap", style: { border: 0, borderRadius: 0 }, children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("table", { className: "fplc-table", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("tr", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "地址" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "名称" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "类型" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "当前值" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "预设/初值" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("th", { children: "方向/说明" })
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("tbody", { children: rows.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(WatchRow, { entry, snapshot, onToggle }, entry.address)) })
      ] }) })
    ] });
  }
  function WatchTab({ analysis, snapshot, search, onSearch, onToggle, deviceMap }) {
    const devices = sortDevices(deviceMap);
    const query = search.trim().toLowerCase();
    const filter = (entry) => !query || entry.address.toLowerCase().includes(query) || (entry.name || "").toLowerCase().includes(query) || (entry.comment || "").toLowerCase().includes(query);
    const io = devices.filter((entry) => entry.declared === "io" && filter(entry));
    const internal = devices.filter((entry) => entry.declared !== "io" && filter(entry));
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-content", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-watch-toolbar", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-watch-title", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "table", size: 11 }),
          "软元件"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "fplc-search", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "search", size: 11 }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("input", { value: search, onChange: (event) => onSearch(event.target.value), placeholder: "筛选地址或名称", "aria-label": "筛选软元件" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "fplc-watch-count", children: [
          io.length + internal.length,
          " / ",
          devices.length
        ] })
      ] }),
      io.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(WatchTable, { title: "IO", rows: io, snapshot, onToggle }) : null,
      internal.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(WatchTable, { title: "内部软元件", rows: internal, snapshot, onToggle }) : null,
      !io.length && !internal.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-empty", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-empty-icon", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "search", size: 15 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: "没有匹配结果" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "换个地址或名称试试。" })
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-watch-note", children: [
        "当前 ",
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("code", { children: [
          "scanMs = ",
          analysis.project.scanMs
        ] }),
        " ms；X 输入可在表格或信号条强制，Y/M/T/C/D 由扫描逻辑写入。显示的是仿真状态，不是真机在线值。"
      ] })
    ] });
  }
  function InfoTab({ project, analysis, document: document2, path }) {
    const raw = (0, import_react4.useMemo)(() => {
      const text = JSON.stringify(project, null, 2);
      return text.length > 12e3 ? text.slice(0, 12e3) + "\n…（源码已截断）" : text;
    }, [project]);
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-info", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-info-hero", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "fplc-info-hero-icon", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "cpu", size: 15 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-info-hero-main", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-info-hero-title", children: project.name }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-info-hero-sub", children: project.description || "未填写项目说明。" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-info-grid", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("dl", { className: "fplc-info-cell", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("dt", { children: "控制器" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("dd", { children: [
            project.controller.vendor,
            " · ",
            project.controller.model
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("dl", { className: "fplc-info-cell", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("dt", { children: "扫描周期" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("dd", { children: [
            project.scanMs,
            " ms"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("dl", { className: "fplc-info-cell", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("dt", { children: "规模" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("dd", { children: [
            analysis.stats.rungs,
            " rung · ",
            analysis.stats.io,
            " IO"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("dl", { className: "fplc-info-cell", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("dt", { children: "文件" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("dd", { title: path || "", children: shortPath(path, document2.name || "—") })
        ] })
      ] }),
      project.assumptions && project.assumptions.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "fplc-info-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-info-section-title", children: "假设" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("ul", { className: "fplc-list", children: project.assumptions.map((item, index) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("li", { children: item }, index)) })
      ] }) : null,
      project.openQuestions && project.openQuestions.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "fplc-info-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-info-section-title", children: "待确认" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("ul", { className: "fplc-list", children: project.openQuestions.map((item, index) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("li", { children: item }, index)) })
      ] }) : null,
      analysis.warnings.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "fplc-info-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-info-section-title", children: "校验提示" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("ul", { className: "fplc-list", children: analysis.warnings.map((item, index) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("li", { children: item }, index)) })
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "fplc-info-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-info-section-title", children: "使用方式" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("p", { className: "fplc-info-p", children: [
          "对话里按 ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: "plc_clarify" }),
          " → ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: "ask_user_question" }),
          " → ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: "plc_generate" }),
          " → ",
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: "plc_simulate" }),
          " 的顺序工作；运行场景后可在「仿真」页核对断言与时序，也可以直接切换 X 输入做手动调试。"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "fplc-info-section", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-info-section-title", children: "能力边界" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("ul", { className: "fplc-list is-info", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("li", { children: "离线扫描级仿真，不是 PLC 固件；不建模扫描抖动、中断、硬件诊断、通信与运动控制。" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("li", { children: "急停、安全门、光栅必须由独立安全硬件或安全 PLC 实现；本程序只处理普通逻辑与联锁反馈。" }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("li", { children: ".st 与 .il 是程序文本参考，不是 GX Works / TIA Portal 原生工程；下载真机前必须由 PLC 工程师复核与编译验证。" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("details", { className: "fplc-details", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("summary", { children: "项目源码" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("pre", { className: "fplc-source", children: raw })
      ] })
    ] });
  }
  function ErrorPanel({ title, message, issues, warnings, path }) {
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-content", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-error", role: "alert", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-error-title", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "alert", size: 14 }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: title })
      ] }),
      message ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-hint", children: message }) : null,
      issues && issues.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("ul", { className: "fplc-error-list", children: [
        issues.slice(0, 24).map((issue, index) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("li", { children: issue }, index)),
        issues.length > 24 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("li", { children: [
          "…另有 ",
          issues.length - 24,
          " 项"
        ] }) : null
      ] }) : null,
      warnings && warnings.length ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-hint", children: [
        "提示：",
        warnings.slice(0, 4).join("；"),
        warnings.length > 4 ? "…" : ""
      ] }) : null,
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-hint", children: [
        "文件：",
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: path || "未知路径" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-hint", children: [
        "这是 ",
        productName(),
        " PLC 项目（JSON）。让 Agent 调用 ",
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: "plc_generate" }),
        " 重新生成，或修正 JSON 后再打开；工作台不会执行项目中的代码。"
      ] })
    ] }) });
  }
  function PlcWorkbench({ document: document2 }) {
    const rootRef = (0, import_react4.useRef)(null);
    const mainRef = (0, import_react4.useRef)(null);
    const width = useElementWidth2(rootRef);
    const layout = width >= WIDE_BREAKPOINT ? "wide" : width > 0 && width < COMPACT_BREAKPOINT ? "compact" : "regular";
    const compact = layout === "compact";
    const rawText = typeof document2.content === "string" ? document2.content : "";
    const parsed = (0, import_react4.useMemo)(() => {
      try {
        return { ok: true, value: JSON.parse(rawText) };
      } catch (error) {
        return { ok: false, error: error && error.message ? error.message : String(error) };
      }
    }, [rawText]);
    const analysis = (0, import_react4.useMemo)(() => {
      if (!parsed.ok) return null;
      try {
        return analyzeProject(parsed.value);
      } catch (error) {
        return { ok: false, project: { name: "PLC 项目" }, errors: [error && error.message ? error.message : String(error)], warnings: [], stats: { io: 0, devices: 0, rungs: 0, outputs: 0, timers: 0, counters: 0, scenarios: 0, assertions: 0, watch: 0 } };
      }
    }, [parsed]);
    const project = analysis && analysis.ok ? analysis.project : null;
    const deviceMap = (0, import_react4.useMemo)(() => new Map(analysis && analysis.compiled ? Array.from(analysis.compiled.devices.entries()) : []), [analysis]);
    const initialRuntime = (0, import_react4.useMemo)(() => {
      if (!project) return null;
      try {
        return createRuntime(project);
      } catch {
        return null;
      }
    }, [project]);
    const scenarios = project && Array.isArray(project.scenarios) ? project.scenarios : [];
    const initialScenarioId = scenarios.length ? scenarios[0].id : "manual";
    const initialScenario = scenarios.find((scenario2) => scenario2.id === initialScenarioId) || null;
    const initialWatch = (0, import_react4.useMemo)(() => project ? defaultWatch(project, deviceMap) : [], [project, deviceMap]);
    const [activeTab, setActiveTab] = (0, import_react4.useState)("ladder");
    const [scenarioId, setScenarioId] = (0, import_react4.useState)(initialScenarioId);
    const [running, setRunning] = (0, import_react4.useState)(false);
    const [speed, setSpeed] = (0, import_react4.useState)(1);
    const [snapshot, setSnapshot] = (0, import_react4.useState)(() => initialRuntime ? snapshotRuntime(initialRuntime) : { timeMs: 0, scan: 0, scanMs: 20, bools: {}, words: {}, timers: {}, counters: {}, inputs: {}, outputs: {} });
    const [assertions, setAssertions] = (0, import_react4.useState)(() => initialAssertions(initialScenario));
    const [watch, setWatch] = (0, import_react4.useState)(initialWatch);
    const [transitions, setTransitions] = (0, import_react4.useState)(() => initialRuntime ? initialTransitions(initialRuntime, initialWatch) : {});
    const [search, setSearch] = (0, import_react4.useState)("");
    const runtimeRef = (0, import_react4.useRef)(initialRuntime);
    const scenarioRef = (0, import_react4.useRef)(initialScenario);
    const eventsRef = (0, import_react4.useRef)(initialScenario ? initialScenario.events.slice().sort((a, b) => a.atMs - b.atMs) : []);
    const eventIndexRef = (0, import_react4.useRef)(0);
    const assertionsRef = (0, import_react4.useRef)(initialAssertions(initialScenario));
    const transitionsRef = (0, import_react4.useRef)(initialRuntime ? initialTransitions(initialRuntime, initialWatch) : {});
    const creditRef = (0, import_react4.useRef)(0);
    const scenario = (0, import_react4.useMemo)(() => scenarios.find((item) => item.id === scenarioId) || null, [scenarios, scenarioId]);
    const duration = scenario ? scenario.durationMs : MANUAL_DURATION;
    (0, import_react4.useEffect)(() => {
      if (mainRef.current) mainRef.current.scrollTop = 0;
    }, [activeTab]);
    const resetRuntime = (0, import_react4.useCallback)((nextScenarioId, nextWatch) => {
      if (!project) return;
      let nextRuntime;
      try {
        nextRuntime = createRuntime(project);
      } catch {
        return;
      }
      const nextScenario = scenarios.find((item) => item.id === nextScenarioId) || null;
      const activeWatch = nextWatch || watch;
      runtimeRef.current = nextRuntime;
      scenarioRef.current = nextScenario;
      eventsRef.current = nextScenario ? nextScenario.events.slice().sort((a, b) => a.atMs - b.atMs) : [];
      eventIndexRef.current = 0;
      creditRef.current = 0;
      const nextAssertions = initialAssertions(nextScenario);
      assertionsRef.current = nextAssertions;
      const nextTransitions = initialTransitions(nextRuntime, activeWatch);
      transitionsRef.current = nextTransitions;
      setAssertions(nextAssertions);
      setTransitions(nextTransitions);
      setSnapshot(snapshotRuntime(nextRuntime));
      setRunning(false);
    }, [project, scenarios, watch]);
    (0, import_react4.useEffect)(() => {
      if (!project) return;
      setScenarioId(initialScenarioId);
      setWatch(initialWatch);
      resetRuntime(initialScenarioId, initialWatch);
    }, [project]);
    const toggleWatch = (0, import_react4.useCallback)((address) => {
      setWatch((current) => {
        const next = current.includes(address) ? current.filter((item) => item !== address) : current.concat(address);
        const runtime = runtimeRef.current;
        if (runtime) {
          const nextTransitions = { ...transitionsRef.current };
          if (next.includes(address) && !nextTransitions[address]) {
            nextTransitions[address] = [{ t: runtime.timeMs, v: readBool2(runtime, address) }];
          } else if (!next.includes(address)) {
            delete nextTransitions[address];
          }
          transitionsRef.current = nextTransitions;
          setTransitions(cloneTransitions(nextTransitions));
        }
        return next;
      });
    }, []);
    const evaluatePending = (0, import_react4.useCallback)(() => {
      const runtime = runtimeRef.current;
      if (!runtime) return false;
      let changed = false;
      const next = assertionsRef.current.map((assertion) => {
        if (assertion.status !== "pending" || runtime.timeMs < assertion.atMs) return assertion;
        const evaluated = evaluateAssertion(assertion, runtime);
        changed = true;
        return { ...assertion, status: evaluated.pass ? "pass" : "fail", actual: evaluated.actual, evaluatedAtMs: runtime.timeMs };
      });
      if (changed) {
        assertionsRef.current = next;
        setAssertions(next);
      }
      return changed;
    }, []);
    const recordTransitions = (0, import_react4.useCallback)(() => {
      const runtime = runtimeRef.current;
      if (!runtime) return;
      for (const address of watch) {
        const entry = runtime.devices.get(address);
        if (!entry || entry.kind === "word") continue;
        const list = transitionsRef.current[address] || (transitionsRef.current[address] = [{ t: 0, v: false }]);
        const value = readBool2(runtime, address);
        if (list[list.length - 1].v !== value) list.push({ t: runtime.timeMs, v: value });
      }
    }, [watch]);
    const advanceOne = (0, import_react4.useCallback)(() => {
      const runtime = runtimeRef.current;
      if (!runtime) return false;
      const events = eventsRef.current;
      while (eventIndexRef.current < events.length && events[eventIndexRef.current].atMs <= runtime.timeMs) {
        applyEvent(runtime, events[eventIndexRef.current]);
        eventIndexRef.current += 1;
      }
      stepRuntime(runtime);
      evaluatePending();
      recordTransitions();
      return true;
    }, [evaluatePending, recordTransitions]);
    const finishPending = (0, import_react4.useCallback)(() => {
      const runtime = runtimeRef.current;
      if (!runtime) return;
      const next = assertionsRef.current.map((assertion) => {
        if (assertion.status !== "pending") return assertion;
        const entry = runtime.devices.get(assertion.device);
        const actual = entry && entry.kind !== "bool" ? readNumber2(runtime, assertion.device) : readBool2(runtime, assertion.device);
        return { ...assertion, status: "missed", actual, evaluatedAtMs: runtime.timeMs };
      });
      assertionsRef.current = next;
      setAssertions(next);
    }, []);
    (0, import_react4.useEffect)(() => {
      if (!running || !project) return;
      const interval = window.setInterval(() => {
        const runtime = runtimeRef.current;
        if (!runtime) return;
        const scanMs = Math.max(1, project.scanMs);
        creditRef.current += 50 * speed / scanMs;
        const cycles = Math.min(240, Math.floor(creditRef.current));
        creditRef.current -= cycles;
        for (let index = 0; index < cycles; index += 1) {
          if (runtime.timeMs >= duration) break;
          advanceOne();
        }
        setSnapshot(snapshotRuntime(runtime));
        setTransitions(cloneTransitions(transitionsRef.current));
        if (runtime.timeMs >= duration) {
          finishPending();
          setRunning(false);
        }
      }, 50);
      return () => window.clearInterval(interval);
    }, [running, speed, project, duration, advanceOne, finishPending]);
    const play = (0, import_react4.useCallback)(() => {
      const runtime = runtimeRef.current;
      if (!runtime) return;
      if (runtime.timeMs >= duration) resetRuntime(scenarioId);
      setRunning(true);
    }, [duration, resetRuntime, scenarioId]);
    const pause = (0, import_react4.useCallback)(() => setRunning(false), []);
    const step = (0, import_react4.useCallback)(() => {
      const runtime = runtimeRef.current;
      if (!runtime) return;
      setRunning(false);
      if (runtime.timeMs >= duration) {
        finishPending();
        return;
      }
      advanceOne();
      setSnapshot(snapshotRuntime(runtime));
      setTransitions(cloneTransitions(transitionsRef.current));
      evaluatePending();
      if (runtime.timeMs >= duration) finishPending();
    }, [advanceOne, duration, evaluatePending, finishPending]);
    const reset = (0, import_react4.useCallback)(() => resetRuntime(scenarioId), [resetRuntime, scenarioId]);
    const chooseScenario = (0, import_react4.useCallback)((nextId) => {
      setScenarioId(nextId);
      resetRuntime(nextId);
    }, [resetRuntime]);
    const toggleInput = (0, import_react4.useCallback)((address, value) => {
      const runtime = runtimeRef.current;
      if (!runtime) return;
      applyEvent(runtime, { device: address, value });
      setSnapshot(snapshotRuntime(runtime));
      recordTransitions();
      setTransitions(cloneTransitions(transitionsRef.current));
      if (!running) evaluatePending();
    }, [evaluatePending, recordTransitions, running]);
    if (!parsed.ok) {
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-root", ref: rootRef, "data-layout": layout, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-emblem", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "cpu", size: 16 }) }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-head-main", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-title-row", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("h1", { className: "fplc-name", children: "PLC 工作台" }) }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-meta", children: "项目无法解析" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-stage", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-main", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ErrorPanel, { title: "PLC 项目无法解析", message: parsed.error, path: document2.path }) }) })
      ] });
    }
    if (!analysis || !analysis.ok) {
      return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-root", ref: rootRef, "data-layout": layout, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-emblem", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Icon, { name: "cpu", size: 16 }) }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-head-main", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-title-row", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("h1", { className: "fplc-name", children: "PLC 工作台" }) }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-meta", children: "项目校验未通过" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-stage", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "fplc-main", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ErrorPanel, { title: "PLC 项目校验未通过", issues: analysis ? analysis.errors : [], warnings: analysis ? analysis.warnings : [], path: document2.path }) }) })
      ] });
    }
    const devices = sortDevices(deviceMap);
    const assertionStats = {
      total: assertions.length,
      passed: assertions.filter((item) => item.status === "pass").length,
      failed: assertions.filter((item) => item.status === "fail" || item.status === "missed").length
    };
    const visibleEvents = scenario ? scenario.events : [];
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-root", ref: rootRef, "data-layout": layout, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Header, { project, analysis, running, snapshot, duration, layout }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        Transport,
        {
          running,
          speed,
          scenarioId,
          scenarios,
          snapshot,
          duration,
          assertionStats,
          onPlay: play,
          onPause: pause,
          onStep: step,
          onReset: reset,
          onScenario: chooseScenario,
          onSpeed: setSpeed,
          onOpenAssertions: () => setActiveTab("simulate")
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Tabs, { active: activeTab, onChange: setActiveTab, assertionStats }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-stage", children: [
        layout !== "wide" && activeTab !== "info" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SignalStrip, { devices, snapshot, onToggle: toggleInput }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-workspace", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "fplc-main", ref: mainRef, children: [
            activeTab === "ladder" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(LadderView, { project, deviceMap, runtime: runtimeRef.current }) : null,
            activeTab === "simulate" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
              SimulateTab,
              {
                snapshot,
                assertions,
                transitions,
                watch,
                events: visibleEvents,
                duration,
                scenario,
                running,
                onToggleWatch: toggleWatch,
                deviceMap,
                onOpenLadder: () => setActiveTab("ladder"),
                compact
              }
            ) : null,
            activeTab === "watch" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(WatchTab, { analysis, snapshot, search, onSearch: setSearch, onToggle: toggleInput, deviceMap }) : null,
            activeTab === "info" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(InfoTab, { project, analysis, document: document2, path: document2.path }) : null
          ] }),
          layout === "wide" ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SidePanel, { devices, snapshot, project, analysis, onToggle: toggleInput }) : null
        ] })
      ] })
    ] });
  }

  // plugins/fabbox/fabbox-plc/client/styles.js
  var STYLE = `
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
`;

  // plugins/fabbox/fabbox-plc/client/client.jsx
  var import_jsx_runtime5 = __require("react/jsx-runtime");
  var PLUGIN_ID = "fabbox-plc";
  var STYLE_ID = "fabbox-plc-style";
  function apply(ctx) {
    const disposers = [];
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = STYLE;
      document.head.appendChild(style);
    }
    disposers.push(() => {
      try {
        if (style && style.parentNode) style.parentNode.removeChild(style);
      } catch {
      }
    });
    const preview = ctx && ctx.preview;
    if (preview && typeof preview.register === "function") {
      disposers.push(preview.register({
        id: "plc-workbench",
        title: "PLC 工作台",
        kinds: ["plc"],
        order: 20,
        render: (document2, context) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(PlcWorkbench, { document: document2, context })
      }));
    }
    if (ctx && ctx.locale && typeof ctx.locale.register === "function") {
      try {
        ctx.locale.register(PLUGIN_ID, {
          zh: {
            workbench: "PLC 工作台",
            offline: "离线扫描仿真",
            ladder: "梯形图",
            simulate: "仿真",
            monitor: "监视",
            info: "说明"
          },
          en: {
            workbench: "PLC Workbench",
            offline: "Offline scan simulation",
            ladder: "Ladder",
            simulate: "Simulate",
            monitor: "Monitor",
            info: "Info"
          }
        });
      } catch {
      }
    }
    return () => {
      for (const dispose of disposers) {
        try {
          if (typeof dispose === "function") dispose();
        } catch {
        }
      }
    };
  }
  function PluginIcon({ size = 16 }) {
    return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("rect", { x: "6", y: "6", width: "12", height: "12", rx: "2" }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("rect", { x: "9", y: "9", width: "6", height: "6", rx: "1" }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M18 9h4M2 15h4M18 15h4" })
    ] });
  }
  var client_default = { apply };
  return __toCommonJS(client_exports);
})();

    return __PLC_ENTRY
  },
})
