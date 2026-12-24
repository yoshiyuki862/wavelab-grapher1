/* ==========================================================================
   WaveLab Circuit — circuit-solver.js
   修正節点解析法 (MNA) + 後退オイラー法による汎用電気回路過渡解析エンジン
   対応: R, C, L, D, LED, DC, AC, SW, GND, NPN/PNP トランジスタ,
         論理ゲート (NOT, AND, OR, NAND, XOR), CLK, 論理入力 (HIGH/LOW)
   サーバー不要 (file:// 直接起動対応)・外部ライブラリ不使用
   ========================================================================== */
(function (global) {
  "use strict";

  const G_MIN = 1e-9; // 浮遊ノード安定化用リークコンダクタンス [S]
  const LOGIC_HIGH = 5.0;
  const LOGIC_THRESH = 2.5;
  const LOGIC_R_OUT = 20.0; // 論理ゲート出力インピーダンス [Ω]

  function ptKey(x, y) {
    return `${Math.round(x)},${Math.round(y)}`;
  }

  function rotateLocal(lx, ly, rot) {
    const rad = ((rot || 0) * Math.PI) / 180;
    const cos = Math.round(Math.cos(rad));
    const sin = Math.round(Math.sin(rad));
    return { x: lx * cos - ly * sin, y: lx * sin + ly * cos };
  }

  // 素子の回転後の端子座標を返す（基本向き: rot=0）
  function getTerminalCoords(comp, gridSize) {
    const gs = gridSize || 20;
    const half = 2 * gs; // 40px

    if (comp.type === "gnd") {
      return [{ x: comp.x, y: comp.y }];
    }
    if (comp.type === "clock" || comp.type === "logicIn") {
      const p = rotateLocal(half, 0, comp.rot);
      return [{ x: comp.x + p.x, y: comp.y + p.y }];
    }
    if (comp.type === "npn" || comp.type === "pnp") {
      // 端子0: Base, 端子1: Collector, 端子2: Emitter
      const b = rotateLocal(-half, 0, comp.rot);
      const c = rotateLocal(gs, -half, comp.rot);
      const e = rotateLocal(gs, half, comp.rot);
      return [
        { x: comp.x + b.x, y: comp.y + b.y },
        { x: comp.x + c.x, y: comp.y + c.y },
        { x: comp.x + e.x, y: comp.y + e.y }
      ];
    }
    if (comp.type === "gate_and" || comp.type === "gate_or" || comp.type === "gate_nand" || comp.type === "gate_xor") {
      // 端子0: A, 端子1: B, 端子2: Y
      const a = rotateLocal(-half, -gs, comp.rot);
      const b = rotateLocal(-half, gs, comp.rot);
      const y = rotateLocal(half, 0, comp.rot);
      return [
        { x: comp.x + a.x, y: comp.y + a.y },
        { x: comp.x + b.x, y: comp.y + b.y },
        { x: comp.x + y.x, y: comp.y + y.y }
      ];
    }
    // 2端子素子（R, C, L, D, LED, DC, AC, SW, NOT）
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

    for (const w of wires) {
      uf.union(ptKey(w.x1, w.y1), ptKey(w.x2, w.y2));
    }

    const compTermKeys = new Map();
    for (const c of components) {
      const terms = getTerminalCoords(c, gs);
      const keys = terms.map((t) => {
        const k = ptKey(t.x, t.y);
        uf.ensure(k);
        return k;
      });
      compTermKeys.set(c.id, keys);
      if (c.type === "gnd") gndKeys.push(keys[0]);
    }

    // T字接続対応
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
      const firstSrc = components.find((c) => c.type === "dc" || c.type === "ac");
      if (firstSrc) {
        gndRoots.add(uf.find(compTermKeys.get(firstSrc.id)[1]));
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
    for (const c of components) {
      compNodes.set(c.id, compTermKeys.get(c.id).map(getNodeId));
    }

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

  function evalSourceVoltage(comp, t) {
    if (comp.type === "dc") return Number(comp.value) || 0;
    if (comp.type === "ac") {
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
    if (comp.type === "clock") {
      const freq = Math.max(0.1, Number(comp.freq) || 100);
      const amp = Number(comp.amp) || LOGIC_HIGH;
      const norm = (t * freq) % 1;
      return norm < 0.5 ? amp : 0;
    }
    if (comp.type === "logicIn") {
      return comp.high ? (Number(comp.amp) || LOGIC_HIGH) : 0;
    }
    return 0;
  }

  function isLogicGate(type) {
    return (
      type === "gate_not" ||
      type === "gate_and" ||
      type === "gate_or" ||
      type === "gate_nand" ||
      type === "gate_xor"
    );
  }

  function evalGateOutput(type, va, vb) {
    const a = va >= LOGIC_THRESH;
    const b = vb >= LOGIC_THRESH;
    let out = false;
    if (type === "gate_not") out = !a;
    else if (type === "gate_and") out = a && b;
    else if (type === "gate_or") out = a || b;
    else if (type === "gate_nand") out = !(a && b);
    else if (type === "gate_xor") out = a !== b;
    return out ? LOGIC_HIGH : 0;
  }

  class CircuitSimulator {
    constructor() {
      this.time = 0;
      this.capVoltages = new Map();
      this.indCurrents = new Map();
      this.diodeStates = new Map(); // id -> boolean
      this.bjtStates = new Map();   // id -> { mode: 'off'|'active'|'sat', ib: number }
      this.gateOutputs = new Map(); // id -> 0 | 5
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
      this.lastResults.time = 0;
      this.lastResults.nodeVoltages = [0];
      this.lastResults.compValues = new Map();
    }

    step(components, wires, dt, gridSize) {
      const safeDt = Math.max(1e-9, dt);
      const net = buildNetlist(components, wires, gridSize);
      const N = net.nodeCount;
      const vSources = components.filter((c) => c.type === "dc" || c.type === "ac");
      const M = vSources.length;
      const size = N + M;
      const tNext = this.time + safeDt;

      const hasNonlinear = components.some(
        (c) =>
          c.type === "diode" ||
          c.type === "led" ||
          c.type === "npn" ||
          c.type === "pnp" ||
          isLogicGate(c.type)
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

          if (c.type === "clock" || c.type === "logicIn") {
            const nOut = nodes[0];
            const vOut = evalSourceVoltage(c, tNext);
            const gOut = 1 / LOGIC_R_OUT;
            addConductance(nOut, 0, gOut);
            addCurrentSource(0, nOut, gOut * vOut);
            continue;
          }

          if (isLogicGate(c.type)) {
            const nOut = c.type === "gate_not" ? nodes[1] : nodes[2];
            const vOut = this.gateOutputs.get(c.id) || 0;
            const gOut = 1 / LOGIC_R_OUT;
            addConductance(nOut, 0, gOut);
            addCurrentSource(0, nOut, gOut * vOut);
            continue;
          }

          if (c.type === "npn" || c.type === "pnp") {
            const nB = nodes[0];
            const nC = nodes[1];
            const nE = nodes[2];
            const st = this.bjtStates.get(c.id) || { mode: "off", ib: 0 };
            const beta = Math.max(10, Number(c.beta) || 100);
            const vf = 0.7;
            const rBE = 20;
            const gBE = 1 / rBE;

            if (c.type === "npn") {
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
                  const ic = Math.max(0, Math.min(2.0, beta * Math.max(0, st.ib)));
                  addCurrentSource(nC, nE, ic);
                  addConductance(nC, nE, 1e-6);
                }
              }
            } else {
              // PNP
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
                  const ic = Math.max(0, Math.min(2.0, beta * Math.max(0, st.ib)));
                  addCurrentSource(nE, nC, ic);
                  addConductance(nE, nC, 1e-6);
                }
              }
            }
            continue;
          }

          if (nodes.length < 2) continue;
          const n1 = nodes[0];
          const n2 = nodes[1];

          if (c.type === "resistor") {
            addConductance(n1, n2, 1 / Math.max(1e-3, Number(c.value) || 1000));
          } else if (c.type === "switch") {
            addConductance(n1, n2, 1 / (c.closed ? 0.01 : 1e9));
          } else if (c.type === "capacitor") {
            const C = Math.max(1e-12, (Number(c.value) || 10) * 1e-6);
            const vPrev = this.capVoltages.get(c.id) || 0;
            const gEq = C / safeDt;
            addConductance(n1, n2, gEq);
            addCurrentSource(n2, n1, gEq * vPrev);
          } else if (c.type === "inductor") {
            const L = Math.max(1e-9, (Number(c.value) || 100) * 1e-3);
            const iPrev = this.indCurrents.get(c.id) || 0;
            addConductance(n1, n2, safeDt / L);
            addCurrentSource(n1, n2, iPrev);
          } else if (c.type === "diode" || c.type === "led") {
            const isOn = !!this.diodeStates.get(c.id);
            const vf = Number(c.vf) || (c.type === "led" ? 2.0 : 0.7);
            if (isOn) {
              const gOn = 1 / 1.0;
              addConductance(n1, n2, gOn);
              addCurrentSource(n2, n1, gOn * vf);
            } else {
              addConductance(n1, n2, 1e-8);
            }
          }
        }

        vSources.forEach((src, idx) => {
          const row = N + idx;
          const nodes = net.compNodes.get(src.id);
          const nPos = nodes[0];
          const nNeg = nodes[1];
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
        if (!solution) break;
        if (!hasNonlinear) break;

        let changed = false;
        const getV = (n) => (n > 0 ? solution[n - 1] : 0);

        for (const c of components) {
          const nodes = net.compNodes.get(c.id);
          if (c.type === "diode" || c.type === "led") {
            const vd = getV(nodes[0]) - getV(nodes[1]);
            const vf = Number(c.vf) || (c.type === "led" ? 2.0 : 0.7);
            const wasOn = !!this.diodeStates.get(c.id);
            const nowOn = wasOn ? vd > vf + 1e-6 : vd >= vf;
            if (nowOn !== wasOn) {
              this.diodeStates.set(c.id, nowOn);
              changed = true;
            }
          } else if (c.type === "npn" || c.type === "pnp") {
            const vB = getV(nodes[0]);
            const vC = getV(nodes[1]);
            const vE = getV(nodes[2]);
            const st = this.bjtStates.get(c.id) || { mode: "off", ib: 0 };
            const vbe = c.type === "npn" ? vB - vE : vE - vB;
            const vce = c.type === "npn" ? vC - vE : vE - vC;
            const vf = 0.7;
            let nextMode = "off";
            let nextIb = 0;

            if (st.mode === "off") {
              if (vbe >= vf) {
                nextMode = vce <= 0.25 ? "sat" : "active";
                nextIb = Math.max(0, (vbe - vf) / 20);
                changed = true;
              }
            } else {
              if (vbe <= vf + 1e-6) {
                nextMode = "off";
                nextIb = 0;
                changed = true;
              } else {
                nextIb = (vbe - vf) / 20;
                const beta = Math.max(10, Number(c.beta) || 100);
                if (st.mode === "active") {
                  // 能動領域で Vce が飽和電圧以下まで落ちたら飽和領域へ
                  nextMode = vce <= 0.2 ? "sat" : "active";
                } else {
                  // 飽和領域のコレクタ電流が β*Ib を超えたときだけ能動領域へ戻る
                  const icSat = Math.max(0, (vce - 0.2) / 10);
                  nextMode = icSat > beta * nextIb * 1.02 ? "active" : "sat";
                }
                if (nextMode !== st.mode || Math.abs(nextIb - st.ib) > 1e-5) {
                  changed = true;
                }
              }
            }
            this.bjtStates.set(c.id, { mode: nextMode, ib: nextIb });
          } else if (isLogicGate(c.type)) {
            const va = getV(nodes[0]);
            const vb = c.type === "gate_not" ? 0 : getV(nodes[1]);
            const nextOut = evalGateOutput(c.type, va, vb);
            const prevOut = this.gateOutputs.get(c.id) || 0;
            if (nextOut !== prevOut) {
              this.gateOutputs.set(c.id, nextOut);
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

      const compValues = new Map();
      let vSrcIdx = 0;

      for (const c of components) {
        const nodes = net.compNodes.get(c.id);
        if (c.type === "gnd") {
          compValues.set(c.id, { v1: 0, v2: 0, v: 0, i: 0, p: 0, n1: 0, n2: 0 });
          continue;
        }
        if (c.type === "clock" || c.type === "logicIn") {
          const v = nodeVoltages[nodes[0]];
          const vTarget = evalSourceVoltage(c, tNext);
          const i = (vTarget - v) / LOGIC_R_OUT;
          compValues.set(c.id, { n1: nodes[0], n2: 0, v1: v, v2: 0, v, i, p: v * i });
          continue;
        }
        if (isLogicGate(c.type)) {
          const nOut = c.type === "gate_not" ? nodes[1] : nodes[2];
          const vOut = nodeVoltages[nOut];
          const vTarget = this.gateOutputs.get(c.id) || 0;
          const i = (vTarget - vOut) / LOGIC_R_OUT;
          compValues.set(c.id, { n1: nodes[0], n2: nOut, v1: nodeVoltages[nodes[0]], v2: vOut, v: vOut, i, p: vOut * i });
          continue;
        }
        if (c.type === "npn" || c.type === "pnp") {
          const vB = nodeVoltages[nodes[0]];
          const vC = nodeVoltages[nodes[1]];
          const vE = nodeVoltages[nodes[2]];
          const st = this.bjtStates.get(c.id) || { mode: "off", ib: 0 };
          const vce = c.type === "npn" ? vC - vE : vE - vC;
          let ic = 0;
          if (st.mode === "sat") ic = Math.max(0, (vce - 0.2) / 10);
          else if (st.mode === "active") ic = Math.min(2.0, (Number(c.beta) || 100) * Math.max(0, st.ib));
          compValues.set(c.id, {
            n1: nodes[1],
            n2: nodes[2],
            v1: vC,
            v2: vE,
            v: vce,
            i: ic,
            ib: st.ib,
            p: Math.abs(vce * ic)
          });
          continue;
        }

        const n1 = nodes[0];
        const n2 = nodes[1];
        const v1 = nodeVoltages[n1];
        const v2 = nodeVoltages[n2];
        const v = v1 - v2;
        let i = 0;

        if (c.type === "resistor") i = v / Math.max(1e-3, Number(c.value) || 1000);
        else if (c.type === "switch") i = v / (c.closed ? 0.01 : 1e9);
        else if (c.type === "capacitor") {
          const C = Math.max(1e-12, (Number(c.value) || 10) * 1e-6);
          const vPrev = this.capVoltages.get(c.id) || 0;
          i = (C / safeDt) * (v - vPrev);
          this.capVoltages.set(c.id, v);
        } else if (c.type === "inductor") {
          const L = Math.max(1e-9, (Number(c.value) || 100) * 1e-3);
          const iPrev = this.indCurrents.get(c.id) || 0;
          i = iPrev + (safeDt / L) * v;
          this.indCurrents.set(c.id, i);
        } else if (c.type === "diode" || c.type === "led") {
          const isOn = !!this.diodeStates.get(c.id);
          const vf = Number(c.vf) || (c.type === "led" ? 2.0 : 0.7);
          i = isOn ? (v - vf) / 1.0 : v * 1e-8;
        } else if (c.type === "dc" || c.type === "ac") {
          i = solution[N + vSrcIdx++];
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
    isLogicGate,
    ptKey
  };
})(window);
