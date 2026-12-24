/* ==========================================================================
   WaveLab Circuit — circuit-solver.js
   修正節点解析法 (MNA) + 後退オイラー法による汎用電気回路過渡解析エンジン
   全10カテゴリ対応（電源/信号源, 受動, 制御源, ダイオード/オプト, BJT/FET,
   スイッチ/保護, アナログIC, デジタル論理/FF, 伝送線路/RF, 基準/計測）
   ========================================================================== */
(function (global) {
  "use strict";

  const G_MIN = 1e-9;
  const LOGIC_HIGH = 5.0;
  const LOGIC_THRESH = 2.5;
  const LOGIC_R_OUT = 20.0;

  function ptKey(x, y) {
    return `${Math.round(x)},${Math.round(y)}`;
  }

  function rotateLocal(lx, ly, rot) {
    const rad = ((rot || 0) * Math.PI) / 180;
    const cos = Math.round(Math.cos(rad));
    const sin = Math.round(Math.sin(rad));
    return { x: lx * cos - ly * sin, y: lx * sin + ly * cos };
  }

  function isGroundType(type) {
    return type === "gnd" || type === "chassis_gnd" || type === "dgnd";
  }

  function isVoltageSourceType(type) {
    return (
      type === "dc" ||
      type === "ac" ||
      type === "sin_adv" ||
      type === "pulse" ||
      type === "pwl" ||
      type === "am_mod" ||
      type === "fm_mod" ||
      type === "chirp" ||
      type === "noise" ||
      type === "battery" ||
      type === "b_source"
    );
  }

  function isBJTType(type) {
    return type === "npn" || type === "pnp" || type === "darlington" || type === "igbt";
  }

  function isFETType(type) {
    return type === "nmos" || type === "pmos" || type === "jfet_n" || type === "jfet_p" || type === "gan_fet";
  }

  function isDiodeType(type) {
    return (
      type === "diode" ||
      type === "diode_shockley" ||
      type === "diode_schottky" ||
      type === "diode_zener" ||
      type === "diode_varactor" ||
      type === "led" ||
      type === "photodiode" ||
      type === "scr" ||
      type === "triac" ||
      type === "diac"
    );
  }

  function isSingleInputGate(type) {
    return (
      type === "gate_buf" ||
      type === "gate_not" ||
      type === "gate_schmitt" ||
      type === "tristate" ||
      type === "open_drain"
    );
  }

  function isTwoInputGate(type) {
    return (
      type === "gate_and" ||
      type === "gate_or" ||
      type === "gate_nand" ||
      type === "gate_nor" ||
      type === "gate_xor" ||
      type === "gate_xnor"
    );
  }

  function isLogicGate(type) {
    return isSingleInputGate(type) || isTwoInputGate(type);
  }

  function isFlipFlop(type) {
    return type === "ff_sr" || type === "ff_d" || type === "ff_jk" || type === "ff_t";
  }

  function isOpampLike(type) {
    return type === "opamp" || type === "comparator" || type === "inst_amp" || type === "ota";
  }

  function getTerminalCoords(comp, gridSize) {
    const gs = gridSize || 20;
    const half = 2 * gs; // 40px
    const type = comp.type;

    if (isGroundType(type) || type === "probe_v" || type === "param_sweep") {
      return [{ x: comp.x, y: comp.y }];
    }
    if (type === "clock" || type === "logicIn" || type === "timer555" || type === "vco" || type === "pll") {
      const p = rotateLocal(half, 0, comp.rot);
      return [{ x: comp.x + p.x, y: comp.y + p.y }];
    }
    if (isBJTType(type) || isFETType(type)) {
      const b = rotateLocal(-half, 0, comp.rot);
      const c = rotateLocal(gs, -half, comp.rot);
      const e = rotateLocal(gs, half, comp.rot);
      return [
        { x: comp.x + b.x, y: comp.y + b.y },
        { x: comp.x + c.x, y: comp.y + c.y },
        { x: comp.x + e.x, y: comp.y + e.y }
      ];
    }
    if (isTwoInputGate(type) || isOpampLike(type) || isFlipFlop(type)) {
      const a = rotateLocal(-half, -gs, comp.rot);
      const b = rotateLocal(-half, gs, comp.rot);
      const y = rotateLocal(half, 0, comp.rot);
      return [
        { x: comp.x + a.x, y: comp.y + a.y },
        { x: comp.x + b.x, y: comp.y + b.y },
        { x: comp.x + y.x, y: comp.y + y.y }
      ];
    }
    const p0 = rotateLocal(-half, 0, comp.rot);
    const p1 = rotateLocal(half, 0, comp.rot);
    return [
      { x: comp.x + p0.x, y: comp.y + p0.y },
      { x: comp.x + p1.x, y: comp.y + p1.y }
    ];
  }

  class UnionFind {
    constructor() {
      this.parent = new Map();
    }
    ensure(k) {
      if (!this.parent.has(k)) this.parent.set(k, k);
    }
    find(k) {
      this.ensure(k);
      let root = k;
      while (this.parent.get(root) !== root) root = this.parent.get(root);
      let cur = k;
      while (cur !== root) {
        const next = this.parent.get(cur);
        this.parent.set(cur, root);
        cur = next;
      }
      return root;
    }
    union(a, b) {
      const ra = this.find(a);
      const rb = this.find(b);
      if (ra !== rb) this.parent.set(ra, rb);
    }
  }

  function buildNetlist(components, wires, gridSize) {
    const gs = gridSize || 20;
    const uf = new UnionFind();
    const gndKeys = [];

    for (const w of wires) uf.union(ptKey(w.x1, w.y1), ptKey(w.x2, w.y2));

    const compTermKeys = new Map();
    for (const c of components) {
      const terms = getTerminalCoords(c, gs);
      const keys = terms.map((t) => {
        const k = ptKey(t.x, t.y);
        uf.ensure(k);
        return k;
      });
      compTermKeys.set(c.id, keys);
      if (isGroundType(c.type)) gndKeys.push(keys[0]);
    }

    const allPoints = Array.from(uf.parent.keys()).map((k) => {
      const [sx, sy] = k.split(",");
      return { key: k, x: Number(sx), y: Number(sy) };
    });

    for (const w of wires) {
      const wk = ptKey(w.x1, w.y1);
      const isHoriz = Math.abs(w.y1 - w.y2) < 1;
      const isVert = Math.abs(w.x1 - w.x2) < 1;
      if (!isHoriz && !isVert) continue;
      const minX = Math.min(w.x1, w.x2) - 1;
      const maxX = Math.max(w.x1, w.x2) + 1;
      const minY = Math.min(w.y1, w.y2) - 1;
      const maxY = Math.max(w.y1, w.y2) + 1;
      for (const pt of allPoints) {
        if (isHoriz && Math.abs(pt.y - w.y1) < 1 && pt.x >= minX && pt.x <= maxX) {
          uf.union(wk, pt.key);
        } else if (isVert && Math.abs(pt.x - w.x1) < 1 && pt.y >= minY && pt.y <= maxY) {
          uf.union(wk, pt.key);
        }
      }
    }

    let hasGround = gndKeys.length > 0;
    const gndRoots = new Set(gndKeys.map((k) => uf.find(k)));
    if (!hasGround) {
      const firstSrc = components.find((c) => isVoltageSourceType(c.type));
      if (firstSrc) {
        const keys = compTermKeys.get(firstSrc.id);
        if (keys && keys[1]) gndRoots.add(uf.find(keys[1]));
      }
    }

    const rootToNode = new Map();
    let nextNodeId = 1;
    const getNodeId = (key) => {
      const r = uf.find(key);
      if (gndRoots.has(r)) return 0;
      if (!rootToNode.has(r)) rootToNode.set(r, nextNodeId++);
      return rootToNode.get(r);
    };

    const pointToNode = new Map();
    for (const pt of allPoints) pointToNode.set(pt.key, getNodeId(pt.key));

    const compNodes = new Map();
    for (const c of components) compNodes.set(c.id, compTermKeys.get(c.id).map(getNodeId));

    return { nodeCount: nextNodeId - 1, hasGround, compNodes, pointToNode, compTermKeys, gndRoots };
  }

  function solveLinearSystem(A, b) {
    const n = b.length;
    if (n === 0) return [];
    const M = new Array(n);
    for (let i = 0; i < n; i++) {
      const row = new Float64Array(n + 1);
      for (let j = 0; j < n; j++) row[j] = A[i][j];
      row[n] = b[i];
      M[i] = row;
    }

    for (let col = 0; col < n; col++) {
      let pivotRow = col;
      let maxAbs = Math.abs(M[col][col]);
      for (let r = col + 1; r < n; r++) {
        const v = Math.abs(M[r][col]);
        if (v > maxAbs) {
          maxAbs = v;
          pivotRow = r;
        }
      }
      if (maxAbs < 1e-18) return null;
      if (pivotRow !== col) {
        const tmp = M[col];
        M[col] = M[pivotRow];
        M[pivotRow] = tmp;
      }
      const pivot = M[col][col];
      for (let r = col + 1; r < n; r++) {
        const factor = M[r][col] / pivot;
        if (factor === 0) continue;
        M[r][col] = 0;
        for (let c = col + 1; c <= n; c++) M[r][c] -= factor * M[col][c];
      }
    }

    const x = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let sum = M[i][n];
      for (let j = i + 1; j < n; j++) sum -= M[i][j] * x[j];
      x[i] = sum / M[i][i];
      if (!Number.isFinite(x[i])) return null;
    }
    return x;
  }

  function evalPWL(pointsStr, t) {
    const pairs = String(pointsStr || "0,0")
      .trim()
      .split(/\s+/)
      .map((s) => s.split(",").map(Number))
      .filter((p) => p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
      .sort((a, b) => a[0] - b[0]);
    if (pairs.length === 0) return 0;
    if (t <= pairs[0][0]) return pairs[0][1];
    if (t >= pairs[pairs.length - 1][0]) return pairs[pairs.length - 1][1];
    for (let i = 0; i < pairs.length - 1; i++) {
      const [t0, v0] = pairs[i];
      const [t1, v1] = pairs[i + 1];
      if (t >= t0 && t <= t1) {
        const r = t1 - t0 > 1e-12 ? (t - t0) / (t1 - t0) : 0;
        return v0 + (v1 - v0) * r;
      }
    }
    return 0;
  }

  function evalSourceVoltage(comp, t) {
    const type = comp.type;
    if (type === "dc" || type === "battery") return Number(comp.value) || 0;
    if (type === "ac") {
      const amp = Number(comp.amp) || 0;
      const freq = Math.max(0, Number(comp.freq) || 0);
      const phase = ((Number(comp.phase) || 0) * Math.PI) / 180;
      const offset = Number(comp.offset) || 0;
      const arg = 2 * Math.PI * freq * t + phase;
      const wf = comp.waveform || "sine";
      if (wf === "square") return offset + (Math.sin(arg) >= 0 ? amp : -amp);
      if (wf === "triangle") {
        const norm = (((arg / (2 * Math.PI)) % 1) + 1) % 1;
        return offset + amp * (norm < 0.5 ? 4 * norm - 1 : 3 - 4 * norm);
      }
      return offset + amp * Math.sin(arg);
    }
    if (type === "sin_adv") {
      const delay = Math.max(0, Number(comp.delay) || 0);
      const offset = Number(comp.offset) || 0;
      if (t < delay) return offset;
      const dt = t - delay;
      const amp = Number(comp.amp) || 0;
      const freq = Math.max(0, Number(comp.freq) || 0);
      const damp = Math.max(0, Number(comp.damp) || 0);
      return offset + amp * Math.exp(-damp * dt) * Math.sin(2 * Math.PI * freq * dt);
    }
    if (type === "pulse") {
      const vLow = Number(comp.vLow) || 0;
      const vHigh = Number(comp.vHigh) || 5;
      const freq = Math.max(0.1, Number(comp.freq) || 100);
      const duty = Math.max(1, Math.min(99, Number(comp.duty) || 50)) / 100;
      const tr = Math.max(1e-6, (Number(comp.tr) || 0.1) * 1e-3);
      const tf = Math.max(1e-6, (Number(comp.tf) || 0.1) * 1e-3);
      const period = 1 / freq;
      const pt = t % period;
      const highDur = period * duty;
      if (pt < tr) return vLow + ((vHigh - vLow) * pt) / tr;
      if (pt < highDur) return vHigh;
      if (pt < highDur + tf) return vHigh - ((vHigh - vLow) * (pt - highDur)) / tf;
      return vLow;
    }
    if (type === "pwl") return evalPWL(comp.points, t);
    if (type === "am_mod") {
      const amp = Number(comp.amp) || 5;
      const fc = Number(comp.fc) || 500;
      const fm = Number(comp.fm) || 50;
      const m = Number(comp.modIndex) || 0.8;
      return amp * (1 + m * Math.sin(2 * Math.PI * fm * t)) * Math.sin(2 * Math.PI * fc * t);
    }
    if (type === "fm_mod") {
      const amp = Number(comp.amp) || 5;
      const fc = Number(comp.fc) || 400;
      const fm = Number(comp.fm) || 40;
      const dev = Number(comp.dev) || 200;
      return amp * Math.sin(2 * Math.PI * fc * t + (dev / Math.max(1, fm)) * Math.sin(2 * Math.PI * fm * t));
    }
    if (type === "chirp") {
      const amp = Number(comp.amp) || 5;
      const f0 = Number(comp.fStart) || 50;
      const f1 = Number(comp.fEnd) || 500;
      const sweep = Math.max(1e-3, (Number(comp.sweepMs) || 20) * 1e-3);
      const lt = t % sweep;
      return amp * Math.sin(2 * Math.PI * (f0 * lt + 0.5 * ((f1 - f0) / sweep) * lt * lt));
    }
    if (type === "noise") return (Number(comp.amp) || 1) * (Math.random() * 2 - 1);
    if (type === "clock" || type === "timer555") {
      const freq = Math.max(0.1, Number(comp.freq) || 100);
      const amp = Number(comp.amp) || LOGIC_HIGH;
      return (t * freq) % 1 < 0.5 ? amp : 0;
    }
    if (type === "vco" || type === "pll") {
      return (Number(comp.amp) || LOGIC_HIGH) * Math.sin(2 * Math.PI * Math.max(1, Number(comp.f0) || 200) * t);
    }
    if (type === "logicIn") return comp.high ? (Number(comp.amp) || LOGIC_HIGH) : 0;
    if (type === "b_source") {
      try {
        const expr = String(comp.expr || "0").replace(/\bpi\b/gi, "Math.PI").replace(/\bsin\b/g, "Math.sin").replace(/\bcos\b/g, "Math.cos").replace(/\bexp\b/g, "Math.exp");
        const fn = new Function("t", `return Number(${expr});`);
        const v = fn(t);
        return Number.isFinite(v) ? v : 0;
      } catch (_) {
        return Number(comp.value) || 0;
      }
    }
    return 0;
  }

  function evalGateOutput(type, va, vb) {
    const a = va >= LOGIC_THRESH;
    const b = vb >= LOGIC_THRESH;
    let out = false;
    if (type === "gate_buf" || type === "gate_schmitt" || type === "tristate" || type === "open_drain") out = a;
    else if (type === "gate_not") out = !a;
    else if (type === "gate_and") out = a && b;
    else if (type === "gate_or") out = a || b;
    else if (type === "gate_nand") out = !(a && b);
    else if (type === "gate_nor") out = !(a || b);
    else if (type === "gate_xor") out = a !== b;
    else if (type === "gate_xnor") out = a === b;
    return out ? LOGIC_HIGH : 0;
  }

  class CircuitSimulator {
    constructor() {
      this.time = 0;
      this.capVoltages = new Map();
      this.indCurrents = new Map();
      this.diodeStates = new Map();
      this.bjtStates = new Map();
      this.gateOutputs = new Map();
      this.ffStates = new Map();
      this.opampOutputs = new Map();
      this.lastResults = {
        time: 0,
        hasGround: false,
        singular: false,
        nodeCount: 0,
        nodeVoltages: [0],
        pointToNode: new Map(),
        compNodes: new Map(),
        compValues: new Map()
      };
    }

    reset() {
      this.time = 0;
      this.capVoltages.clear();
      this.indCurrents.clear();
      this.diodeStates.clear();
      this.bjtStates.clear();
      this.gateOutputs.clear();
      this.ffStates.clear();
      this.opampOutputs.clear();
      this.lastResults.time = 0;
      this.lastResults.nodeVoltages = [0];
      this.lastResults.compValues = new Map();
    }

    step(components, wires, dt, gridSize) {
      const safeDt = Math.max(1e-9, dt);
      const net = buildNetlist(components, wires, gridSize);
      const N = net.nodeCount;
      const vSources = components.filter((c) => isVoltageSourceType(c.type));
      const M = vSources.length;
      const size = N + M;
      const tNext = this.time + safeDt;

      const hasNonlinear = components.some(
        (c) =>
          isDiodeType(c.type) ||
          isBJTType(c.type) ||
          isFETType(c.type) ||
          isLogicGate(c.type) ||
          isFlipFlop(c.type) ||
          isOpampLike(c.type)
      );
      const maxIter = hasNonlinear ? 10 : 1;
      let solution = null;

      for (let iter = 0; iter < maxIter; iter++) {
        const A = new Array(size);
        for (let i = 0; i < size; i++) A[i] = new Float64Array(size);
        const b = new Float64Array(size);

        for (let i = 0; i < N; i++) A[i][i] += G_MIN;

        const addConductance = (n1, n2, g) => {
          if (n1 > 0) A[n1 - 1][n1 - 1] += g;
          if (n2 > 0) A[n2 - 1][n2 - 1] += g;
          if (n1 > 0 && n2 > 0) {
            A[n1 - 1][n2 - 1] -= g;
            A[n2 - 1][n1 - 1] -= g;
          }
        };

        const addCurrentSource = (n1, n2, iVal) => {
          if (n1 > 0) b[n1 - 1] -= iVal;
          if (n2 > 0) b[n2 - 1] += iVal;
        };

        for (const c of components) {
          const nodes = net.compNodes.get(c.id);
          if (!nodes) continue;
          const type = c.type;

          if (type === "clock" || type === "logicIn" || type === "timer555" || type === "vco" || type === "pll") {
            const nOut = nodes[0];
            const vOut = evalSourceVoltage(c, tNext);
            const gOut = 1 / LOGIC_R_OUT;
            addConductance(nOut, 0, gOut);
            addCurrentSource(0, nOut, gOut * vOut);
            continue;
          }

          if (isLogicGate(type)) {
            const nOut = isSingleInputGate(type) ? nodes[1] : nodes[2];
            if (type === "tristate" && c.enabled === false) {
              addConductance(nOut, 0, 1e-8);
            } else {
              const vOut = this.gateOutputs.get(c.id) || 0;
              if (type === "open_drain" && vOut > 0) {
                addConductance(nOut, 0, 1e-8);
              } else {
                const gOut = 1 / LOGIC_R_OUT;
                addConductance(nOut, 0, gOut);
                addCurrentSource(0, nOut, gOut * vOut);
              }
            }
            continue;
          }

          if (isFlipFlop(type)) {
            const nOut = nodes[2];
            const st = this.ffStates.get(c.id) || { q: 0, prevClk: false };
            const vOut = st.q ? LOGIC_HIGH : 0;
            const gOut = 1 / LOGIC_R_OUT;
            addConductance(nOut, 0, gOut);
            addCurrentSource(0, nOut, gOut * vOut);
            continue;
          }

          if (isOpampLike(type)) {
            const nOut = nodes[2];
            const vOut = this.opampOutputs.get(c.id) || 0;
            const gOut = 1 / 10.0;
            addConductance(nOut, 0, gOut);
            addCurrentSource(0, nOut, gOut * vOut);
            continue;
          }

          if (isBJTType(type)) {
            const nB = nodes[0], nC = nodes[1], nE = nodes[2];
            const st = this.bjtStates.get(c.id) || { mode: "off", ib: 0 };
            const beta = Math.max(10, Number(c.beta) || (type === "darlington" ? 1000 : 100));
            const vf = type === "darlington" ? 1.4 : 0.7;
            const gBE = 1 / 20;

            if (type === "pnp") {
              if (st.mode === "off") {
                addConductance(nE, nB, 1e-8);
                addConductance(nE, nC, 1e-8);
              } else {
                addConductance(nE, nB, gBE);
                addCurrentSource(nB, nE, gBE * vf);
                if (st.mode === "sat") {
                  const gSat = 1 / 10;
                  addConductance(nE, nC, gSat);
                  addCurrentSource(nC, nE, gSat * 0.2);
                } else {
                  addCurrentSource(nE, nC, Math.max(0, Math.min(2.0, beta * Math.max(0, st.ib))));
                  addConductance(nE, nC, 1e-6);
                }
              }
            } else {
              if (st.mode === "off") {
                addConductance(nB, nE, 1e-8);
                addConductance(nC, nE, 1e-8);
              } else {
                addConductance(nB, nE, gBE);
                addCurrentSource(nE, nB, gBE * vf);
                if (st.mode === "sat") {
                  const gSat = 1 / 10;
                  addConductance(nC, nE, gSat);
                  addCurrentSource(nE, nC, gSat * 0.2);
                } else {
                  addCurrentSource(nC, nE, Math.max(0, Math.min(2.0, beta * Math.max(0, st.ib))));
                  addConductance(nC, nE, 1e-6);
                }
              }
            }
            continue;
          }

          if (isFETType(type)) {
            const nG = nodes[0], nD = nodes[1], nS = nodes[2];
            addConductance(nG, nS, 1e-9);
            const st = this.bjtStates.get(c.id) || { mode: "off", ib: 0 };
            addConductance(nD, nS, st.mode === "off" ? 1e-8 : 1 / (type === "gan_fet" ? 0.2 : 1.0));
            continue;
          }

          if (nodes.length < 2) continue;
          const n1 = nodes[0], n2 = nodes[1];

          if (type === "dc_current") {
            addCurrentSource(n1, n2, Number(c.value) || 0.01);
          } else if (type === "resistor" || type === "polyswitch") {
            addConductance(n1, n2, 1 / Math.max(1e-3, Number(c.value) || 1000));
          } else if (type === "pot") {
            const ratio = Math.max(0.01, Math.min(0.99, Number(c.ratio) || 0.5));
            addConductance(n1, n2, 1 / Math.max(1, (Number(c.value) || 10000) * ratio));
          } else if (type === "memristor") {
            const rMin = Number(c.rMin) || 100;
            const rMax = Number(c.rMax) || 10000;
            const w = Math.max(0, Math.min(1, Number(c.state) || 0.5));
            addConductance(n1, n2, 1 / (rMin + (rMax - rMin) * w));
          } else if (type === "switch" || type === "push_btn" || type === "sw_spdt" || type === "mux_analog" || type === "breaker") {
            addConductance(n1, n2, 1 / (c.closed ? 0.01 : 1e9));
          } else if (type === "fuse") {
            addConductance(n1, n2, 1 / (c.blown ? 1e9 : 0.05));
          } else if (type === "capacitor" || type === "cap_elec") {
            const C = Math.max(1e-12, (Number(c.value) || 10) * 1e-6);
            const vPrev = this.capVoltages.get(c.id) || 0;
            const gEq = C / safeDt;
            addConductance(n1, n2, gEq);
            addCurrentSource(n2, n1, gEq * vPrev);
          } else if (type === "inductor" || type === "ind_sat") {
            const L = Math.max(1e-9, (Number(c.value) || 100) * 1e-3);
            const iPrev = this.indCurrents.get(c.id) || 0;
            addConductance(n1, n2, safeDt / L);
            addCurrentSource(n1, n2, iPrev);
          } else if (isDiodeType(type)) {
            const isOn = !!this.diodeStates.get(c.id);
            const vf = Number(c.vf) || (type === "led" ? 2.0 : type === "diode_schottky" ? 0.3 : 0.7);
            if (isOn) {
              const gOn = 1 / 1.0;
              addConductance(n1, n2, gOn);
              addCurrentSource(n2, n1, gOn * vf);
            } else {
              addConductance(n1, n2, 1e-8);
            }
          } else if (type === "tline" || type === "tline_lossy" || type === "coax" || type === "microstrip" || type === "sparam") {
            addConductance(n1, n2, 1 / Math.max(0.5, Number(c.rLoss) || 5));
          } else if (type === "transformer" || type === "ldo" || type === "relay" || type === "sw_vc" || type === "optocoupler") {
            addConductance(n1, n2, 1 / 100);
          } else {
            addConductance(n1, n2, 1 / 1000);
          }
        }

        vSources.forEach((src, idx) => {
          const row = N + idx;
          const nodes = net.compNodes.get(src.id);
          const nPos = nodes[0], nNeg = nodes[1];
          const v = evalSourceVoltage(src, tNext);
          if (nPos > 0) {
            A[nPos - 1][row] += 1;
            A[row][nPos - 1] += 1;
          }
          if (nNeg > 0) {
            A[nNeg - 1][row] -= 1;
            A[row][nNeg - 1] -= 1;
          }
          b[row] = v;
        });

        solution = solveLinearSystem(A, b);
        if (!solution || !hasNonlinear) break;

        let changed = false;
        const getV = (n) => (n > 0 ? solution[n - 1] : 0);

        for (const c of components) {
          const nodes = net.compNodes.get(c.id);
          const type = c.type;
          if (isDiodeType(type)) {
            const vd = getV(nodes[0]) - getV(nodes[1]);
            const vf = Number(c.vf) || (type === "led" ? 2.0 : type === "diode_schottky" ? 0.3 : 0.7);
            const wasOn = !!this.diodeStates.get(c.id);
            const nowOn = wasOn ? vd > vf + 1e-6 : vd >= vf;
            if (nowOn !== wasOn) {
              this.diodeStates.set(c.id, nowOn);
              changed = true;
            }
          } else if (isBJTType(type)) {
            const vB = getV(nodes[0]), vC = getV(nodes[1]), vE = getV(nodes[2]);
            const st = this.bjtStates.get(c.id) || { mode: "off", ib: 0 };
            const vbe = type === "pnp" ? vE - vB : vB - vE;
            const vce = type === "pnp" ? vE - vC : vC - vE;
            const vf = type === "darlington" ? 1.4 : 0.7;
            const beta = Math.max(10, Number(c.beta) || (type === "darlington" ? 1000 : 100));
            let nextMode = "off";
            let nextIb = 0;

            if (st.mode === "off") {
              if (vbe >= vf) {
                nextMode = vce <= 0.25 ? "sat" : "active";
                nextIb = Math.max(0, (vbe - vf) / 20);
                changed = true;
              }
            } else if (vbe <= vf + 1e-6) {
              nextMode = "off";
              nextIb = 0;
              changed = true;
            } else {
              nextIb = (vbe - vf) / 20;
              if (st.mode === "active") {
                nextMode = vce <= 0.2 ? "sat" : "active";
              } else {
                const icSat = Math.max(0, (vce - 0.2) / 10);
                nextMode = icSat > beta * nextIb * 1.02 ? "active" : "sat";
              }
              if (nextMode !== st.mode || Math.abs(nextIb - st.ib) > 1e-5) changed = true;
            }
            this.bjtStates.set(c.id, { mode: nextMode, ib: nextIb });
          } else if (isFETType(type)) {
            const vG = getV(nodes[0]), vS = getV(nodes[2]);
            const vgs = type === "pmos" || type === "jfet_p" ? vS - vG : vG - vS;
            const vth = Math.abs(Number(c.vth) || 1.8);
            const st = this.bjtStates.get(c.id) || { mode: "off", ib: 0 };
            const on = type === "jfet_n" || type === "jfet_p" ? vgs > -vth : vgs >= vth;
            const nextMode = on ? "sat" : "off";
            if (nextMode !== st.mode) {
              this.bjtStates.set(c.id, { mode: nextMode, ib: 0 });
              changed = true;
            }
          } else if (isLogicGate(type)) {
            const va = getV(nodes[0]);
            const vb = isSingleInputGate(type) ? 0 : getV(nodes[1]);
            const nextOut = evalGateOutput(type, va, vb);
            const prevOut = this.gateOutputs.get(c.id) || 0;
            if (nextOut !== prevOut) {
              this.gateOutputs.set(c.id, nextOut);
              changed = true;
            }
          } else if (isOpampLike(type)) {
            const vp = getV(nodes[0]), vn = getV(nodes[1]);
            const rail = Number(c.vRail) || 15;
            const gain = Number(c.gain) || 10000;
            const nextOut = type === "comparator"
              ? (vp >= vn ? (Number(c.vHigh) || 5) : (Number(c.vLow) || 0))
              : Math.max(-rail, Math.min(rail, (vp - vn) * Math.min(gain, 1000)));
            const prevOut = this.opampOutputs.get(c.id) || 0;
            if (Math.abs(nextOut - prevOut) > 0.01) {
              this.opampOutputs.set(c.id, nextOut);
              changed = true;
            }
          }
        }
        if (!changed) break;
      }

      if (!solution) {
        this.lastResults = {
          time: this.time,
          hasGround: net.hasGround,
          singular: true,
          nodeCount: N,
          nodeVoltages: new Array(N + 1).fill(0),
          pointToNode: net.pointToNode,
          compNodes: net.compNodes,
          compValues: new Map()
        };
        return this.lastResults;
      }

      const nodeVoltages = new Array(N + 1).fill(0);
      for (let i = 0; i < N; i++) nodeVoltages[i + 1] = solution[i];

      for (const c of components) {
        if (!isFlipFlop(c.type)) continue;
        const nodes = net.compNodes.get(c.id);
        const st = this.ffStates.get(c.id) || { q: 0, prevClk: false };
        const aHigh = nodeVoltages[nodes[0]] >= LOGIC_THRESH;
        const bHigh = nodeVoltages[nodes[1]] >= LOGIC_THRESH;
        if (c.type === "ff_sr") {
          if (aHigh && !bHigh) st.q = 1;
          else if (!aHigh && bHigh) st.q = 0;
        } else if (c.type === "ff_d") {
          if (bHigh && !st.prevClk) st.q = aHigh ? 1 : 0;
          st.prevClk = bHigh;
        } else if (c.type === "ff_jk") {
          if (bHigh && !st.prevClk) st.q = aHigh ? (st.q ? 0 : 1) : 0;
          st.prevClk = bHigh;
        } else if (c.type === "ff_t") {
          if (bHigh && !st.prevClk && aHigh) st.q = st.q ? 0 : 1;
          st.prevClk = bHigh;
        }
        this.ffStates.set(c.id, st);
      }

      const compValues = new Map();
      let vSrcIdx = 0;

      for (const c of components) {
        const nodes = net.compNodes.get(c.id);
        const type = c.type;
        if (isGroundType(type)) {
          compValues.set(c.id, { v1: 0, v2: 0, v: 0, i: 0, p: 0, n1: 0, n2: 0 });
          continue;
        }
        if (type === "probe_v" || type === "param_sweep") {
          const v = nodeVoltages[nodes[0]];
          compValues.set(c.id, { n1: nodes[0], n2: 0, v1: v, v2: 0, v, i: 0, p: 0 });
          continue;
        }
        if (type === "clock" || type === "logicIn" || type === "timer555" || type === "vco" || type === "pll") {
          const v = nodeVoltages[nodes[0]];
          const i = (evalSourceVoltage(c, tNext) - v) / LOGIC_R_OUT;
          compValues.set(c.id, { n1: nodes[0], n2: 0, v1: v, v2: 0, v, i, p: v * i });
          continue;
        }
        if (isLogicGate(type)) {
          const nOut = isSingleInputGate(type) ? nodes[1] : nodes[2];
          const vOut = nodeVoltages[nOut];
          const i = ((this.gateOutputs.get(c.id) || 0) - vOut) / LOGIC_R_OUT;
          compValues.set(c.id, { n1: nodes[0], n2: nOut, v1: nodeVoltages[nodes[0]], v2: vOut, v: vOut, i, p: vOut * i });
          continue;
        }
        if (isFlipFlop(type) || isOpampLike(type)) {
          const vOut = nodeVoltages[nodes[2]];
          compValues.set(c.id, { n1: nodes[0], n2: nodes[2], v1: nodeVoltages[nodes[0]], v2: vOut, v: vOut, i: 0, p: 0 });
          continue;
        }
        if (isBJTType(type) || isFETType(type)) {
          const vC = nodeVoltages[nodes[1]], vE = nodeVoltages[nodes[2]];
          const st = this.bjtStates.get(c.id) || { mode: "off", ib: 0 };
          const vce = type === "pnp" || type === "pmos" || type === "jfet_p" ? vE - vC : vC - vE;
          let ic = 0;
          if (isBJTType(type)) {
            if (st.mode === "sat") ic = Math.max(0, (vce - 0.2) / 10);
            else if (st.mode === "active") ic = Math.min(2.0, (Number(c.beta) || 100) * Math.max(0, st.ib));
          } else {
            ic = st.mode === "off" ? 0 : Math.max(0, vce / (type === "gan_fet" ? 0.2 : 1.0));
          }
          compValues.set(c.id, { n1: nodes[1], n2: nodes[2], v1: vC, v2: vE, v: vce, i: ic, ib: st.ib, p: Math.abs(vce * ic) });
          continue;
        }

        const n1 = nodes[0], n2 = nodes[1];
        const v1 = nodeVoltages[n1], v2 = nodeVoltages[n2];
        const v = v1 - v2;
        let i = 0;

        if (isVoltageSourceType(type)) i = solution[N + vSrcIdx++];
        else if (type === "dc_current") i = Number(c.value) || 0.01;
        else if (type === "resistor" || type === "polyswitch") i = v / Math.max(1e-3, Number(c.value) || 1000);
        else if (type === "capacitor" || type === "cap_elec") {
          const C = Math.max(1e-12, (Number(c.value) || 10) * 1e-6);
          i = (C / safeDt) * (v - (this.capVoltages.get(c.id) || 0));
          this.capVoltages.set(c.id, v);
        } else if (type === "inductor" || type === "ind_sat") {
          const L = Math.max(1e-9, (Number(c.value) || 100) * 1e-3);
          i = (this.indCurrents.get(c.id) || 0) + (safeDt / L) * v;
          this.indCurrents.set(c.id, i);
        } else if (isDiodeType(type)) {
          const isOn = !!this.diodeStates.get(c.id);
          const vf = Number(c.vf) || (type === "led" ? 2.0 : type === "diode_schottky" ? 0.3 : 0.7);
          i = isOn ? (v - vf) / 1.0 : v * 1e-8;
        } else {
          i = v / 1000;
        }

        compValues.set(c.id, { n1, n2, v1, v2, v, i, p: v * i });
      }

      this.time = tNext;
      this.lastResults = {
        time: this.time,
        hasGround: net.hasGround,
        singular: false,
        nodeCount: N,
        nodeVoltages,
        pointToNode: net.pointToNode,
        compNodes: net.compNodes,
        compValues
      };
      return this.lastResults;
    }
  }

  global.CircuitSolver = {
    CircuitSimulator,
    buildNetlist,
    getTerminalCoords,
    isGroundType,
    isVoltageSourceType,
    isBJTType,
    isFETType,
    isDiodeType,
    isLogicGate,
    isSingleInputGate,
    isTwoInputGate,
    isOpampLike,
    isFlipFlop,
    ptKey
  };
})(window);
