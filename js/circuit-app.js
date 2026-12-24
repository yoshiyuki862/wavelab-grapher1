/* ==========================================================================
   WaveLab Circuit — js/circuit-app.js
   回路図エディタ (ズーム/パン/範囲選択/一括削除/自動保存)
   + リアルタイム電流アニメーション + 疑似4chオシロスコープ
   ========================================================================== */
(function () {
  "use strict";

  const Solver = window.CircuitSolver;
  const Catalog = window.CircuitCatalog;
  const GRID = 20;
  const SCOPE_DIVS_X = 10;
  const SCOPE_DIVS_Y = 8;
  const MAX_PROBES = 4;
  const MIN_ZOOM = 0.25;
  const MAX_ZOOM = 4.0;
  const STORAGE_KEY = "wavelab_circuit_state_v1";
  const TRACE_COLORS = ["#38bdf8", "#fbbf24", "#34d399", "#f472b6"];

  const PART_LABELS = new Proxy({}, {
    get(_target, prop) {
      return Catalog ? Catalog.getLabel(String(prop)) : String(prop);
    }
  });

  // アプリ状態
  const state = {
    components: [],
    wires: [],
    nextId: 1,
    tool: "select", // select | pan | wire | probeV | probeI | place
    placePart: null,
    placeRot: 0,
    // 複数選択
    selectedCompIds: new Set(),
    selectedWireIds: new Set(),
    // ビュー変換（拡大縮小・パン）
    view: { zoom: 1, panX: 0, panY: 0 },
    isPanning: false,
    panStartScreen: null,
    panStartView: null,
    spaceHeld: false,
    // 範囲選択（ボックス）
    selectBox: null, // { x1, y1, x2, y2 } (ワールド座標)
    // ドラッグ移動
    draggingComp: null,
    dragAnchorWorld: null,
    dragStartCompPositions: null, // Map<id, {x,y}>
    dragStartWirePositions: null, // Map<id, {x1,y1,x2,y2}>
    dragMoved: false,
    // 配線
    wiringStart: null, // { x, y } (ワールド座標)
    mouseScreen: { x: 0, y: 0 },
    mousePos: { x: 0, y: 0 }, // ワールド座標
    mouseGrid: { x: 0, y: 0 }, // グリッドスナップ後のワールド座標
    // シミュレーション
    running: true,
    showCurrent: true,
    showVoltageColor: true,
    timePerDiv: 0.002,
    simSpeed: 1,
    substeps: 20,
    animPhase: 0,
    probes: [],
    scopeSamples: [],
    scopeCursorX: null,
    scopeCursorMode: false,
    scopeCursorA: 0.28, // 0..1 (表示ウィンドウ内の相対位置)
    scopeCursorB: 0.68, // 0..1
    draggingScopeCursor: null, // 'A' | 'B' | null
    scopePanOffsetSec: 0, // 最新時刻からの過去方向オフセット [秒]
    layout: { leftW: 248, rightW: 272, scopeH: 250 }
  };

  const sim = new Solver.CircuitSimulator();

  // DOM 参照
  const els = {
    selTheme: document.getElementById("selTheme"),
    btnRunToggle: document.getElementById("btnRunToggle"),
    runIcon: document.getElementById("runIcon"),
    runLabel: document.getElementById("runLabel"),
    btnResetSim: document.getElementById("btnResetSim"),
    btnCircuitUndo: document.getElementById("btnCircuitUndo"),
    btnCircuitRedo: document.getElementById("btnCircuitRedo"),
    btnRotateComp: document.getElementById("btnRotateComp"),
    btnDeleteSelected: document.getElementById("btnDeleteSelected"),
    btnClearCircuit: document.getElementById("btnClearCircuit"),
    chkShowCurrent: document.getElementById("chkShowCurrent"),
    chkShowVoltageColor: document.getElementById("chkShowVoltageColor"),
    circuitModeLabel: document.getElementById("circuitModeLabel"),
    circuitStatusMsg: document.getElementById("circuitStatusMsg"),
    simTimeReadout: document.getElementById("simTimeReadout"),
    circuitCanvasWrap: document.getElementById("circuitCanvasWrap"),
    circuitCanvas: document.getElementById("circuitCanvas"),
    btnZoomIn: document.getElementById("btnZoomIn"),
    btnZoomOut: document.getElementById("btnZoomOut"),
    btnZoomLabel: document.getElementById("btnZoomLabel"),
    btnZoomReset: document.getElementById("btnZoomReset"),
    circuitWorkspace: document.getElementById("circuitWorkspace"),
    circuitCenter: document.getElementById("circuitCenter"),
    splitLeft: document.getElementById("splitLeft"),
    splitRight: document.getElementById("splitRight"),
    splitScope: document.getElementById("splitScope"),
    btnScopeLive: document.getElementById("btnScopeLive"),
    btnScopeCursorMode: document.getElementById("btnScopeCursorMode"),
    scopeMeasureBar: document.getElementById("scopeMeasureBar"),
    scopeLed: document.getElementById("scopeLed"),
    selTimeDiv: document.getElementById("selTimeDiv"),
    selSimSpeed: document.getElementById("selSimSpeed"),
    selSubsteps: document.getElementById("selSubsteps"),
    btnScopeClear: document.getElementById("btnScopeClear"),
    scopeCanvasWrap: document.getElementById("scopeCanvasWrap"),
    scopeCanvas: document.getElementById("scopeCanvas"),
    scopeCursorInfo: document.getElementById("scopeCursorInfo"),
    scopeReadoutBar: document.getElementById("scopeReadoutBar"),
    propPanel: document.getElementById("propPanel"),
    probeList: document.getElementById("probeList"),
    btnClearProbes: document.getElementById("btnClearProbes"),
    inpPartSearch: document.getElementById("inpPartSearch"),
    partCatalogContainer: document.getElementById("partCatalogContainer")
  };

  const cCtx = els.circuitCanvas.getContext("2d");
  const sCtx = els.scopeCanvas.getContext("2d");

  let cWidth = 600, cHeight = 400;
  let sWidth = 600, sHeight = 220;

  // =========================================================================
  // 状態自動保存・復元（グラフ解析ソフトとの行き来でも状態を維持）
  // =========================================================================
  let saveTimer = null;
  let readyToSave = false;

  function saveCircuitState() {
    if (!readyToSave) return;
    try {
      const payload = {
        v: 1,
        nextId: state.nextId,
        components: state.components,
        wires: state.wires,
        probes: state.probes,
        view: state.view,
        layout: state.layout,
        timePerDiv: state.timePerDiv,
        simSpeed: state.simSpeed,
        substeps: state.substeps,
        showCurrent: state.showCurrent,
        showVoltageColor: state.showVoltageColor,
        running: state.running
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  // =========================================================================
  // Undo / Redo 履歴管理（Ctrl+Z / Ctrl+Y / ボタン）
  // =========================================================================
  const MAX_HISTORY = 50;
  const history = [];
  let historyIndex = -1;
  let isRestoringHistory = false;

  function captureCircuitSnapshot() {
    return JSON.stringify({
      nextId: state.nextId,
      components: state.components,
      wires: state.wires,
      probes: state.probes
    });
  }

  function updateUndoRedoUI() {
    if (els.btnCircuitUndo) els.btnCircuitUndo.disabled = historyIndex <= 0;
    if (els.btnCircuitRedo) els.btnCircuitRedo.disabled = historyIndex < 0 || historyIndex >= history.length - 1;
  }

  function commitHistory() {
    if (!readyToSave || isRestoringHistory) return;
    const snapStr = captureCircuitSnapshot();
    if (historyIndex >= 0 && history[historyIndex] === snapStr) return;
    if (historyIndex < history.length - 1) {
      history.splice(historyIndex + 1);
    }
    history.push(snapStr);
    if (history.length > MAX_HISTORY) {
      history.shift();
    } else {
      historyIndex++;
    }
    historyIndex = history.length - 1;
    updateUndoRedoUI();
  }

  function restoreHistorySnapshot(snapStr) {
    try {
      const data = JSON.parse(snapStr);
      isRestoringHistory = true;
      state.nextId = data.nextId || state.nextId;
      state.components = Array.isArray(data.components) ? data.components : [];
      state.wires = Array.isArray(data.wires) ? data.wires : [];
      state.probes = Array.isArray(data.probes) ? data.probes : [];
      clearSelection();
      renderProbeList();
      renderPropPanel();
      updateUndoRedoUI();
      saveCircuitState();
    } finally {
      isRestoringHistory = false;
    }
  }

  function undoCircuit() {
    if (historyIndex <= 0) return;
    historyIndex--;
    restoreHistorySnapshot(history[historyIndex]);
    setStatus("元に戻しました (Undo)");
  }

  function redoCircuit() {
    if (historyIndex >= history.length - 1) return;
    historyIndex++;
    restoreHistorySnapshot(history[historyIndex]);
    setStatus("やり直しました (Redo)");
  }

  function scheduleSave() {
    if (!readyToSave) return;
    commitHistory();
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saveCircuitState();
    }, 180);
  }

  function restoreCircuitState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.components) || !Array.isArray(data.wires)) return false;

      state.components = data.components;
      state.wires = data.wires;
      state.probes = Array.isArray(data.probes) ? data.probes : [];
      state.nextId = Number.isFinite(data.nextId) ? data.nextId : Math.max(1, state.components.length + state.wires.length + 10);

      if (data.view && Number.isFinite(data.view.zoom)) {
        state.view.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, data.view.zoom));
        state.view.panX = Number.isFinite(data.view.panX) ? data.view.panX : 0;
        state.view.panY = Number.isFinite(data.view.panY) ? data.view.panY : 0;
      }
      if (data.layout) {
        if (Number.isFinite(data.layout.leftW)) state.layout.leftW = data.layout.leftW;
        if (Number.isFinite(data.layout.rightW)) state.layout.rightW = data.layout.rightW;
        if (Number.isFinite(data.layout.scopeH)) state.layout.scopeH = data.layout.scopeH;
        applyLayout();
      }
      if (Number.isFinite(data.timePerDiv)) state.timePerDiv = data.timePerDiv;
      if (Number.isFinite(data.simSpeed)) state.simSpeed = data.simSpeed;
      if (Number.isFinite(data.substeps)) state.substeps = data.substeps;
      if (typeof data.showCurrent === "boolean") state.showCurrent = data.showCurrent;
      if (typeof data.showVoltageColor === "boolean") state.showVoltageColor = data.showVoltageColor;
      if (typeof data.running === "boolean") state.running = data.running;

      if (els.selTimeDiv) els.selTimeDiv.value = String(state.timePerDiv);
      if (els.selSimSpeed) els.selSimSpeed.value = String(state.simSpeed);
      if (els.selSubsteps) els.selSubsteps.value = String(state.substeps);
      if (els.chkShowCurrent) els.chkShowCurrent.checked = state.showCurrent;
      if (els.chkShowVoltageColor) els.chkShowVoltageColor.checked = state.showVoltageColor;
      updateRunUI();
      updateZoomLabel();
      renderProbeList();
      renderPropPanel();
      return true;
    } catch (_) {
      return false;
    }
  }

  // =========================================================================
  // テーマ管理（WaveLab Grapher と localStorage 共有）
  // =========================================================================
  const VALID_THEMES = ["dark", "light", "midnight", "paper", "forest", "sunset"];

  function applyTheme(theme) {
    const safe = VALID_THEMES.includes(theme) ? theme : "dark";
    document.documentElement.setAttribute("data-theme", safe);
    if (els.selTheme) els.selTheme.value = safe;
    try {
      localStorage.setItem("wavelab_grapher_theme", safe);
    } catch (_) {}
  }

  function initTheme() {
    let saved = "dark";
    try {
      saved = localStorage.getItem("wavelab_grapher_theme") || "dark";
    } catch (_) {}
    applyTheme(saved);
  }

  function getCssVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  // =========================================================================
  // 座標変換（拡大縮小・パン）
  // =========================================================================
  function screenToWorld(sx, sy) {
    return {
      x: (sx - state.view.panX) / state.view.zoom,
      y: (sy - state.view.panY) / state.view.zoom
    };
  }

  function updateZoomLabel() {
    if (els.btnZoomLabel) {
      els.btnZoomLabel.textContent = `${Math.round(state.view.zoom * 100)}%`;
    }
  }

  function zoomAt(screenX, screenY, factor) {
    const oldZoom = state.view.zoom;
    const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, oldZoom * factor));
    if (Math.abs(newZoom - oldZoom) < 1e-4) return;
    const wx = (screenX - state.view.panX) / oldZoom;
    const wy = (screenY - state.view.panY) / oldZoom;
    state.view.zoom = newZoom;
    state.view.panX = screenX - wx * newZoom;
    state.view.panY = screenY - wy * newZoom;
    updateZoomLabel();
    scheduleSave();
  }

  function resetView() {
    state.view.zoom = 1;
    state.view.panX = 0;
    state.view.panY = 0;
    updateZoomLabel();
    scheduleSave();
  }

  // =========================================================================
  // ヘルパー・フォーマット
  // =========================================================================
  function snap(v) {
    return Math.round(v / GRID) * GRID;
  }

  function genId(prefix) {
    return `${prefix}_${state.nextId++}`;
  }

  function formatSI(val, unit, digits) {
    const d = digits != null ? digits : 2;
    if (!Number.isFinite(val)) return `— ${unit}`;
    const abs = Math.abs(val);
    if (abs === 0) return `0.00 ${unit}`;
    if (abs >= 1e6) return `${(val / 1e6).toFixed(d)} M${unit}`;
    if (abs >= 1e3) return `${(val / 1e3).toFixed(d)} k${unit}`;
    if (abs >= 1) return `${val.toFixed(d)} ${unit}`;
    if (abs >= 1e-3) return `${(val * 1e3).toFixed(d)} m${unit}`;
    if (abs >= 1e-6) return `${(val * 1e6).toFixed(d)} µ${unit}`;
    return `${(val * 1e9).toFixed(d)} n${unit}`;
  }

  function formatCompValue(c) {
    if (c.type === "resistor") return formatSI(c.value, "Ω", c.value >= 1000 ? 1 : 0);
    if (c.type === "capacitor") return `${c.value} µF`;
    if (c.type === "inductor") return `${c.value} mH`;
    if (c.type === "dc") return `${c.value} V`;
    if (c.type === "ac") return `${c.amp}V ${c.freq}Hz`;
    if (c.type === "diode") return `Vf=${c.vf}V`;
    if (c.type === "led") return `LED ${c.vf}V`;
    if (c.type === "switch") return c.closed ? "ON" : "OFF";
    if (c.type === "npn") return `NPN β=${c.beta}`;
    if (c.type === "pnp") return `PNP β=${c.beta}`;
    if (c.type === "clock") return `${c.freq}Hz`;
    if (c.type === "logicIn") return c.high ? "HIGH(1)" : "LOW(0)";
    if (c.type === "gate_not") return "NOT";
    if (c.type === "gate_and") return "AND";
    if (c.type === "gate_or") return "OR";
    if (c.type === "gate_nand") return "NAND";
    if (c.type === "gate_xor") return "XOR";
    return "";
  }

  function clearSelection() {
    state.selectedCompIds.clear();
    state.selectedWireIds.clear();
  }

  function getSingleSelectedComp() {
    if (state.selectedCompIds.size === 1 && state.selectedWireIds.size === 0) {
      const id = state.selectedCompIds.values().next().value;
      return state.components.find((c) => c.id === id) || null;
    }
    return null;
  }

  function createComponent(type, x, y, rot, overrides) {
    const catItem = Catalog ? Catalog.getItem(type) : null;
    const base = {
      id: genId(type[0]),
      type,
      x: snap(x),
      y: snap(y),
      rot: rot || 0,
      label: ""
    };
    if (catItem && catItem.defaults) {
      Object.assign(base, catItem.defaults);
    }
    return Object.assign(base, overrides || {});
  }

  function addWire(x1, y1, x2, y2) {
    const sx1 = snap(x1), sy1 = snap(y1), sx2 = snap(x2), sy2 = snap(y2);
    if (sx1 === sx2 && sy1 === sy2) return null;
    const created = [];
    if (sx1 !== sx2 && sy1 !== sy2) {
      created.push({ id: genId("w"), x1: sx1, y1: sy1, x2: sx2, y2: sy1 });
      created.push({ id: genId("w"), x1: sx2, y1: sy1, x2: sx2, y2: sy2 });
    } else {
      created.push({ id: genId("w"), x1: sx1, y1: sy1, x2: sx2, y2: sy2 });
    }
    for (const w of created) {
      const dup = state.wires.some(
        (ew) =>
          (ew.x1 === w.x1 && ew.y1 === w.y1 && ew.x2 === w.x2 && ew.y2 === w.y2) ||
          (ew.x1 === w.x2 && ew.y1 === w.y2 && ew.x2 === w.x1 && ew.y2 === w.y1)
      );
      if (!dup) state.wires.push(w);
    }
    return created[created.length - 1] || null;
  }

  // =========================================================================
  // プリセット回路
  // =========================================================================
  function loadPreset(name) {
    state.components = [];
    state.wires = [];
    state.probes = [];
    state.scopeSamples = [];
    clearSelection();
    resetView();
    sim.reset();

    const cx = snap(Math.max(300, cWidth / 2));
    const cy = snap(Math.max(180, cHeight / 2));

    if (name === "rc-lowpass") {
      state.timePerDiv = 0.002;
      const ac = createComponent("ac", cx - 140, cy, 90, { label: "Vin", amp: 5, freq: 100, waveform: "sine" });
      const r1 = createComponent("resistor", cx, cy - 80, 0, { label: "R1", value: 1000 });
      const c1 = createComponent("capacitor", cx + 140, cy, 90, { label: "C1", value: 1.5 });
      const gnd = createComponent("gnd", cx - 140, cy + 80, 0, { label: "GND" });
      state.components.push(ac, r1, c1, gnd);

      addWire(cx - 140, cy - 40, cx - 140, cy - 80);
      addWire(cx - 140, cy - 80, cx - 40, cy - 80);
      addWire(cx + 40, cy - 80, cx + 140, cy - 80);
      addWire(cx + 140, cy - 80, cx + 140, cy - 40);
      addWire(cx + 140, cy + 40, cx + 140, cy + 80);
      addWire(cx + 140, cy + 80, cx - 140, cy + 80);
      addWire(cx - 140, cy + 40, cx - 140, cy + 80);

      addProbe("v", ac.id, "Vin (入力電圧)");
      addProbe("v", c1.id, "Vc (出力電圧)");
      addProbe("i", r1.id, "I (回路電流)");
    } else if (name === "rc-step") {
      state.timePerDiv = 0.005;
      const dc = createComponent("dc", cx - 160, cy, 90, { label: "V1", value: 5 });
      const sw = createComponent("switch", cx - 60, cy - 80, 0, { label: "SW1", closed: true });
      const r1 = createComponent("resistor", cx + 60, cy - 80, 0, { label: "R1", value: 1000 });
      const c1 = createComponent("capacitor", cx + 160, cy, 90, { label: "C1", value: 4.7 });
      const gnd = createComponent("gnd", cx - 160, cy + 80, 0, { label: "GND" });
      state.components.push(dc, sw, r1, c1, gnd);

      addWire(cx - 160, cy - 40, cx - 160, cy - 80);
      addWire(cx - 160, cy - 80, cx - 100, cy - 80);
      addWire(cx - 20, cy - 80, cx + 20, cy - 80);
      addWire(cx + 100, cy - 80, cx + 160, cy - 80);
      addWire(cx + 160, cy - 80, cx + 160, cy - 40);
      addWire(cx + 160, cy + 40, cx + 160, cy + 80);
      addWire(cx + 160, cy + 80, cx - 160, cy + 80);
      addWire(cx - 160, cy + 40, cx - 160, cy + 80);

      addProbe("v", c1.id, "Vc (コンデンサ電圧)");
      addProbe("i", r1.id, "Ic (充電電流)");
    } else if (name === "rlc-series") {
      state.timePerDiv = 0.002;
      const ac = createComponent("ac", cx - 180, cy, 90, { label: "Vin", amp: 5, freq: 120, waveform: "square" });
      const r1 = createComponent("resistor", cx - 80, cy - 80, 0, { label: "R1", value: 120 });
      const l1 = createComponent("inductor", cx + 60, cy - 80, 0, { label: "L1", value: 200 });
      const c1 = createComponent("capacitor", cx + 160, cy, 90, { label: "C1", value: 2.2 });
      const gnd = createComponent("gnd", cx - 180, cy + 80, 0, { label: "GND" });
      state.components.push(ac, r1, l1, c1, gnd);

      addWire(cx - 180, cy - 40, cx - 180, cy - 80);
      addWire(cx - 180, cy - 80, cx - 120, cy - 80);
      addWire(cx - 40, cy - 80, cx + 20, cy - 80);
      addWire(cx + 100, cy - 80, cx + 160, cy - 80);
      addWire(cx + 160, cy - 80, cx + 160, cy - 40);
      addWire(cx + 160, cy + 40, cx + 160, cy + 80);
      addWire(cx + 160, cy + 80, cx - 180, cy + 80);
      addWire(cx - 180, cy + 40, cx - 180, cy + 80);

      addProbe("v", ac.id, "Vin (矩形波)");
      addProbe("v", c1.id, "Vc (共振応答)");
      addProbe("i", r1.id, "I (電流)");
    } else if (name === "half-wave") {
      state.timePerDiv = 0.002;
      const ac = createComponent("ac", cx - 140, cy, 90, { label: "Vin", amp: 6, freq: 100, waveform: "sine" });
      const d1 = createComponent("diode", cx, cy - 80, 0, { label: "D1", vf: 0.7 });
      const r1 = createComponent("resistor", cx + 140, cy, 90, { label: "RL", value: 1000 });
      const gnd = createComponent("gnd", cx - 140, cy + 80, 0, { label: "GND" });
      state.components.push(ac, d1, r1, gnd);

      addWire(cx - 140, cy - 40, cx - 140, cy - 80);
      addWire(cx - 140, cy - 80, cx - 40, cy - 80);
      addWire(cx + 40, cy - 80, cx + 140, cy - 80);
      addWire(cx + 140, cy - 80, cx + 140, cy - 40);
      addWire(cx + 140, cy + 40, cx + 140, cy + 80);
      addWire(cx + 140, cy + 80, cx - 140, cy + 80);
      addWire(cx - 140, cy + 40, cx - 140, cy + 80);

      addProbe("v", ac.id, "Vin (交流入力)");
      addProbe("v", r1.id, "Vout (整流出力)");
    } else if (name === "full-wave") {
      state.timePerDiv = 0.002;
      const ac = createComponent("ac", cx - 180, cy, 90, { label: "Vin", amp: 6, freq: 100, waveform: "sine" });
      // ブリッジ左レッグ（AC+）
      const d1 = createComponent("diode", cx - 80, cy - 80, 270, { label: "D1", vf: 0.7 });
      const d2 = createComponent("diode", cx - 80, cy + 40, 270, { label: "D2", vf: 0.7 });
      // ブリッジ右レッグ（AC−）
      const d3 = createComponent("diode", cx + 20, cy - 40, 270, { label: "D3", vf: 0.7 });
      const d4 = createComponent("diode", cx + 20, cy + 80, 270, { label: "D4", vf: 0.7 });
      // 負荷抵抗・GND
      const rl = createComponent("resistor", cx + 140, cy, 90, { label: "RL", value: 1000 });
      const gnd = createComponent("gnd", cx + 140, cy + 120, 0, { label: "GND" });
      state.components.push(ac, d1, d2, d3, d4, rl, gnd);

      // AC+ -> 左レッグ中点
      addWire(cx - 180, cy - 40, cx - 80, cy - 40);
      addWire(cx - 80, cy - 40, cx - 80, cy);
      // AC− -> 下迂回 -> 右レッグ中点
      addWire(cx - 180, cy + 40, cx - 180, cy + 160);
      addWire(cx - 180, cy + 160, cx + 60, cy + 160);
      addWire(cx + 60, cy + 160, cx + 60, cy + 40);
      addWire(cx + 60, cy + 40, cx + 20, cy + 40);
      addWire(cx + 20, cy + 40, cx + 20, cy);
      // 上レール（出力+）
      addWire(cx - 80, cy - 120, cx + 140, cy - 120);
      addWire(cx + 20, cy - 80, cx + 20, cy - 120);
      addWire(cx + 140, cy - 120, cx + 140, cy - 40);
      // 下レール（出力− / GND）
      addWire(cx - 80, cy + 80, cx - 80, cy + 120);
      addWire(cx - 80, cy + 120, cx + 140, cy + 120);
      addWire(cx + 140, cy + 40, cx + 140, cy + 120);

      addProbe("v", ac.id, "Vin (交流入力)");
      addProbe("v", rl.id, "Vout (全波整流出力)");
    } else if (name === "bjt-switch") {
      state.timePerDiv = 0.005;
      const vcc = createComponent("dc", cx - 180, cy, 90, { label: "Vcc", value: 5 });
      const sw = createComponent("switch", cx - 100, cy + 20, 0, { label: "SW1", closed: true });
      const rb = createComponent("resistor", cx - 20, cy + 20, 0, { label: "Rb", value: 1000 });
      const q1 = createComponent("npn", cx + 60, cy + 20, 0, { label: "Q1", beta: 100 });
      const rc = createComponent("resistor", cx + 80, cy - 60, 90, { label: "Rc", value: 220 });
      const led = createComponent("led", cx + 80, cy - 140, 90, { label: "LED1", vf: 2.0, color: "#34d399" });
      const gnd = createComponent("gnd", cx - 180, cy + 100, 0, { label: "GND" });
      state.components.push(vcc, sw, rb, q1, rc, led, gnd);

      // Vcc(+) -> 上レール -> LED1アノード
      addWire(cx - 180, cy - 40, cx - 180, cy - 180);
      addWire(cx - 180, cy - 180, cx + 80, cy - 180);
      // Vcc(+) -> SW1入力（電源を跨がずに左側を迂回）
      addWire(cx - 180, cy - 40, cx - 220, cy - 40);
      addWire(cx - 220, cy - 40, cx - 220, cy + 20);
      addWire(cx - 220, cy + 20, cx - 140, cy + 20);
      // GND ライン
      addWire(cx + 80, cy + 60, cx + 80, cy + 100);
      addWire(cx + 80, cy + 100, cx - 180, cy + 100);
      addWire(cx - 180, cy + 40, cx - 180, cy + 100);

      addProbe("v", q1.id, "Vce (Q1)");
      addProbe("i", led.id, "I_LED");
    } else if (name === "logic-demo") {
      state.timePerDiv = 0.005;
      const clk = createComponent("clock", cx - 160, cy - 20, 0, { label: "CLK", freq: 100, amp: 5 });
      const lin = createComponent("logicIn", cx - 160, cy + 20, 0, { label: "EN", high: true, amp: 5 });
      const gAnd = createComponent("gate_and", cx - 20, cy, 0, { label: "U1" });
      const gNot = createComponent("gate_not", cx + 100, cy, 0, { label: "U2" });
      const r1 = createComponent("resistor", cx + 160, cy + 60, 90, { label: "R1", value: 1000 });
      const gnd = createComponent("gnd", cx + 160, cy + 120, 0, { label: "GND" });
      state.components.push(clk, lin, gAnd, gNot, r1, gnd);

      addWire(cx - 120, cy - 20, cx - 60, cy - 20);
      addWire(cx - 120, cy + 20, cx - 60, cy + 20);
      addWire(cx + 20, cy, cx + 60, cy);
      addWire(cx + 140, cy, cx + 160, cy);
      addWire(cx + 160, cy, cx + 160, cy + 20);
      addWire(cx + 160, cy + 100, cx + 160, cy + 120);

      addProbe("v", clk.id, "CLK (入力)");
      addProbe("v", gAnd.id, "AND出力");
      addProbe("v", gNot.id, "NOT出力");
    } else if (name === "divider") {
      state.timePerDiv = 0.005;
      const dc = createComponent("dc", cx - 120, cy, 90, { label: "V1", value: 10 });
      const r1 = createComponent("resistor", cx + 20, cy - 80, 0, { label: "R1", value: 1000 });
      const r2 = createComponent("resistor", cx + 120, cy, 90, { label: "R2", value: 2000 });
      const gnd = createComponent("gnd", cx - 120, cy + 80, 0, { label: "GND" });
      state.components.push(dc, r1, r2, gnd);

      addWire(cx - 120, cy - 40, cx - 120, cy - 80);
      addWire(cx - 120, cy - 80, cx - 20, cy - 80);
      addWire(cx + 60, cy - 80, cx + 120, cy - 80);
      addWire(cx + 120, cy - 80, cx + 120, cy - 40);
      addWire(cx + 120, cy + 40, cx + 120, cy + 80);
      addWire(cx + 120, cy + 80, cx - 120, cy + 80);
      addWire(cx - 120, cy + 40, cx - 120, cy + 80);

      addProbe("v", dc.id, "V1 (電源電圧)");
      addProbe("v", r2.id, "V_R2 (分圧出力)");
      addProbe("i", r1.id, "I (電流)");
    }

    if (els.selTimeDiv) els.selTimeDiv.value = String(state.timePerDiv);
    renderProbeList();
    renderPropPanel();
    scheduleSave();
  }

  // =========================================================================
  // プローブ管理
  // =========================================================================
  function addProbe(kind, compId, customLabel) {
    const existing = state.probes.find((p) => p.kind === kind && p.targetId === compId);
    if (existing) {
      setStatus(`すでに CH${existing.ch} で測定中です`);
      return;
    }
    if (state.probes.length >= MAX_PROBES) {
      setStatus("プローブは最大4chです。どれか解除してください", "warn");
      return;
    }
    const comp = state.components.find((c) => c.id === compId);
    if (!comp || comp.type === "gnd") return;

    const usedCh = new Set(state.probes.map((p) => p.ch));
    let ch = 1;
    while (usedCh.has(ch) && ch <= MAX_PROBES) ch++;

    const baseName = comp.label || PART_LABELS[comp.type] || comp.id;
    const label = customLabel || (kind === "v" ? `V(${baseName})` : `I(${baseName})`);
    state.probes.push({
      id: genId("pr"),
      ch,
      kind,
      targetId: compId,
      label,
      color: TRACE_COLORS[(ch - 1) % TRACE_COLORS.length]
    });
    renderProbeList();
    scheduleSave();
  }

  function removeProbe(probeId) {
    const idx = state.probes.findIndex((p) => p.id === probeId);
    if (idx < 0) return;
    state.probes.splice(idx, 1);
    for (const s of state.scopeSamples) {
      s.values.splice(idx, 1);
    }
    renderProbeList();
    scheduleSave();
  }

  function renderProbeList() {
    if (!els.probeList) return;
    if (state.probes.length === 0) {
      els.probeList.innerHTML = `<p class="empty-hint">左の「電圧プローブ」「電流プローブ」を選んで素子をクリックすると、ここに波形チャンネルが追加されます。</p>`;
      return;
    }
    els.probeList.innerHTML = state.probes
      .map(
        (p) => `
      <div class="probe-item" style="border-left-color:${p.color}">
        <div class="probe-meta">
          <strong style="color:${p.color}">CH${p.ch}: ${p.label}</strong>
          <span>${p.kind === "v" ? "素子両端電圧 [V]" : "通過電流 [mA]"}</span>
        </div>
        <button type="button" class="btn-link-sm" data-rm-probe="${p.id}" title="解除">✕</button>
      </div>`
      )
      .join("");
    els.probeList.querySelectorAll("[data-rm-probe]").forEach((btn) => {
      btn.addEventListener("click", () => removeProbe(btn.getAttribute("data-rm-probe")));
    });
  }

  // =========================================================================
  // ステータス表示・モード切替
  // =========================================================================
  function setStatus(msg, level) {
    if (!els.circuitStatusMsg) return;
    els.circuitStatusMsg.textContent = msg;
    els.circuitStatusMsg.className = "status-msg" + (level ? ` ${level}` : "");
  }

  function updateRunUI() {
    els.runIcon.textContent = state.running ? "⏸" : "▶";
    els.runLabel.textContent = state.running ? "一時停止" : "実行";
    els.scopeLed.classList.toggle("paused", !state.running);
  }

  function updateToolUI() {
    document.querySelectorAll(".tool-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-tool") === state.tool);
    });
    document.querySelectorAll(".part-btn").forEach((b) => {
      b.classList.toggle("active", state.tool === "place" && b.getAttribute("data-part") === state.placePart);
    });
    const labels = {
      select: "選択 / 範囲選択 / 移動モード",
      pan: "画面移動（パン）モード",
      wire: "導線（Wire）配線モード",
      probeV: "電圧プローブ配置モード（素子をクリック）",
      probeI: "電流プローブ配置モード（素子をクリック）",
      place: `配置モード: ${PART_LABELS[state.placePart] || ""}（Rで回転）`
    };
    if (els.circuitModeLabel) {
      els.circuitModeLabel.textContent = labels[state.tool] || "";
    }
    if (state.isPanning) {
      els.circuitCanvas.style.cursor = "grabbing";
    } else if (state.tool === "pan" || state.spaceHeld) {
      els.circuitCanvas.style.cursor = "grab";
    } else if (state.tool === "wire" || state.tool === "place") {
      els.circuitCanvas.style.cursor = "crosshair";
    } else if (state.tool === "probeV" || state.tool === "probeI") {
      els.circuitCanvas.style.cursor = "pointer";
    } else {
      els.circuitCanvas.style.cursor = "default";
    }
  }

  // =========================================================================
  // 右パネル：選択素子のプロパティ
  // =========================================================================
  function renderPropPanel() {
    if (!els.propPanel) return;
    const totalComp = state.selectedCompIds.size;
    const totalWire = state.selectedWireIds.size;

    if (totalComp + totalWire === 0) {
      els.propPanel.innerHTML = `<p class="empty-hint">回路図上の素子をクリック、または空白をドラッグして複数選択できます。</p>`;
      return;
    }

    if (totalComp > 1 || (totalComp >= 1 && totalWire >= 1) || totalWire > 0) {
      const parts = [];
      if (totalComp > 0) parts.push(`素子 ${totalComp}個`);
      if (totalWire > 0) parts.push(`導線 ${totalWire}本`);
      els.propPanel.innerHTML = `
        <div style="font-weight:700;margin-bottom:6px;color:var(--accent)">複数選択中</div>
        <p class="empty-hint">${parts.join("・")} を選択しています。ドラッグで一括移動できます。</p>
        <div class="prop-actions">
          ${totalComp > 0 ? `<button type="button" class="btn btn-secondary btn-xs" id="btnMultiRotate">↻ 回転 (R)</button>` : ""}
          <button type="button" class="btn btn-secondary btn-xs" id="btnMultiDelete" style="color:var(--danger)">🗑 まとめて削除</button>
        </div>
      `;
      const mr = document.getElementById("btnMultiRotate");
      if (mr) mr.addEventListener("click", rotateCurrent);
      const md = document.getElementById("btnMultiDelete");
      if (md) md.addEventListener("click", deleteSelected);
      return;
    }

    const c = getSingleSelectedComp();
    if (!c) return;

    let fields = `
      <div class="form-group">
        <label class="form-label">ラベル</label>
        <input type="text" class="text-input" id="propLabel" value="${c.label || ""}" placeholder="${PART_LABELS[c.type]}" />
      </div>`;

    if (c.type === "resistor") {
      fields += `
      <div class="form-group">
        <label class="form-label">抵抗値 R [Ω]</label>
        <input type="number" class="text-input mono" id="propVal" value="${c.value}" min="0.1" step="any" />
      </div>`;
    } else if (c.type === "capacitor") {
      fields += `
      <div class="form-group">
        <label class="form-label">静電容量 C [µF]</label>
        <input type="number" class="text-input mono" id="propVal" value="${c.value}" min="0.001" step="any" />
      </div>`;
    } else if (c.type === "inductor") {
      fields += `
      <div class="form-group">
        <label class="form-label">インダクタンス L [mH]</label>
        <input type="number" class="text-input mono" id="propVal" value="${c.value}" min="0.001" step="any" />
      </div>`;
    } else if (c.type === "dc") {
      fields += `
      <div class="form-group">
        <label class="form-label">直流電圧 [V]</label>
        <input type="number" class="text-input mono" id="propVal" value="${c.value}" step="any" />
      </div>`;
    } else if (c.type === "ac") {
      fields += `
      <div class="form-group">
        <label class="form-label">波形</label>
        <select class="select-input" id="propWave">
          <option value="sine" ${c.waveform === "sine" ? "selected" : ""}>正弦波 (Sine)</option>
          <option value="square" ${c.waveform === "square" ? "selected" : ""}>矩形波 (Square)</option>
          <option value="triangle" ${c.waveform === "triangle" ? "selected" : ""}>三角波 (Triangle)</option>
        </select>
      </div>
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">振幅 [V]</label>
          <input type="number" class="text-input mono" id="propAmp" value="${c.amp}" step="any" />
        </div>
        <div class="form-group">
          <label class="form-label">周波数 [Hz]</label>
          <input type="number" class="text-input mono" id="propFreq" value="${c.freq}" min="0.1" step="any" />
        </div>
      </div>`;
    } else if (c.type === "diode" || c.type === "led") {
      fields += `
      <div class="form-group">
        <label class="form-label">順方向電圧 Vf [V]</label>
        <input type="number" class="text-input mono" id="propVf" value="${c.vf}" min="0.1" max="5" step="0.1" />
      </div>`;
      if (c.type === "led") {
        fields += `
        <div class="form-group">
          <label class="form-label">LED 発光色</label>
          <select class="select-input" id="propLedColor">
            <option value="#34d399" ${(!c.color || c.color === "#34d399") ? "selected" : ""}>緑 (Green)</option>
            <option value="#f43f5e" ${c.color === "#f43f5e" ? "selected" : ""}>赤 (Red)</option>
            <option value="#38bdf8" ${c.color === "#38bdf8" ? "selected" : ""}>青 (Blue)</option>
            <option value="#fbbf24" ${c.color === "#fbbf24" ? "selected" : ""}>黄 (Yellow)</option>
            <option value="#fb923c" ${c.color === "#fb923c" ? "selected" : ""}>橙 (Orange)</option>
            <option value="#f8fafc" ${c.color === "#f8fafc" ? "selected" : ""}>白 (White)</option>
          </select>
        </div>`;
      }
    } else if (c.type === "npn" || c.type === "pnp") {
      fields += `
      <div class="form-group">
        <label class="form-label">直流電流増幅率 β (hFE)</label>
        <input type="number" class="text-input mono" id="propBeta" value="${c.beta}" min="10" max="1000" step="10" />
      </div>`;
    } else if (c.type === "clock") {
      fields += `
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">周波数 [Hz]</label>
          <input type="number" class="text-input mono" id="propFreq" value="${c.freq}" min="0.5" step="any" />
        </div>
        <div class="form-group">
          <label class="form-label">電圧 [V]</label>
          <input type="number" class="text-input mono" id="propAmp" value="${c.amp}" min="1" step="0.5" />
        </div>
      </div>`;
    } else if (c.type === "logicIn") {
      fields += `
      <div class="form-group">
        <button type="button" class="btn ${c.high ? "btn-primary" : "btn-secondary"} full-w" id="btnToggleLogicIn">
          ${c.high ? "出力: HIGH (1 / 5V) → クリックで LOW" : "出力: LOW (0 / 0V) → クリックで HIGH"}
        </button>
      </div>`;
    } else if (c.type === "switch") {
      fields += `
      <div class="form-group">
        <button type="button" class="btn ${c.closed ? "btn-primary" : "btn-secondary"} full-w" id="btnToggleSwitch">
          ${c.closed ? "状態: ON（閉じる）→ クリックで OFF" : "状態: OFF（開く）→ クリックで ON"}
        </button>
      </div>`;
    }

    const probeBtns =
      c.type !== "gnd"
        ? `
      <div class="prop-actions">
        <button type="button" class="btn btn-secondary btn-xs" id="btnPropAddV">＋ 電圧測定</button>
        <button type="button" class="btn btn-secondary btn-xs" id="btnPropAddI">＋ 電流測定</button>
      </div>
      <div class="prop-live-grid">
        <div class="prop-metric"><span>電圧 V</span><strong id="liveV">—</strong></div>
        <div class="prop-metric"><span>電流 I</span><strong id="liveI">—</strong></div>
        <div class="prop-metric"><span>電力 P</span><strong id="liveP">—</strong></div>
      </div>`
        : "";

    els.propPanel.innerHTML = `
      <div style="font-weight:700;margin-bottom:8px;color:var(--accent)">${PART_LABELS[c.type]}</div>
      ${fields}
      ${probeBtns}
    `;

    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", (e) => { fn(e); scheduleSave(); });
    };
    bind("propLabel", (e) => { c.label = e.target.value; });
    bind("propVal", (e) => {
      const v = parseFloat(e.target.value);
      if (Number.isFinite(v)) c.value = v;
    });
    bind("propAmp", (e) => {
      const v = parseFloat(e.target.value);
      if (Number.isFinite(v)) c.amp = v;
    });
    bind("propFreq", (e) => {
      const v = parseFloat(e.target.value);
      if (Number.isFinite(v)) c.freq = Math.max(0.1, v);
    });
    bind("propVf", (e) => {
      const v = parseFloat(e.target.value);
      if (Number.isFinite(v)) c.vf = v;
    });
    bind("propBeta", (e) => {
      const v = parseFloat(e.target.value);
      if (Number.isFinite(v)) c.beta = Math.max(10, v);
    });
    const linBtn = document.getElementById("btnToggleLogicIn");
    if (linBtn) {
      linBtn.addEventListener("click", () => {
        c.high = !c.high;
        renderPropPanel();
        scheduleSave();
      });
    }
    const ledColorEl = document.getElementById("propLedColor");
    if (ledColorEl) {
      ledColorEl.addEventListener("change", (e) => {
        c.color = e.target.value;
        scheduleSave();
      });
    }
    const waveEl = document.getElementById("propWave");
    if (waveEl) {
      waveEl.addEventListener("change", (e) => {
        c.waveform = e.target.value;
        scheduleSave();
      });
    }
    const swBtn = document.getElementById("btnToggleSwitch");
    if (swBtn) {
      swBtn.addEventListener("click", () => {
        c.closed = !c.closed;
        renderPropPanel();
        scheduleSave();
      });
    }
    const addVBtn = document.getElementById("btnPropAddV");
    if (addVBtn) addVBtn.addEventListener("click", () => addProbe("v", c.id));
    const addIBtn = document.getElementById("btnPropAddI");
    if (addIBtn) addIBtn.addEventListener("click", () => addProbe("i", c.id));
  }

  function updateLiveMetrics() {
    const c = getSingleSelectedComp();
    if (!c) return;
    const lv = document.getElementById("liveV");
    if (!lv) return;
    const r = sim.lastResults.compValues.get(c.id);
    if (!r) return;
    lv.textContent = formatSI(r.v, "V", 2);
    document.getElementById("liveI").textContent = formatSI(r.i, "A", 2);
    document.getElementById("liveP").textContent = formatSI(r.p, "W", 2);
  }

  // =========================================================================
  // ヒットテスト（ワールド座標）
  // =========================================================================
  function findTerminalAt(x, y, radius) {
    const r = (radius || 13) / Math.max(0.5, state.view.zoom);
    let best = null;
    let bestDist = r;
    for (const c of state.components) {
      const terms = Solver.getTerminalCoords(c, GRID);
      for (const t of terms) {
        const d = Math.hypot(x - t.x, y - t.y);
        if (d < bestDist) {
          bestDist = d;
          best = { x: t.x, y: t.y, comp: c };
        }
      }
    }
    return best;
  }

  function findCompAt(x, y) {
    for (let i = state.components.length - 1; i >= 0; i--) {
      const c = state.components[i];
      if (Math.hypot(x - c.x, y - c.y) <= 28) return c;
    }
    return null;
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function findWireAt(x, y) {
    const tol = 7 / Math.max(0.5, state.view.zoom);
    for (let i = state.wires.length - 1; i >= 0; i--) {
      const w = state.wires[i];
      if (distToSegment(x, y, w.x1, w.y1, w.x2, w.y2) <= tol) return w;
    }
    return null;
  }

  // =========================================================================
  // 回路図描画
  // =========================================================================
  function voltageToColor(v) {
    if (!state.showVoltageColor) return getCssVar("--plot-axis", "#cbd5e1");
    if (v > 0.25) {
      const t = Math.min(1, v / 8);
      return `rgba(${Math.round(56 + t * 20)}, ${Math.round(189 + t * 40)}, ${Math.round(248 - t * 90)}, 0.95)`;
    }
    if (v < -0.25) {
      const t = Math.min(1, -v / 8);
      return `rgba(244, ${Math.round(114 - t * 40)}, ${Math.round(182 - t * 40)}, 0.95)`;
    }
    return getCssVar("--plot-subtext", "#94a3b8");
  }

  function drawComponentSymbol(ctx, c, isSelected, isGhost) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(((c.rot || 0) * Math.PI) / 180);
    if (isGhost) ctx.globalAlpha = 0.55;

    const stroke = isSelected ? getCssVar("--accent", "#38bdf8") : getCssVar("--text-primary", "#eef3fb");
    const wireCol = getCssVar("--plot-axis", "#cbd5e1");
    ctx.lineWidth = isSelected ? 2.8 : 2.1;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (isSelected) {
      ctx.save();
      ctx.fillStyle = getCssVar("--accent-soft", "rgba(56,189,248,0.14)");
      ctx.strokeStyle = getCssVar("--accent", "#38bdf8");
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      if (c.type === "gnd") {
        ctx.beginPath();
        ctx.arc(0, 12, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(-44, -24, 88, 48, 8);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    if (c.type === "gnd") {
      ctx.strokeStyle = stroke;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 12);
      ctx.moveTo(-14, 12);
      ctx.lineTo(14, 12);
      ctx.moveTo(-9, 18);
      ctx.lineTo(9, 18);
      ctx.moveTo(-4, 24);
      ctx.lineTo(4, 24);
      ctx.stroke();
    } else if (c.type === "resistor") {
      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.lineTo(-20, 0);
      ctx.moveTo(20, 0);
      ctx.lineTo(40, 0);
      ctx.stroke();

      ctx.strokeStyle = stroke;
      ctx.fillStyle = getCssVar("--bg-surface", "#121a2a");
      ctx.beginPath();
      ctx.rect(-20, -9, 40, 18);
      ctx.fill();
      ctx.stroke();
    } else if (c.type === "capacitor") {
      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.lineTo(-6, 0);
      ctx.moveTo(6, 0);
      ctx.lineTo(40, 0);
      ctx.stroke();

      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-6, -16);
      ctx.lineTo(-6, 16);
      ctx.moveTo(6, -16);
      ctx.lineTo(6, 16);
      ctx.stroke();
    } else if (c.type === "inductor") {
      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.lineTo(-24, 0);
      ctx.moveTo(24, 0);
      ctx.lineTo(40, 0);
      ctx.stroke();

      ctx.strokeStyle = stroke;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.arc(-18 + i * 12, 0, 6, Math.PI, 0, false);
      }
      ctx.stroke();
    } else if (c.type === "diode") {
      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.lineTo(-10, 0);
      ctx.moveTo(10, 0);
      ctx.lineTo(40, 0);
      ctx.stroke();

      ctx.strokeStyle = stroke;
      ctx.fillStyle = sim.diodeStates.get(c.id) ? getCssVar("--trace-3", "#34d399") : getCssVar("--bg-surface", "#121a2a");
      ctx.beginPath();
      ctx.moveTo(-10, -11);
      ctx.lineTo(10, 0);
      ctx.lineTo(-10, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(10, -12);
      ctx.lineTo(10, 12);
      ctx.stroke();
    } else if (c.type === "dc" || c.type === "ac") {
      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.lineTo(-19, 0);
      ctx.moveTo(19, 0);
      ctx.lineTo(40, 0);
      ctx.stroke();

      ctx.strokeStyle = c.type === "dc" ? getCssVar("--trace-2", "#fbbf24") : getCssVar("--accent", "#38bdf8");
      ctx.fillStyle = getCssVar("--bg-surface", "#121a2a");
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (c.type === "dc") {
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-2, 0);
        ctx.moveTo(-6, -4);
        ctx.lineTo(-6, 4);
        ctx.moveTo(4, 0);
        ctx.lineTo(11, 0);
        ctx.stroke();
      } else {
        ctx.beginPath();
        for (let i = -10; i <= 10; i++) {
          const y = Math.sin((i / 10) * Math.PI) * -7;
          if (i === -10) ctx.moveTo(i, y);
          else ctx.lineTo(i, y);
        }
        ctx.stroke();
      }
    } else if (c.type === "switch") {
      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.lineTo(-16, 0);
      ctx.moveTo(16, 0);
      ctx.lineTo(40, 0);
      ctx.stroke();

      ctx.strokeStyle = c.closed ? getCssVar("--trace-3", "#34d399") : getCssVar("--danger", "#f87171");
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      if (c.closed) ctx.lineTo(16, 0);
      else ctx.lineTo(14, -14);
      ctx.stroke();

      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.arc(-16, 0, 3.2, 0, Math.PI * 2);
      ctx.arc(16, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.type === "led") {
      const cv = sim.lastResults.compValues.get(c.id);
      const current = cv ? cv.i : 0;
      const isLit = current > 0.0002;
      const brightness = isLit ? Math.min(1, Math.max(0.25, current / 0.015)) : 0;
      const ledColor = c.color || "#34d399";

      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.lineTo(-10, 0);
      ctx.moveTo(10, 0);
      ctx.lineTo(40, 0);
      ctx.stroke();

      if (isLit) {
        ctx.save();
        // 電流に応じたラジアルグラデーション発光ハロー
        const glowR = 26 + brightness * 24;
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
        grad.addColorStop(0, "rgba(255, 255, 255, " + (0.75 * brightness).toFixed(2) + ")");
        grad.addColorStop(0.32, ledColor);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = 0.45 + 0.5 * brightness;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, glowR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      if (isLit) {
        ctx.shadowColor = ledColor;
        ctx.shadowBlur = 12 + brightness * 16;
      }
      ctx.strokeStyle = isLit ? "#ffffff" : stroke;
      ctx.fillStyle = isLit ? ledColor : getCssVar("--bg-surface", "#121a2a");
      ctx.beginPath();
      ctx.moveTo(-10, -11);
      ctx.lineTo(10, 0);
      ctx.lineTo(-10, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(10, -12);
      ctx.lineTo(10, 12);
      ctx.stroke();
      ctx.restore();

      // 発光矢印（点灯時は明るく発光色）
      ctx.strokeStyle = isLit ? "#fde047" : getCssVar("--text-muted", "#6e81a0");
      ctx.lineWidth = isLit ? 2.0 : 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, -14); ctx.lineTo(5, -23);
      ctx.moveTo(3, -12); ctx.lineTo(12, -21);
      ctx.stroke();
      if (isLit) {
        // 矢印先端
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(5, -23, 1.8, 0, Math.PI * 2);
        ctx.arc(12, -21, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (c.type === "npn" || c.type === "pnp") {
      // 端子: B=(-40,0), C=(20,-40), E=(20,40)
      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(-40, 0); ctx.lineTo(-6, 0);
      ctx.moveTo(20, -40); ctx.lineTo(20, -22); ctx.lineTo(-6, -10);
      ctx.moveTo(20, 40); ctx.lineTo(20, 22); ctx.lineTo(-6, 10);
      ctx.stroke();

      // 円外枠
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(2, 0, 24, 0, Math.PI * 2);
      ctx.stroke();

      // ベースバー
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(-6, -16);
      ctx.lineTo(-6, 16);
      ctx.stroke();

      // エミッタ矢印
      ctx.fillStyle = stroke;
      ctx.beginPath();
      if (c.type === "npn") {
        ctx.moveTo(18, 21);
        ctx.lineTo(6, 20);
        ctx.lineTo(11, 11);
      } else {
        ctx.moveTo(-4, 11);
        ctx.lineTo(8, 12);
        ctx.lineTo(3, 21);
      }
      ctx.closePath();
      ctx.fill();
    } else if (c.type === "clock" || c.type === "logicIn") {
      const cv = sim.lastResults.compValues.get(c.id);
      const isHigh = cv ? cv.v >= 2.5 : !!c.high;
      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(40, 0);
      ctx.stroke();

      ctx.strokeStyle = isHigh ? getCssVar("--trace-3", "#34d399") : getCssVar("--border-strong", "#64748b");
      ctx.fillStyle = isHigh ? "rgba(52, 211, 153, 0.2)" : getCssVar("--bg-input", "#0c1321");
      ctx.beginPath();
      ctx.roundRect(-22, -16, 40, 32, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isHigh ? getCssVar("--trace-3", "#34d399") : getCssVar("--text-secondary", "#a8b8d2");
      ctx.font = "700 12px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (c.type === "clock") {
        ctx.beginPath();
        ctx.moveTo(-14, 6); ctx.lineTo(-14, -6); ctx.lineTo(-4, -6);
        ctx.lineTo(-4, 6); ctx.lineTo(6, 6); ctx.lineTo(6, -6); ctx.lineTo(12, -6);
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillText(c.high ? "1" : "0", -2, 1);
      }
    } else if (Solver.isLogicGate(c.type)) {
      const isSingle = Solver.isSingleInputGate(c.type);
      const hasBubble = c.type === "gate_not" || c.type === "gate_nand" || c.type === "gate_nor" || c.type === "gate_xnor";
      const isAnd = c.type === "gate_and" || c.type === "gate_nand";
      const isOr = c.type === "gate_or" || c.type === "gate_nor";
      const isXor = c.type === "gate_xor" || c.type === "gate_xnor";

      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      if (isSingle) {
        ctx.moveTo(-40, 0); ctx.lineTo(-18, 0);
      } else {
        const inEnd = isAnd ? -20 : -14;
        ctx.moveTo(-40, -20); ctx.lineTo(inEnd, -20);
        ctx.moveTo(-40, 20); ctx.lineTo(inEnd, 20);
      }
      ctx.moveTo(hasBubble ? 26 : 18, 0);
      ctx.lineTo(40, 0);
      ctx.stroke();

      ctx.strokeStyle = stroke;
      ctx.fillStyle = getCssVar("--bg-surface-elevated", "#182338");
      ctx.lineWidth = isSelected ? 2.8 : 2.1;

      if (isSingle) {
        // バッファ / NOT 三角形
        ctx.beginPath();
        ctx.moveTo(-18, -20);
        ctx.lineTo(18, 0);
        ctx.lineTo(-18, 20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (c.type === "gate_schmitt") {
          ctx.beginPath();
          ctx.moveTo(-10, 4); ctx.lineTo(-4, 4); ctx.lineTo(-2, -4); ctx.lineTo(4, -4);
          ctx.moveTo(-6, 4); ctx.lineTo(-4, -4);
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      } else if (isAnd) {
        // AND / NAND (D形)
        ctx.beginPath();
        ctx.moveTo(-20, -24);
        ctx.lineTo(-2, -24);
        ctx.arc(-2, 0, 24, -Math.PI / 2, Math.PI / 2, false);
        ctx.lineTo(-20, 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (isOr || isXor) {
        // OR / NOR / XOR / XNOR (MIL曲線)
        ctx.beginPath();
        ctx.moveTo(-20, -24);
        ctx.quadraticCurveTo(4, -24, 22, 0);
        ctx.quadraticCurveTo(4, 24, -20, 24);
        ctx.quadraticCurveTo(-8, 0, -20, -24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (isXor) {
          ctx.beginPath();
          ctx.moveTo(-26, -24);
          ctx.quadraticCurveTo(-14, 0, -26, 24);
          ctx.stroke();
        }
      }

      if (hasBubble) {
        ctx.beginPath();
        ctx.arc(22, 0, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = getCssVar("--bg-surface", "#121a2a");
        ctx.fill();
        ctx.stroke();
      }
    } else if (Solver.isFETType(c.type)) {
      // MOSFET / JFET / GaN FET (G=(-40,0), D=(20,-40), S=(20,40))
      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(-40, 0); ctx.lineTo(-10, 0);
      ctx.moveTo(20, -40); ctx.lineTo(20, -14); ctx.lineTo(0, -14);
      ctx.moveTo(20, 40); ctx.lineTo(20, 14); ctx.lineTo(0, 14);
      ctx.stroke();

      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-10, -16); ctx.lineTo(-10, 16);
      ctx.moveTo(0, -18); ctx.lineTo(0, 18);
      ctx.stroke();

      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(4, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
    } else if (Solver.isOpampLike(c.type)) {
      // オペアンプ / コンパレータ 三角形
      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(-40, -20); ctx.lineTo(-20, -20);
      ctx.moveTo(-40, 20); ctx.lineTo(-20, 20);
      ctx.moveTo(24, 0); ctx.lineTo(40, 0);
      ctx.stroke();

      ctx.strokeStyle = stroke;
      ctx.fillStyle = getCssVar("--bg-surface-elevated", "#182338");
      ctx.beginPath();
      ctx.moveTo(-20, -28);
      ctx.lineTo(24, 0);
      ctx.lineTo(-20, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = getCssVar("--accent", "#38bdf8");
      ctx.font = "700 13px Consolas, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("+", -15, -11);
      ctx.fillText("−", -15, 11);
    } else if (Solver.isFlipFlop(c.type)) {
      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(-40, -20); ctx.lineTo(-22, -20);
      ctx.moveTo(-40, 20); ctx.lineTo(-22, 20);
      ctx.moveTo(22, 0); ctx.lineTo(40, 0);
      ctx.stroke();
      ctx.strokeStyle = stroke;
      ctx.fillStyle = getCssVar("--bg-surface-elevated", "#182338");
      ctx.beginPath();
      ctx.roundRect(-22, -28, 44, 56, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = getCssVar("--accent", "#38bdf8");
      ctx.font = "700 11px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.type.replace("ff_", "").toUpperCase(), 0, 0);
    } else if (Solver.isVoltageSourceType(c.type) || c.type === "dc_current") {
      // 拡張電源・信号源フォールバック
      ctx.strokeStyle = wireCol;
      ctx.beginPath();
      ctx.moveTo(-40, 0); ctx.lineTo(-19, 0);
      ctx.moveTo(19, 0); ctx.lineTo(40, 0);
      ctx.stroke();
      ctx.strokeStyle = getCssVar("--trace-2", "#fbbf24");
      ctx.fillStyle = getCssVar("--bg-surface", "#121a2a");
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const sym = (Catalog && Catalog.getItem(c.type) ? Catalog.getItem(c.type).sym : "V");
      ctx.fillStyle = getCssVar("--text-primary", "#eef3fb");
      ctx.font = "700 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sym.slice(0, 4), 0, 1);
    } else if (c.type !== "gnd" && c.type !== "resistor" && c.type !== "capacitor" && c.type !== "inductor" && c.type !== "diode" && c.type !== "dc" && c.type !== "ac" && c.type !== "switch" && c.type !== "led" && c.type !== "npn" && c.type !== "pnp" && c.type !== "clock" && c.type !== "logicIn") {
      // その他カタログ素子の汎用シンボルボックス
      const terms = Solver.getTerminalCoords(c, GRID);
      ctx.strokeStyle = wireCol;
      if (terms.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(-40, 0); ctx.lineTo(-20, 0);
        ctx.moveTo(20, 0); ctx.lineTo(40, 0);
        ctx.stroke();
      }
      ctx.strokeStyle = stroke;
      ctx.fillStyle = getCssVar("--bg-surface-elevated", "#182338");
      ctx.beginPath();
      ctx.roundRect(-20, -14, 40, 28, 5);
      ctx.fill();
      ctx.stroke();
      const sym = (Catalog && Catalog.getItem(c.type) ? Catalog.getItem(c.type).sym : c.type.slice(0, 4));
      ctx.fillStyle = getCssVar("--accent", "#38bdf8");
      ctx.font = "700 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sym.slice(0, 4), 0, 1);
    }

    ctx.restore();

    if (c.type !== "gnd" && !isGhost) {
      const isVert = c.rot % 180 !== 0;
      ctx.save();
      ctx.font = "600 11px Segoe UI, sans-serif";
      ctx.fillStyle = getCssVar("--text-secondary", "#a8b8d2");
      ctx.textAlign = isVert ? "left" : "center";
      ctx.textBaseline = isVert ? "middle" : "bottom";
      const tx = isVert ? c.x + 26 : c.x;
      const ty = isVert ? c.y - 6 : c.y - 17;
      ctx.fillText(c.label || "", tx, ty);

      ctx.font = "11px Consolas, monospace";
      ctx.fillStyle = getCssVar("--text-muted", "#6e81a0");
      ctx.textBaseline = isVert ? "middle" : "top";
      ctx.fillText(formatCompValue(c), isVert ? c.x + 26 : c.x, isVert ? c.y + 8 : c.y + 18);
      ctx.restore();
    }

    if (!isGhost) {
      const terms = Solver.getTerminalCoords(c, GRID);
      for (const t of terms) {
        ctx.fillStyle = getCssVar("--bg-app", "#0b101b");
        ctx.strokeStyle = getCssVar("--accent", "#38bdf8");
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const attached = state.probes.filter((p) => p.targetId === c.id);
      attached.forEach((p, idx) => {
        const bx = c.x - 16 + idx * 24;
        const by = c.y - 34;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.roundRect(bx - 11, by - 8, 22, 16, 4);
        ctx.fill();
        ctx.fillStyle = "#0b101b";
        ctx.font = "700 9.5px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(p.kind === "v" ? `V${p.ch}` : `I${p.ch}`, bx, by + 0.5);
      });
    }
  }

  function renderCircuit() {
    const ctx = cCtx;
    ctx.clearRect(0, 0, cWidth, cHeight);
    ctx.fillStyle = getCssVar("--plot-bg", "#080d17");
    ctx.fillRect(0, 0, cWidth, cHeight);

    ctx.save();
    ctx.translate(state.view.panX, state.view.panY);
    ctx.scale(state.view.zoom, state.view.zoom);

    // 可視範囲のグリッドドットだけ描画
    const topLeft = screenToWorld(0, 0);
    const botRight = screenToWorld(cWidth, cHeight);
    const step = state.view.zoom < 0.45 ? GRID * 2 : GRID;
    const gx0 = Math.floor(topLeft.x / step) * step;
    const gy0 = Math.floor(topLeft.y / step) * step;
    ctx.fillStyle = getCssVar("--plot-grid-major", "rgba(148,163,184,0.22)");
    const dotSize = Math.max(1.2, 1.6 / state.view.zoom);
    for (let x = gx0; x <= botRight.x + step; x += step) {
      for (let y = gy0; y <= botRight.y + step; y += step) {
        ctx.fillRect(x - dotSize / 2, y - dotSize / 2, dotSize, dotSize);
      }
    }

    // ワイヤー
    const res = sim.lastResults;
    for (const w of state.wires) {
      const isSel = state.selectedWireIds.has(w.id);
      const nodeId = res.pointToNode.get(Solver.ptKey(w.x1, w.y1)) || 0;
      const nodeV = res.nodeVoltages[nodeId] || 0;
      ctx.save();
      ctx.strokeStyle = isSel ? getCssVar("--accent", "#38bdf8") : voltageToColor(nodeV);
      ctx.lineWidth = isSel ? 3.8 : 2.3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 電流フローアニメーション
    if (state.showCurrent && state.running && !res.singular) {
      for (const c of state.components) {
        if (c.type === "gnd") continue;
        const cv = res.compValues.get(c.id);
        if (!cv || Math.abs(cv.i) < 1e-6) continue;
        const terms = Solver.getTerminalCoords(c, GRID);
        const dir = cv.i >= 0 ? 1 : -1;
        const speed = Math.min(2.2, Math.max(0.25, Math.abs(cv.i) * 140));
        const phase = (((state.animPhase * speed * dir) % 1) + 1) % 1;
        const dx = terms[1].x - terms[0].x;
        const dy = terms[1].y - terms[0].y;
        ctx.fillStyle = "#fde047";
        for (let k = 0; k < 2; k++) {
          const u = (phase + k * 0.5) % 1;
          ctx.beginPath();
          ctx.arc(terms[0].x + dx * u, terms[0].y + dy * u, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 素子
    for (const c of state.components) {
      drawComponentSymbol(ctx, c, state.selectedCompIds.has(c.id), false);
    }

    // 配置ゴースト
    if (state.tool === "place" && state.placePart) {
      const ghost = createComponent(state.placePart, state.mouseGrid.x, state.mouseGrid.y, state.placeRot);
      drawComponentSymbol(ctx, ghost, false, true);
    }

    // 配線プレビュー
    if (state.wiringStart) {
      ctx.save();
      ctx.strokeStyle = getCssVar("--accent", "#38bdf8");
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(state.wiringStart.x, state.wiringStart.y);
      ctx.lineTo(state.mouseGrid.x, state.wiringStart.y);
      ctx.lineTo(state.mouseGrid.x, state.mouseGrid.y);
      ctx.stroke();
      ctx.restore();
    }

    // 矩形複数選択ボックス
    if (state.selectBox) {
      const b = state.selectBox;
      const rx = Math.min(b.x1, b.x2);
      const ry = Math.min(b.y1, b.y2);
      const rw = Math.abs(b.x2 - b.x1);
      const rh = Math.abs(b.y2 - b.y1);
      ctx.save();
      ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
      ctx.strokeStyle = getCssVar("--accent", "#38bdf8");
      ctx.lineWidth = 1.4 / state.view.zoom;
      ctx.setLineDash([5 / state.view.zoom, 4 / state.view.zoom]);
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.restore();
    }

    // 端子ホバー強調
    if (!state.selectBox && !state.isPanning) {
      const hovTerm = findTerminalAt(state.mousePos.x, state.mousePos.y, 13);
      if (hovTerm) {
        ctx.save();
        ctx.strokeStyle = getCssVar("--trace-2", "#fbbf24");
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hovTerm.x, hovTerm.y, 7.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  // =========================================================================
  // 疑似オシロスコープ描画
  // =========================================================================
  function renderScope() {
    const ctx = sCtx;
    ctx.clearRect(0, 0, sWidth, sHeight);
    ctx.fillStyle = getCssVar("--plot-bg", "#080d17");
    ctx.fillRect(0, 0, sWidth, sHeight);

    const padL = 44, padR = 12, padT = 12, padB = 22;
    const pw = Math.max(10, sWidth - padL - padR);
    const ph = Math.max(10, sHeight - padT - padB);
    const midY = padT + ph / 2;

    ctx.strokeStyle = getCssVar("--plot-grid-major", "rgba(148,163,184,0.2)");
    ctx.lineWidth = 1;
    for (let i = 0; i <= SCOPE_DIVS_X; i++) {
      const x = padL + (pw * i) / SCOPE_DIVS_X;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + ph);
      ctx.stroke();
    }
    for (let j = 0; j <= SCOPE_DIVS_Y; j++) {
      const y = padT + (ph * j) / SCOPE_DIVS_Y;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + pw, y);
      ctx.stroke();
    }

    ctx.strokeStyle = getCssVar("--plot-axis", "rgba(226,232,240,0.65)");
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padL, midY);
    ctx.lineTo(padL + pw, midY);
    ctx.stroke();

    const windowSec = state.timePerDiv * SCOPE_DIVS_X;
    const tEnd = Math.max(windowSec, sim.time - state.scopePanOffsetSec);
    const tStart = tEnd - windowSec;

    if (els.btnScopeLive) {
      els.btnScopeLive.classList.toggle("hidden", state.scopePanOffsetSec <= 1e-6);
    }

    let maxV = 5;
    let maxI = 5;
    for (const s of state.scopeSamples) {
      if (s.t < tStart) continue;
      state.probes.forEach((p, idx) => {
        const val = s.values[idx];
        if (!Number.isFinite(val)) return;
        if (p.kind === "v") maxV = Math.max(maxV, Math.abs(val) * 1.18);
        else maxI = Math.max(maxI, Math.abs(val) * 1.18);
      });
    }

    ctx.fillStyle = getCssVar("--plot-subtext", "#94a3b8");
    ctx.font = "10.5px Consolas, monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`+${maxV.toFixed(1)}V`, padL - 5, padT + 4);
    ctx.fillText(`0V`, padL - 5, midY);
    ctx.fillText(`-${maxV.toFixed(1)}V`, padL - 5, padT + ph - 4);

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`${(windowSec * 1000).toFixed(1)} ms ウィンドウ`, padL + pw / 2, padT + ph + 6);

    state.probes.forEach((p, idx) => {
      const scale = p.kind === "v" ? maxV : maxI;
      ctx.save();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      let started = false;
      for (const s of state.scopeSamples) {
        if (s.t < tStart || s.t > tEnd) continue;
        const val = s.values[idx];
        if (!Number.isFinite(val)) continue;
        const x = padL + ((s.t - tStart) / windowSec) * pw;
        const y = midY - (val / scale) * (ph * 0.48);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      ctx.restore();
    });

    // ドラッグ可能な A / B デュアルカーソル（カーソル測定モード）
    if (state.scopeCursorMode) {
      const drawOneCursor = (frac, label, color) => {
        const cx = padL + Math.max(0, Math.min(1, frac)) * pw;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(cx, padT);
        ctx.lineTo(cx, padT + ph);
        ctx.stroke();
        ctx.setLineDash([]);
        // 上部ハンドル
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(cx - 10, padT - 1, 20, 16, 4);
        ctx.fill();
        ctx.fillStyle = "#0b101b";
        ctx.font = "700 10px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, cx, padT + 7);
        ctx.restore();

        // 波形との交点ドット
        const targetT = tStart + Math.max(0, Math.min(1, frac)) * windowSec;
        const near = findNearestSample(targetT);
        if (near) {
          state.probes.forEach((p, idx) => {
            const val = near.values[idx];
            if (!Number.isFinite(val)) return;
            const scale = p.kind === "v" ? maxV : maxI;
            const py = midY - (val / scale) * (ph * 0.48);
            ctx.save();
            ctx.fillStyle = p.color;
            ctx.strokeStyle = "#0b101b";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(cx, py, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          });
        }
      };

      drawOneCursor(state.scopeCursorA, "A", "#38bdf8");
      drawOneCursor(state.scopeCursorB, "B", "#fbbf24");

      // A-B 間の薄いハイライト帯
      const xA = padL + state.scopeCursorA * pw;
      const xB = padL + state.scopeCursorB * pw;
      ctx.save();
      ctx.fillStyle = "rgba(56, 189, 248, 0.06)";
      ctx.fillRect(Math.min(xA, xB), padT, Math.abs(xB - xA), ph);
      ctx.restore();
    }

    if (state.scopeCursorX != null && state.scopeCursorX >= padL && state.scopeCursorX <= padL + pw && !state.draggingScopeCursor) {
      const cx = state.scopeCursorX;
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, padT);
      ctx.lineTo(cx, padT + ph);
      ctx.stroke();
      ctx.restore();

      const targetT = tStart + ((cx - padL) / pw) * windowSec;
      let nearest = null;
      let bestDt = Infinity;
      for (const s of state.scopeSamples) {
        const dt = Math.abs(s.t - targetT);
        if (dt < bestDt) {
          bestDt = dt;
          nearest = s;
        }
      }
      if (nearest && els.scopeCursorInfo) {
        els.scopeCursorInfo.classList.remove("hidden");
        const lines = [`t = ${(nearest.t * 1000).toFixed(2)} ms`];
        state.probes.forEach((p, idx) => {
          const val = nearest.values[idx];
          const unit = p.kind === "v" ? "V" : "mA";
          lines.push(`<span style="color:${p.color}">CH${p.ch}: ${Number.isFinite(val) ? val.toFixed(2) : "—"} ${unit}</span>`);
        });
        els.scopeCursorInfo.innerHTML = lines.join("<br/>");
      }
    } else if (els.scopeCursorInfo) {
      els.scopeCursorInfo.classList.add("hidden");
    }
  }

  function findNearestSample(targetT) {
    let nearest = null;
    let bestDt = Infinity;
    for (const s of state.scopeSamples) {
      const dt = Math.abs(s.t - targetT);
      if (dt < bestDt) {
        bestDt = dt;
        nearest = s;
      }
    }
    return nearest;
  }

  function renderScopeReadout() {
    if (!els.scopeReadoutBar) return;
    if (state.probes.length === 0) {
      els.scopeReadoutBar.innerHTML = `<div style="font-size:11.5px;color:var(--text-muted);padding:4px">プローブが未接続です。左パネルの「電圧プローブ」または「電流プローブ」で素子をクリックしてください。</div>`;
      if (els.scopeMeasureBar) els.scopeMeasureBar.classList.add("hidden");
      return;
    }
    const windowSec = state.timePerDiv * SCOPE_DIVS_X;
    const tEnd = Math.max(windowSec, sim.time - state.scopePanOffsetSec);
    const tStart = tEnd - windowSec;
    const recent = state.scopeSamples.filter((s) => s.t >= tStart && s.t <= tEnd);

    // カーソル測定バー更新
    if (els.scopeMeasureBar) {
      if (state.scopeCursorMode) {
        els.scopeMeasureBar.classList.remove("hidden");
        const tA = tStart + state.scopeCursorA * windowSec;
        const tB = tStart + state.scopeCursorB * windowSec;
        const dt = Math.abs(tB - tA);
        const freq = dt > 1e-9 ? 1 / dt : NaN;
        const sA = findNearestSample(tA);
        const sB = findNearestSample(tB);

        const pills = [
          `<span class="m-pill cur-a"><strong style="color:#38bdf8">A</strong> ${(tA * 1000).toFixed(2)} ms</span>`,
          `<span class="m-pill cur-b"><strong style="color:#fbbf24">B</strong> ${(tB * 1000).toFixed(2)} ms</span>`,
          `<span class="m-pill diff"><strong>Δt</strong> ${(dt * 1000).toFixed(2)} ms</span>`,
          `<span class="m-pill diff"><strong>1/Δt</strong> ${Number.isFinite(freq) ? (freq >= 1000 ? (freq / 1000).toFixed(2) + " kHz" : freq.toFixed(1) + " Hz") : "—"}</span>`
        ];

        state.probes.forEach((p, idx) => {
          const vA = sA ? sA.values[idx] : NaN;
          const vB = sB ? sB.values[idx] : NaN;
          const dV = Number.isFinite(vA) && Number.isFinite(vB) ? vB - vA : NaN;
          const unit = p.kind === "v" ? "V" : "mA";
          pills.push(
            `<span class="m-pill" style="border-left:3px solid ${p.color}"><strong>CH${p.ch} Δ${p.kind === "v" ? "V" : "I"}</strong> ${Number.isFinite(dV) ? (dV >= 0 ? "+" : "") + dV.toFixed(2) : "—"} ${unit} <span style="color:var(--text-muted)">(${Number.isFinite(vA) ? vA.toFixed(2) : "—"}→${Number.isFinite(vB) ? vB.toFixed(2) : "—"})</span></span>`
          );
        });

        // 2波形以上あり両方とも電圧なら、同一時刻での2波形差（CH1 - CH2）も表示
        if (state.probes.length >= 2 && state.probes[0].kind === "v" && state.probes[1].kind === "v") {
          const diffA = sA && Number.isFinite(sA.values[0]) && Number.isFinite(sA.values[1]) ? sA.values[0] - sA.values[1] : NaN;
          const diffB = sB && Number.isFinite(sB.values[0]) && Number.isFinite(sB.values[1]) ? sB.values[0] - sB.values[1] : NaN;
          let maxDiff = 0;
          for (const s of recent) {
            if (Number.isFinite(s.values[0]) && Number.isFinite(s.values[1])) {
              const d = Math.abs(s.values[0] - s.values[1]);
              if (d > maxDiff) maxDiff = d;
            }
          }
          pills.push(
            `<span class="m-pill diff"><strong>CH1−CH2</strong> A:${Number.isFinite(diffA) ? diffA.toFixed(2) : "—"}V / B:${Number.isFinite(diffB) ? diffB.toFixed(2) : "—"}V / 最大差:${maxDiff.toFixed(2)}V</span>`
          );
        }

        els.scopeMeasureBar.innerHTML = pills.join("");
      } else {
        els.scopeMeasureBar.classList.add("hidden");
      }
    }

    els.scopeReadoutBar.innerHTML = state.probes
      .map((p, idx) => {
        let last = NaN, min = Infinity, max = -Infinity, sumSq = 0, sum = 0, cnt = 0;
        for (const s of recent) {
          const v = s.values[idx];
          if (!Number.isFinite(v)) continue;
          last = v;
          if (v < min) min = v;
          if (v > max) max = v;
          sum += v;
          sumSq += v * v;
          cnt++;
        }
        const rms = cnt > 0 ? Math.sqrt(sumSq / cnt) : NaN;
        const avg = cnt > 0 ? sum / cnt : NaN;
        const vpp = cnt > 0 ? max - min : NaN;
        const unit = p.kind === "v" ? "V" : "mA";
        return `
        <div class="ch-card" style="border-left-color:${p.color}">
          <div class="ch-card-head" style="color:${p.color}">
            <span>CH${p.ch} ${p.label}</span>
          </div>
          <div class="ch-card-val">${Number.isFinite(last) ? last.toFixed(2) : "—"} ${unit}</div>
          <div class="ch-card-stats">Vpp: ${cnt ? vpp.toFixed(2) : "—"} / RMS: ${Number.isFinite(rms) ? rms.toFixed(2) : "—"} / Avg: ${Number.isFinite(avg) ? avg.toFixed(2) : "—"}</div>
          <div class="ch-card-stats">Max: ${cnt ? max.toFixed(2) : "—"} / Min: ${cnt ? min.toFixed(2) : "—"}</div>
        </div>`;
      })
      .join("");
  }

  // =========================================================================
  // キャンバスサイズ調整
  // =========================================================================
  function applyLayout() {
    if (els.circuitWorkspace) {
      els.circuitWorkspace.style.setProperty("--left-w", `${Math.round(state.layout.leftW)}px`);
      els.circuitWorkspace.style.setProperty("--right-w", `${Math.round(state.layout.rightW)}px`);
    }
    if (els.circuitCenter) {
      els.circuitCenter.style.setProperty("--scope-h", `${Math.round(state.layout.scopeH)}px`);
    }
    resizeCanvases();
  }

  function setupSplitters() {
    const bindDrag = (el, onMove) => {
      if (!el) return;
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        el.classList.add("dragging");
        const startX = e.clientX;
        const startY = e.clientY;
        const startLayout = { ...state.layout };

        const handleMove = (mv) => {
          onMove(mv.clientX - startX, mv.clientY - startY, startLayout);
          applyLayout();
        };
        const handleUp = () => {
          el.classList.remove("dragging");
          window.removeEventListener("pointermove", handleMove);
          window.removeEventListener("pointerup", handleUp);
          scheduleSave();
        };
        window.addEventListener("pointermove", handleMove);
        window.addEventListener("pointerup", handleUp);
      });
    };

    bindDrag(els.splitLeft, (dx, _dy, start) => {
      state.layout.leftW = Math.max(160, Math.min(440, start.leftW + dx));
    });
    bindDrag(els.splitRight, (dx, _dy, start) => {
      state.layout.rightW = Math.max(180, Math.min(460, start.rightW - dx));
    });
    bindDrag(els.splitScope, (_dx, dy, start) => {
      const maxH = els.circuitCenter ? Math.max(200, els.circuitCenter.clientHeight - 160) : 520;
      state.layout.scopeH = Math.max(140, Math.min(maxH, start.scopeH - dy));
    });
  }

  function resizeCanvases() {
    const dpr = window.devicePixelRatio || 1;
    if (els.circuitCanvasWrap) {
      const rect = els.circuitCanvasWrap.getBoundingClientRect();
      cWidth = Math.max(200, Math.floor(rect.width));
      cHeight = Math.max(180, Math.floor(rect.height));
      els.circuitCanvas.width = Math.floor(cWidth * dpr);
      els.circuitCanvas.height = Math.floor(cHeight * dpr);
      cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (els.scopeCanvasWrap) {
      const rect = els.scopeCanvasWrap.getBoundingClientRect();
      sWidth = Math.max(200, Math.floor(rect.width));
      sHeight = Math.max(100, Math.floor(rect.height));
      els.scopeCanvas.width = Math.floor(sWidth * dpr);
      els.scopeCanvas.height = Math.floor(sHeight * dpr);
      sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  // =========================================================================
  // イベント登録
  // =========================================================================
  function getScreenPos(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function setupEvents() {
    els.selTheme.addEventListener("change", () => applyTheme(els.selTheme.value));

    els.btnRunToggle.addEventListener("click", () => {
      state.running = !state.running;
      updateRunUI();
      setStatus(state.running ? "シミュレーション実行中" : "一時停止中");
      scheduleSave();
    });

    els.btnResetSim.addEventListener("click", () => {
      sim.reset();
      state.scopeSamples = [];
      setStatus("シミュレーション状態をリセットしました");
    });

    if (els.btnCircuitUndo) els.btnCircuitUndo.addEventListener("click", undoCircuit);
    if (els.btnCircuitRedo) els.btnCircuitRedo.addEventListener("click", redoCircuit);
    els.btnRotateComp.addEventListener("click", rotateCurrent);
    els.btnDeleteSelected.addEventListener("click", deleteSelected);
    els.btnClearCircuit.addEventListener("click", () => {
      state.components = [];
      state.wires = [];
      state.probes = [];
      state.scopeSamples = [];
      clearSelection();
      sim.reset();
      renderProbeList();
      renderPropPanel();
      setStatus("回路をすべて消去しました");
      scheduleSave();
    });

    els.chkShowCurrent.addEventListener("change", (e) => {
      state.showCurrent = e.target.checked;
      scheduleSave();
    });
    els.chkShowVoltageColor.addEventListener("change", (e) => {
      state.showVoltageColor = e.target.checked;
      scheduleSave();
    });

    els.selTimeDiv.addEventListener("change", (e) => {
      state.timePerDiv = parseFloat(e.target.value) || 0.002;
      scheduleSave();
    });
    els.selSimSpeed.addEventListener("change", (e) => {
      state.simSpeed = parseFloat(e.target.value) || 1;
      scheduleSave();
    });
    els.selSubsteps.addEventListener("change", (e) => {
      state.substeps = parseInt(e.target.value, 10) || 20;
      scheduleSave();
    });
    els.btnScopeClear.addEventListener("click", () => {
      state.scopeSamples = [];
    });
    els.btnClearProbes.addEventListener("click", () => {
      state.probes = [];
      state.scopeSamples = [];
      renderProbeList();
      scheduleSave();
    });

    // ズームボタン
    if (els.btnZoomIn) els.btnZoomIn.addEventListener("click", () => zoomAt(cWidth / 2, cHeight / 2, 1.2));
    if (els.btnZoomOut) els.btnZoomOut.addEventListener("click", () => zoomAt(cWidth / 2, cHeight / 2, 1 / 1.2));
    if (els.btnZoomLabel) els.btnZoomLabel.addEventListener("click", () => resetView());
    if (els.btnZoomReset) els.btnZoomReset.addEventListener("click", () => resetView());

    // ツールボタン
    document.querySelectorAll(".tool-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tool = btn.getAttribute("data-tool");
        state.placePart = null;
        state.wiringStart = null;
        state.selectBox = null;
        updateToolUI();
      });
    });

    // 素子パレット
    document.querySelectorAll(".part-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tool = "place";
        state.placePart = btn.getAttribute("data-part");
        state.wiringStart = null;
        state.selectBox = null;
        updateToolUI();
      });
    });

    // プリセット
    document.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        loadPreset(btn.getAttribute("data-preset"));
        setStatus("プリセット回路を読み込みました");
      });
    });

    // 右クリックメニューを抑止（右ドラッグでパンするため）
    els.circuitCanvas.addEventListener("contextmenu", (e) => e.preventDefault());

    // ホイールズーム（カーソル位置を中心に拡大縮小）
    els.circuitCanvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const sp = getScreenPos(e, els.circuitCanvas);
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        zoomAt(sp.x, sp.y, factor);
      },
      { passive: false }
    );

    // 回路キャンバス操作
    els.circuitCanvas.addEventListener("pointerdown", (e) => {
      const sp = getScreenPos(e, els.circuitCanvas);
      const pos = screenToWorld(sp.x, sp.y);
      state.mouseScreen = sp;
      state.mousePos = pos;
      state.mouseGrid = { x: snap(pos.x), y: snap(pos.y) };

      // パン操作: 中ボタン / 右ボタン / panツール / Space押下
      if (e.button === 1 || e.button === 2 || state.tool === "pan" || state.spaceHeld) {
        e.preventDefault();
        state.isPanning = true;
        state.panStartScreen = sp;
        state.panStartView = { panX: state.view.panX, panY: state.view.panY };
        updateToolUI();
        return;
      }

      if (state.tool === "place" && state.placePart) {
        const comp = createComponent(state.placePart, state.mouseGrid.x, state.mouseGrid.y, state.placeRot);
        state.components.push(comp);
        clearSelection();
        state.selectedCompIds.add(comp.id);
        renderPropPanel();
        scheduleSave();
        return;
      }

      if (state.tool === "probeV" || state.tool === "probeI") {
        const c = findCompAt(pos.x, pos.y);
        if (c && c.type !== "gnd") {
          addProbe(state.tool === "probeV" ? "v" : "i", c.id);
        }
        return;
      }

      if (state.tool === "wire") {
        const term = findTerminalAt(pos.x, pos.y, 14);
        const pt = term ? { x: term.x, y: term.y } : state.mouseGrid;
        if (!state.wiringStart) {
          state.wiringStart = pt;
        } else {
          addWire(state.wiringStart.x, state.wiringStart.y, pt.x, pt.y);
          state.wiringStart = null;
          scheduleSave();
        }
        return;
      }

      // select モード: 端子からならそのまま配線開始
      const term = findTerminalAt(pos.x, pos.y, 11);
      if (term) {
        state.wiringStart = { x: term.x, y: term.y };
        return;
      }

      const comp = findCompAt(pos.x, pos.y);
      if (comp) {
        if (e.shiftKey) {
          if (state.selectedCompIds.has(comp.id)) state.selectedCompIds.delete(comp.id);
          else state.selectedCompIds.add(comp.id);
        } else if (!state.selectedCompIds.has(comp.id)) {
          clearSelection();
          state.selectedCompIds.add(comp.id);
        }
        state.draggingComp = comp;
        state.dragAnchorWorld = { x: pos.x, y: pos.y };
        state.dragMoved = false;
        state.dragStartCompPositions = new Map();
        for (const id of state.selectedCompIds) {
          const sc = state.components.find((x) => x.id === id);
          if (sc) state.dragStartCompPositions.set(id, { x: sc.x, y: sc.y });
        }
        state.dragStartWirePositions = new Map();
        for (const id of state.selectedWireIds) {
          const sw = state.wires.find((x) => x.id === id);
          if (sw) state.dragStartWirePositions.set(id, { x1: sw.x1, y1: sw.y1, x2: sw.x2, y2: sw.y2 });
        }
        renderPropPanel();
        return;
      }

      const wire = findWireAt(pos.x, pos.y);
      if (wire) {
        if (e.shiftKey) {
          if (state.selectedWireIds.has(wire.id)) state.selectedWireIds.delete(wire.id);
          else state.selectedWireIds.add(wire.id);
        } else {
          clearSelection();
          state.selectedWireIds.add(wire.id);
        }
        renderPropPanel();
        return;
      }

      // 空白を左ドラッグ -> 矩形の複数選択ボックス開始
      if (!e.shiftKey) clearSelection();
      state.selectBox = { x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y };
      renderPropPanel();
    });

    window.addEventListener("pointermove", (e) => {
      const sp = getScreenPos(e, els.circuitCanvas);
      state.mouseScreen = sp;

      if (state.isPanning && state.panStartScreen && state.panStartView) {
        state.view.panX = state.panStartView.panX + (sp.x - state.panStartScreen.x);
        state.view.panY = state.panStartView.panY + (sp.y - state.panStartScreen.y);
        return;
      }

      const pos = screenToWorld(sp.x, sp.y);
      state.mousePos = pos;
      state.mouseGrid = { x: snap(pos.x), y: snap(pos.y) };

      if (state.selectBox) {
        state.selectBox.x2 = pos.x;
        state.selectBox.y2 = pos.y;
        return;
      }

      if (state.draggingComp && state.dragAnchorWorld && state.dragStartCompPositions) {
        const dx = snap(pos.x - state.dragAnchorWorld.x);
        const dy = snap(pos.y - state.dragAnchorWorld.y);
        if (dx !== 0 || dy !== 0) state.dragMoved = true;
        for (const [id, startPos] of state.dragStartCompPositions.entries()) {
          const sc = state.components.find((x) => x.id === id);
          if (sc) {
            sc.x = startPos.x + dx;
            sc.y = startPos.y + dy;
          }
        }
        for (const [id, startW] of state.dragStartWirePositions.entries()) {
          const sw = state.wires.find((x) => x.id === id);
          if (sw) {
            sw.x1 = startW.x1 + dx;
            sw.y1 = startW.y1 + dy;
            sw.x2 = startW.x2 + dx;
            sw.y2 = startW.y2 + dy;
          }
        }
      }
    });

    window.addEventListener("pointerup", () => {
      if (state.isPanning) {
        state.isPanning = false;
        state.panStartScreen = null;
        state.panStartView = null;
        updateToolUI();
        scheduleSave();
      }

      if (state.selectBox) {
        const b = state.selectBox;
        const minX = Math.min(b.x1, b.x2);
        const maxX = Math.max(b.x1, b.x2);
        const minY = Math.min(b.y1, b.y2);
        const maxY = Math.max(b.y1, b.y2);
        if (maxX - minX > 4 || maxY - minY > 4) {
          for (const c of state.components) {
            if (c.x >= minX && c.x <= maxX && c.y >= minY && c.y <= maxY) {
              state.selectedCompIds.add(c.id);
            }
          }
          for (const w of state.wires) {
            const p1In = w.x1 >= minX && w.x1 <= maxX && w.y1 >= minY && w.y1 <= maxY;
            const p2In = w.x2 >= minX && w.x2 <= maxX && w.y2 >= minY && w.y2 <= maxY;
            if (p1In && p2In) {
              state.selectedWireIds.add(w.id);
            }
          }
        }
        state.selectBox = null;
        renderPropPanel();
      }

      if (state.draggingComp) {
        if (!state.dragMoved && state.selectedCompIds.size === 1) {
          if (state.draggingComp.type === "switch") {
            state.draggingComp.closed = !state.draggingComp.closed;
            renderPropPanel();
            scheduleSave();
          } else if (state.draggingComp.type === "logicIn") {
            state.draggingComp.high = !state.draggingComp.high;
            renderPropPanel();
            scheduleSave();
          }
        }
        if (state.dragMoved) scheduleSave();
        state.draggingComp = null;
        state.dragAnchorWorld = null;
        state.dragStartCompPositions = null;
        state.dragStartWirePositions = null;
      }

      if (state.tool === "select" && state.wiringStart) {
        const term = findTerminalAt(state.mousePos.x, state.mousePos.y, 14);
        const end = term ? { x: term.x, y: term.y } : state.mouseGrid;
        if (end.x !== state.wiringStart.x || end.y !== state.wiringStart.y) {
          addWire(state.wiringStart.x, state.wiringStart.y, end.x, end.y);
          scheduleSave();
        }
        state.wiringStart = null;
      }
    });

      // 過去を見ているときにすぐ最新へ戻れるボタン
    if (els.btnScopeLive) {
      els.btnScopeLive.addEventListener("click", () => {
        state.scopePanOffsetSec = 0;
      });
    }

    // オシロスコープ：マウスホイールで左右（時間軸）スクロール
    els.scopeCanvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const windowSec = state.timePerDiv * SCOPE_DIVS_X;
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const shiftSec = (delta / 120) * (windowSec * 0.12);
        const oldestT = state.scopeSamples.length > 0 ? state.scopeSamples[0].t : sim.time;
        const maxOffset = Math.max(0, sim.time - windowSec - oldestT);
        // 上/左ホイールで過去へ、下/右ホイールで最新へ
        state.scopePanOffsetSec = Math.max(0, Math.min(maxOffset, state.scopePanOffsetSec - shiftSec));
      },
      { passive: false }
    );

    // カーソル測定モード ON/OFF
    if (els.btnScopeCursorMode) {
      els.btnScopeCursorMode.addEventListener("click", () => {
        state.scopeCursorMode = !state.scopeCursorMode;
        els.btnScopeCursorMode.classList.toggle("active", state.scopeCursorMode);
        els.btnScopeCursorMode.classList.toggle("btn-primary", state.scopeCursorMode);
        els.btnScopeCursorMode.classList.toggle("btn-secondary", !state.scopeCursorMode);
        renderScopeReadout();
      });
    }

    // オシロスコープ：A / B カーソルのドラッグ移動
    const scopePosToFrac = (screenX) => {
      const padL = 44, padR = 12;
      const pw = Math.max(10, sWidth - padL - padR);
      return Math.max(0, Math.min(1, (screenX - padL) / pw));
    };

    els.scopeCanvas.addEventListener("pointerdown", (e) => {
      if (!state.scopeCursorMode) return;
      const pos = getScreenPos(e, els.scopeCanvas);
      const frac = scopePosToFrac(pos.x);
      const dA = Math.abs(frac - state.scopeCursorA);
      const dB = Math.abs(frac - state.scopeCursorB);
      state.draggingScopeCursor = dA <= dB ? "A" : "B";
      if (state.draggingScopeCursor === "A") state.scopeCursorA = frac;
      else state.scopeCursorB = frac;
      renderScopeReadout();
    });

    window.addEventListener("pointermove", (e) => {
      if (!state.draggingScopeCursor) return;
      const pos = getScreenPos(e, els.scopeCanvas);
      const frac = scopePosToFrac(pos.x);
      if (state.draggingScopeCursor === "A") state.scopeCursorA = frac;
      else state.scopeCursorB = frac;
      renderScopeReadout();
    });

    window.addEventListener("pointerup", () => {
      state.draggingScopeCursor = null;
    });

    // オシロスコープカーソル
    els.scopeCanvas.addEventListener("pointermove", (e) => {
      const pos = getScreenPos(e, els.scopeCanvas);
      state.scopeCursorX = pos.x;
    });
    els.scopeCanvas.addEventListener("pointerleave", () => {
      state.scopeCursorX = null;
    });

    // キーボードショートカット
    window.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

      if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) {
        e.preventDefault();
        if (e.shiftKey) redoCircuit();
        else undoCircuit();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "y" || e.key === "Y")) {
        e.preventDefault();
        redoCircuit();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "a" || e.key === "A")) {
        e.preventDefault();
        state.components.forEach((c) => state.selectedCompIds.add(c.id));
        state.wires.forEach((w) => state.selectedWireIds.add(w.id));
        renderPropPanel();
        return;
      }
      if (e.key === " ") {
        if (!state.spaceHeld) {
          state.spaceHeld = true;
          updateToolUI();
        }
        e.preventDefault();
        return;
      }
      if (e.key === "r" || e.key === "R") {
        rotateCurrent();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        deleteSelected();
      } else if (e.key === "Escape") {
        state.tool = "select";
        state.placePart = null;
        state.wiringStart = null;
        state.selectBox = null;
        updateToolUI();
      } else if (e.key === "w" || e.key === "W") {
        state.tool = "wire";
        state.placePart = null;
        updateToolUI();
      } else if (e.key === "h" || e.key === "H") {
        state.tool = "pan";
        state.placePart = null;
        updateToolUI();
      } else if (e.key === "v" || e.key === "V") {
        state.tool = "select";
        state.placePart = null;
        updateToolUI();
      } else if (e.key === "p" || e.key === "P") {
        els.btnRunToggle.click();
      }
    });

    window.addEventListener("keyup", (e) => {
      if (e.key === " ") {
        state.spaceHeld = false;
        updateToolUI();
      }
    });

    window.addEventListener("resize", resizeCanvases);
    window.addEventListener("pagehide", saveCircuitState);
    window.addEventListener("beforeunload", saveCircuitState);
  }

  function rotateCurrent() {
    if (state.tool === "place") {
      state.placeRot = (state.placeRot + 90) % 360;
      return;
    }
    let changed = false;
    for (const id of state.selectedCompIds) {
      const c = state.components.find((x) => x.id === id);
      if (c && c.type !== "gnd") {
        c.rot = (c.rot + 90) % 360;
        changed = true;
      }
    }
    if (changed) scheduleSave();
  }

  function deleteSelected() {
    if (state.selectedCompIds.size === 0 && state.selectedWireIds.size === 0) return;
    if (state.selectedCompIds.size > 0) {
      state.components = state.components.filter((c) => !state.selectedCompIds.has(c.id));
      state.probes = state.probes.filter((p) => !state.selectedCompIds.has(p.targetId));
      renderProbeList();
    }
    if (state.selectedWireIds.size > 0) {
      state.wires = state.wires.filter((w) => !state.selectedWireIds.has(w.id));
    }
    clearSelection();
    renderPropPanel();
    scheduleSave();
  }

  // =========================================================================
  // メインループ
  // =========================================================================
  let frameCount = 0;

  function tick() {
    if (state.running && state.components.length > 0) {
      const windowSec = state.timePerDiv * SCOPE_DIVS_X;
      const frameDt = Math.min(0.002, Math.max(1e-5, (windowSec / 65) * state.simSpeed));
      const subDt = frameDt / state.substeps;

      for (let i = 0; i < state.substeps; i++) {
        const res = sim.step(state.components, state.wires, subDt, GRID);
        if (res.singular) {
          setStatus("回路行列が解けません（電源の短絡や浮遊ループを確認してください）", "err");
          break;
        }
      }

      const res = sim.lastResults;
      if (!res.singular) {
        if (!res.hasGround) {
          setStatus("GND未配置のため仮の基準電位で計算中（GNDを接続推奨）", "warn");
        } else {
          setStatus("シミュレーション実行中");
        }
      }

      const vals = state.probes.map((p) => {
        const cv = res.compValues.get(p.targetId);
        if (!cv) return NaN;
        return p.kind === "v" ? cv.v : cv.i * 1000;
      });
      state.scopeSamples.push({ t: sim.time, values: vals });

      const minKeepT = sim.time - windowSec * 8.0;
      while (state.scopeSamples.length > 2 && (state.scopeSamples[0].t < minKeepT || state.scopeSamples.length > 5000)) {
        state.scopeSamples.shift();
      }

      state.animPhase += 0.025 * state.simSpeed;
    }

    if (els.simTimeReadout) {
      els.simTimeReadout.textContent = `t = ${(sim.time * 1000).toFixed(2)} ms`;
    }

    renderCircuit();
    renderScope();

    if (frameCount % 6 === 0) {
      renderScopeReadout();
      updateLiveMetrics();
    }
    frameCount++;
    requestAnimationFrame(tick);
  }

  function setMobileTab(tab) {
    if (!els.circuitWorkspace) return;
    els.circuitWorkspace.classList.remove(
      "mobile-tab-circuit",
      "mobile-tab-scope",
      "mobile-tab-parts",
      "mobile-tab-props"
    );
    els.circuitWorkspace.classList.add(`mobile-tab-${tab}`);
    document.querySelectorAll(".m-tab-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-mtab") === tab);
    });
    // レイアウト反映後にキャンバスサイズを再計算
    requestAnimationFrame(resizeCanvases);
  }

  function setupMobileTabs() {
    document.querySelectorAll(".m-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setMobileTab(btn.getAttribute("data-mtab"));
      });
    });
  }

  // 10カテゴリ素子パレット動的生成＋検索フィルタ
  function buildPartCatalog(filterText) {
    if (!els.partCatalogContainer || !Catalog) return;
    const q = String(filterText || "").trim().toLowerCase();
    els.partCatalogContainer.innerHTML = "";

    for (const cat of Catalog.CATEGORIES) {
      const items = q
        ? cat.items.filter((it) => it.name.toLowerCase().includes(q) || it.type.toLowerCase().includes(q) || it.sym.toLowerCase().includes(q))
        : cat.items;
      if (items.length === 0) continue;

      const details = document.createElement("details");
      details.className = "part-cat";
      if (q || cat.open) details.open = true;

      const summary = document.createElement("summary");
      summary.textContent = `${cat.title} (${items.length})`;
      details.appendChild(summary);

      const grid = document.createElement("div");
      grid.className = "part-grid";
      for (const it of items) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "part-btn" + (state.tool === "place" && state.placePart === it.type ? " active" : "");
        btn.setAttribute("data-part", it.type);
        btn.innerHTML = `<span class="part-sym">${it.sym}</span><span class="part-name">${it.name}</span>`;
        btn.addEventListener("click", () => {
          state.tool = "place";
          state.placePart = it.type;
          state.wiringStart = null;
          state.selectBox = null;
          updateToolUI();
          if (window.innerWidth <= 860) setMobileTab("circuit");
        });
        grid.appendChild(btn);
      }
      details.appendChild(grid);
      els.partCatalogContainer.appendChild(details);
    }
  }

  // 初期化
  function init() {
    initTheme();
    buildPartCatalog("");
    if (els.inpPartSearch) {
      els.inpPartSearch.addEventListener("input", (e) => buildPartCatalog(e.target.value));
    }
    applyLayout();
    setupSplitters();
    setupMobileTabs();
    setupEvents();
    updateToolUI();
    updateZoomLabel();

    const restored = restoreCircuitState();
    if (!restored) {
      loadPreset("rc-lowpass");
    }
    readyToSave = true;
    commitHistory();
    saveCircuitState();
    requestAnimationFrame(tick);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
