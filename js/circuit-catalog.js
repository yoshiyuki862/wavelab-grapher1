/* ==========================================================================
   WaveLab Circuit — js/circuit-catalog.js
   10カテゴリ・全素子カタログ（データ駆動でパレット・プロパティUI・端子定義を統一管理）
   ========================================================================== */
(function (global) {
  "use strict";

  const CATEGORIES = [
    {
      id: "sources",
      title: "1. 電源・信号源",
      open: true,
      items: [
        { type: "dc", name: "DC電圧源", sym: "⎓V", defaults: { value: 5, rInt: 0 } },
        { type: "dc_current", name: "DC電流源", sym: "⎓I", defaults: { value: 0.01 } },
        { type: "ac", name: "ACソース", sym: "∿V", defaults: { amp: 5, freq: 100, phase: 0, offset: 0, waveform: "sine" } },
        { type: "sin_adv", name: "正弦波(SIN)", sym: "SIN", defaults: { amp: 5, freq: 100, offset: 0, delay: 0, damp: 0 } },
        { type: "pulse", name: "パルス波(PULSE)", sym: "⊓⊔", defaults: { vLow: 0, vHigh: 5, freq: 100, duty: 50, tr: 0.1, tf: 0.1 } },
        { type: "pwl", name: "区分線形(PWL)", sym: "⟍⟋", defaults: { points: "0,0 0.002,5 0.006,5 0.008,0" } },
        { type: "am_mod", name: "AM変調ソース", sym: "AM", defaults: { amp: 5, fc: 500, fm: 50, modIndex: 0.8 } },
        { type: "fm_mod", name: "FM変調ソース", sym: "FM", defaults: { amp: 5, fc: 400, fm: 40, dev: 200 } },
        { type: "chirp", name: "チャープソース", sym: "∿↗", defaults: { amp: 5, fStart: 50, fEnd: 500, sweepMs: 20 } },
        { type: "noise", name: "ノイズ源", sym: "⋯", defaults: { amp: 1, mode: "white" } },
        { type: "battery", name: "バッテリー", sym: "🔋", defaults: { value: 3.7, rInt: 0.2, soc: 80 } }
      ]
    },
    {
      id: "passives",
      title: "2. 受動素子",
      open: true,
      items: [
        { type: "resistor", name: "抵抗 (R)", sym: "▭", defaults: { value: 1000, tc1: 0 } },
        { type: "pot", name: "可変抵抗(POT)", sym: "▭↗", defaults: { value: 10000, ratio: 0.5 } },
        { type: "capacitor", name: "コンデンサ (C)", sym: "╢╟", defaults: { value: 1.5, esr: 0 } },
        { type: "cap_elec", name: "電解コンデンサ", sym: "+╢╟", defaults: { value: 10, esr: 0.5, esl: 0 } },
        { type: "inductor", name: "インダクタ (L)", sym: "∿", defaults: { value: 200, dcr: 0 } },
        { type: "ind_sat", name: "飽和コアL", sym: "═∿", defaults: { value: 100, dcr: 1.0, iSat: 0.2 } },
        { type: "transformer", name: "トランス", sym: "∿|∿", defaults: { ratio: 1.0, k: 0.99 } },
        { type: "memristor", name: "メモリスタ", sym: "◫", defaults: { rMin: 100, rMax: 10000, state: 0.5 } }
      ]
    },
    {
      id: "dependent",
      title: "3. 制御電源・依存源",
      open: false,
      items: [
        { type: "vcvs", name: "VCVS (E)", sym: "◆V", defaults: { gain: 2 } },
        { type: "vccs", name: "VCCS (G)", sym: "◆I", defaults: { gm: 0.01 } },
        { type: "ccvs", name: "CCVS (H)", sym: "◇V", defaults: { rm: 100 } },
        { type: "cccs", name: "CCCS (F)", sym: "◇I", defaults: { gain: 10 } },
        { type: "b_source", name: "数式電源 (B)", sym: "f(v)", defaults: { expr: "5*sin(2*pi*100*t)", value: 0 } }
      ]
    },
    {
      id: "diodes",
      title: "4. ダイオード・オプト",
      open: false,
      items: [
        { type: "diode", name: "理想ダイオード", sym: "▷|", defaults: { vf: 0.7 } },
        { type: "diode_shockley", name: "PN接合ダイオード", sym: "▷|", defaults: { vf: 0.7, tt: 0 } },
        { type: "diode_schottky", name: "ショットキーD", sym: "▷∫", defaults: { vf: 0.3 } },
        { type: "diode_zener", name: "ツェナー / TVS", sym: "▷ζ", defaults: { vf: 0.7, vz: 5.1 } },
        { type: "diode_varactor", name: "バラクタD", sym: "▷╢", defaults: { vf: 0.7, c0: 10 } },
        { type: "led", name: "LED", sym: "◉", defaults: { vf: 2.0, color: "#34d399" } },
        { type: "photodiode", name: "フォトダイオード", sym: "↘▷|", defaults: { vf: 0.7, light: 0.5 } },
        { type: "optocoupler", name: "フォトカプラ", sym: "▷|∥", defaults: { ctr: 1.0 } }
      ]
    },
    {
      id: "transistors",
      title: "5. トランジスタ・FET",
      open: true,
      items: [
        { type: "npn", name: "NPN BJT", sym: "NPN", defaults: { beta: 100 } },
        { type: "pnp", name: "PNP BJT", sym: "PNP", defaults: { beta: 100 } },
        { type: "nmos", name: "Nch MOSFET", sym: "NMOS", defaults: { vth: 1.8, k: 0.05 } },
        { type: "pmos", name: "Pch MOSFET", sym: "PMOS", defaults: { vth: 1.8, k: 0.05 } },
        { type: "jfet_n", name: "Nch JFET", sym: "NJF", defaults: { vth: -2.0, k: 0.02 } },
        { type: "jfet_p", name: "Pch JFET", sym: "PJF", defaults: { vth: 2.0, k: 0.02 } },
        { type: "igbt", name: "IGBT", sym: "IGBT", defaults: { vth: 3.0, beta: 60 } },
        { type: "gan_fet", name: "GaN / SiC FET", sym: "GaN", defaults: { vth: 1.5, k: 0.15 } },
        { type: "darlington", name: "ダーリントン", sym: "DAR", defaults: { beta: 1000 } }
      ]
    },
    {
      id: "switches",
      title: "6. スイッチ・保護素子",
      open: false,
      items: [
        { type: "switch", name: "SPSTスイッチ", sym: "_/", defaults: { closed: true } },
        { type: "sw_spdt", name: "SPDT切替SW", sym: "∠", defaults: { pos: 0 } },
        { type: "push_btn", name: "押ボタン", sym: "⊥", defaults: { closed: false } },
        { type: "sw_vc", name: "電圧制御SW", sym: "V_/", defaults: { vThresh: 2.5, rOn: 0.1 } },
        { type: "relay", name: "リレー", sym: "∿_/", defaults: { vPull: 3.0, rCoil: 200 } },
        { type: "scr", name: "SCRサイリスタ", sym: "▷|'", defaults: { vf: 0.9 } },
        { type: "triac", name: "TRIAC", sym: "▷◁", defaults: { vf: 1.0 } },
        { type: "diac", name: "DIAC", sym: "◁▷", defaults: { vBreak: 30 } },
        { type: "fuse", name: "ヒューズ", sym: "∿", defaults: { iMax: 0.5, blown: false } },
        { type: "polyswitch", name: "ポリスイッチ", sym: "PTC", defaults: { value: 2, iTrip: 0.5 } },
        { type: "breaker", name: "ブレーカ", sym: "CB", defaults: { iTrip: 1.0, closed: true } }
      ]
    },
    {
      id: "analog_ic",
      title: "7. アナログIC・機能ブロック",
      open: false,
      items: [
        { type: "opamp", name: "オペアンプ", sym: "▷±", defaults: { gain: 10000, vRail: 15 } },
        { type: "comparator", name: "コンパレータ", sym: "CMP", defaults: { vHigh: 5, vLow: 0 } },
        { type: "inst_amp", name: "計装アンプ", sym: "INA", defaults: { gain: 10, vRail: 15 } },
        { type: "ota", name: "OTA (Gm)", sym: "OTA", defaults: { gm: 0.005, vRail: 15 } },
        { type: "ldo", name: "LDOレギュレータ", sym: "LDO", defaults: { vOut: 3.3 } },
        { type: "timer555", name: "555タイマ", sym: "555", defaults: { freq: 100, amp: 5 } },
        { type: "mux_analog", name: "アナログMUX", sym: "MUX", defaults: { closed: true } },
        { type: "vco", name: "VCO", sym: "VCO", defaults: { f0: 200, kv: 100, amp: 5 } },
        { type: "pll", name: "PLL", sym: "PLL", defaults: { f0: 200, amp: 5 } },
        { type: "mixer", name: "ミキサ", sym: "⊗", defaults: { gain: 1.0 } }
      ]
    },
    {
      id: "digital",
      title: "8. デジタル・論理回路",
      open: true,
      items: [
        { type: "clock", name: "クロック (CLK)", sym: "⊓⊔", defaults: { freq: 100, amp: 5 } },
        { type: "logicIn", name: "論理入力 (0/1)", sym: "0/1", defaults: { high: true, amp: 5 } },
        { type: "gate_buf", name: "BUFFER", sym: "BUF", defaults: {} },
        { type: "gate_not", name: "NOT", sym: "NOT", defaults: {} },
        { type: "gate_and", name: "AND", sym: "AND", defaults: {} },
        { type: "gate_or", name: "OR", sym: "OR", defaults: {} },
        { type: "gate_nand", name: "NAND", sym: "NAND", defaults: {} },
        { type: "gate_nor", name: "NOR", sym: "NOR", defaults: {} },
        { type: "gate_xor", name: "XOR", sym: "XOR", defaults: {} },
        { type: "gate_xnor", name: "XNOR", sym: "XNOR", defaults: {} },
        { type: "gate_schmitt", name: "シュミットトリガ", sym: "⏦", defaults: {} },
        { type: "tristate", name: "トライステート", sym: "3ST", defaults: { enabled: true } },
        { type: "open_drain", name: "オープンドレイン", sym: "OD", defaults: {} },
        { type: "ff_sr", name: "SR-FF", sym: "SR", defaults: { q: 0 } },
        { type: "ff_d", name: "D-FF", sym: "DFF", defaults: { q: 0 } },
        { type: "ff_jk", name: "JK-FF", sym: "JK", defaults: { q: 0 } },
        { type: "ff_t", name: "T-FF", sym: "TFF", defaults: { q: 0 } },
        { type: "counter", name: "カウンタ", sym: "CNT", defaults: { count: 0 } },
        { type: "shift_reg", name: "シフトレジスタ", sym: "SRG", defaults: { value: 0 } },
        { type: "decoder", name: "デコーダ", sym: "DEC", defaults: {} },
        { type: "mux_dig", name: "デジタルMUX", sym: "DMX", defaults: {} },
        { type: "adc", name: "ADC", sym: "ADC", defaults: { bits: 8, vRef: 5 } },
        { type: "dac", name: "DAC", sym: "DAC", defaults: { bits: 8, vRef: 5 } }
      ]
    },
    {
      id: "rf",
      title: "9. 伝送線路・RF",
      open: false,
      items: [
        { type: "tline", name: "無損失伝送線路", sym: "═", defaults: { z0: 50, delayMs: 0.5 } },
        { type: "tline_lossy", name: "損失伝送線路", sym: "≈", defaults: { z0: 50, rLoss: 5 } },
        { type: "coax", name: "同軸ケーブル", sym: "◎", defaults: { z0: 50, rLoss: 2 } },
        { type: "microstrip", name: "マイクロストリップ", sym: "‗‗", defaults: { z0: 50, rLoss: 3 } },
        { type: "sparam", name: "Sパラメータ", sym: "Snp", defaults: { z0: 50 } }
      ]
    },
    {
      id: "ground_misc",
      title: "10. 基準・計測・仮想",
      open: true,
      items: [
        { type: "gnd", name: "GND (基準)", sym: "⏚", defaults: {} },
        { type: "chassis_gnd", name: "シャーシGND", sym: "⏛", defaults: {} },
        { type: "dgnd", name: "デジタルGND", sym: "DGND", defaults: {} },
        { type: "probe_v", name: "電圧プローブ", sym: "PV", defaults: {} },
        { type: "probe_i", name: "電流プローブ", sym: "PI", defaults: {} },
        { type: "probe_diff", name: "差動プローブ", sym: "ΔV", defaults: {} },
        { type: "subckt", name: "サブサーキット", sym: "SUB", defaults: { gain: 1 } },
        { type: "param_sweep", name: "変数ブロック", sym: "{x}", defaults: { value: 1 } }
      ]
    }
  ];

  const BY_TYPE = new Map();
  for (const cat of CATEGORIES) {
    for (const item of cat.items) {
      BY_TYPE.set(item.type, { ...item, category: cat.id });
    }
  }

  function getItem(type) {
    return BY_TYPE.get(type) || null;
  }

  function getLabel(type) {
    const it = BY_TYPE.get(type);
    return it ? it.name : type;
  }

  global.CircuitCatalog = {
    CATEGORIES,
    BY_TYPE,
    getItem,
    getLabel
  };
})(window);
