/* ==========================================================================
   WaveLab Grapher — app.js
   複数数式管理・自動スライダー・かんたん数式パレット・軸/目盛り設定・PNG/SVG保存
   ========================================================================== */
(function () {
  "use strict";

  const MP = window.MathParser;
  const MI = window.MathInput;
  const GR = window.GraphRenderer;

  // ダーク背景・白背景のどちらでも鮮明に見える8色トレースパレット
  const TRACE_COLORS = [
    "#0ea5e9", // スカイブルー
    "#f59e0b", // アンバー
    "#10b981", // エメラルド
    "#ec4899", // ピンク
    "#8b5cf6", // バイオレット
    "#ef4444", // レッド
    "#14b8a6", // ティール
    "#f97316"  // オレンジ
  ];

  // かんたん数式入力パレット（キーボード不要・スマホ完結の4タブ構成）
  const KEYPAD_TABS = {
    basic: [
      // 行1
      { label: "x", insert: "x", cls: "kp-math-var" },
      { label: "y", insert: "y", cls: "kp-math-var" },
      { label: "a²", insert: "^2", cls: "kp-math-var", title: "2乗" },
      { label: "aᵇ", insert: "^()", cls: "kp-math-var", title: "べき乗・指数モード (^)" },
      { spacer: true },
      { label: "7", insert: "7", cls: "kp-num" },
      { label: "8", insert: "8", cls: "kp-num" },
      { label: "9", insert: "9", cls: "kp-num" },
      { label: "÷", insert: "/", cls: "kp-op", title: "縦積み分数 (/)" },
      { spacer: true },
      { label: "関数", switchTab: "funcs", cls: "kp-action", span2: true, title: "三角・対数・微分積分の関数一覧へ" },

      // 行2
      { label: "(", insert: "(" },
      { label: ")", insert: ")" },
      { label: "π", insert: "π", cls: "kp-math-var", title: "円周率 π" },
      { label: "e", insert: "e", cls: "kp-math-var", title: "ネイピア数 e" },
      { spacer: true },
      { label: "4", insert: "4", cls: "kp-num" },
      { label: "5", insert: "5", cls: "kp-num" },
      { label: "6", insert: "6", cls: "kp-num" },
      { label: "×", insert: "*", cls: "kp-op" },
      { spacer: true },
      { label: "←", action: "left", title: "左へ移動" },
      { label: "→", action: "right", title: "右へ移動・指数/分数から戻る" },

      // 行3
      { label: "|a|", insert: "||", back: 1, cls: "kp-math-var", title: "絶対値" },
      { label: ",", insert: "," },
      { label: "√", insert: "sqrt()", back: 1, title: "平方根 √" },
      { label: "Space", action: "space", title: "スペース / 指数・分母から抜ける" },
      { spacer: true },
      { label: "1", insert: "1", cls: "kp-num" },
      { label: "2", insert: "2", cls: "kp-num" },
      { label: "3", insert: "3", cls: "kp-num" },
      { label: "−", insert: "-", cls: "kp-op" },
      { spacer: true },
      { label: "⌫", action: "backspace", cls: "kp-action", span2: true, title: "1文字削除" },

      // 行4
      { label: "ABC", switchTab: "alpha", cls: "kp-action", title: "アルファベット・ギリシャ文字へ" },
      { label: "応用", switchTab: "adv", cls: "kp-action", title: "不等号・波形・記号へ" },
      { label: "d/dx", insert: "d/dx ", title: "微分 d/dx" },
      { label: "∫", insert: "int(, 0, 2)", back: 6, title: "定積分 ∫" },
      { spacer: true },
      { label: "0", insert: "0", cls: "kp-num" },
      { label: ".", insert: ".", cls: "kp-num" },
      { label: "=", insert: "=", cls: "kp-op" },
      { label: "+", insert: "+", cls: "kp-op" },
      { spacer: true },
      { label: "↵", action: "enter", cls: "kp-enter", span2: true, title: "新しい数式行を追加" }
    ],
    funcs: [
      { label: "sin", insert: "sin ", title: "sin x のように括弧なしで入力可" },
      { label: "cos", insert: "cos ", title: "cos x のように括弧なしで入力可" },
      { label: "tan", insert: "tan ", title: "tan x のように括弧なしで入力可" },
      { label: "arcsin", insert: "arcsin()", back: 1 },
      { label: "arccos", insert: "arccos()", back: 1 },
      { label: "arctan", insert: "arctan()", back: 1 },

      { label: "sinh", insert: "sinh " },
      { label: "cosh", insert: "cosh " },
      { label: "tanh", insert: "tanh " },
      { label: "ln", insert: "ln ", title: "自然対数 (ln x)" },
      { label: "log₁₀", insert: "log10()", back: 1, title: "常用対数" },
      { label: "log₂", insert: "log2()", back: 1, title: "底2の対数" },

      { label: "eˣ", insert: "e^", title: "e の指数入力モードに入る" },
      { label: "√( )", insert: "sqrt()", back: 1, title: "平方根" },
      { label: "∛( )", insert: "cbrt()", back: 1, title: "立方根" },
      { label: "| x |", insert: "||", back: 1, title: "絶対値" },
      { label: "d/dx", insert: "d/dx ", cls: "kp-action", title: "分数表示の微分演算子 d/dx" },
      { label: "df/dx", insert: "df/dx", cls: "kp-action", title: "関数 f(x) の導関数 df/dx" },
      { label: "∫ int", insert: "int(, 0, 2)", back: 6, cls: "kp-action", title: "定積分 int(式, a, b) の面積と値を計算" }
    ],
    alpha: [
      { label: "a", insert: "a", cls: "kp-math-var" }, { label: "b", insert: "b", cls: "kp-math-var" }, { label: "c", insert: "c", cls: "kp-math-var" }, { label: "d", insert: "d", cls: "kp-math-var" }, { label: "e", insert: "e", cls: "kp-math-var" }, { label: "f", insert: "f", cls: "kp-math-var" }, { label: "g", insert: "g", cls: "kp-math-var" },
      { label: "h", insert: "h", cls: "kp-math-var" }, { label: "i", insert: "i", cls: "kp-math-var" }, { label: "j", insert: "j", cls: "kp-math-var" }, { label: "k", insert: "k", cls: "kp-math-var" }, { label: "l", insert: "l", cls: "kp-math-var" }, { label: "m", insert: "m", cls: "kp-math-var" }, { label: "n", insert: "n", cls: "kp-math-var" },
      { label: "o", insert: "o", cls: "kp-math-var" }, { label: "p", insert: "p", cls: "kp-math-var" }, { label: "q", insert: "q", cls: "kp-math-var" }, { label: "r", insert: "r", cls: "kp-math-var" }, { label: "s", insert: "s", cls: "kp-math-var" }, { label: "t", insert: "t", cls: "kp-math-var" }, { label: "u", insert: "u", cls: "kp-math-var" },
      { label: "v", insert: "v", cls: "kp-math-var" }, { label: "w", insert: "w", cls: "kp-math-var" }, { label: "x", insert: "x", cls: "kp-num kp-math-var" }, { label: "y", insert: "y", cls: "kp-num kp-math-var" }, { label: "z", insert: "z", cls: "kp-math-var" }, { label: "θ", insert: "theta", cls: "kp-math-var" }, { label: "ω", insert: "omega", cls: "kp-math-var" },
      { label: "α", insert: "alpha", cls: "kp-math-var" }, { label: "β", insert: "beta", cls: "kp-math-var" }, { label: "τ", insert: "tau", cls: "kp-math-var" }, { label: "μ", insert: "mu", cls: "kp-math-var" }, { label: "Space", action: "space", span2: true }, { label: "⌫", action: "backspace", cls: "kp-action" }
    ],
    adv: [
      { label: "区間 {a≤x≤b}", insert: " {0 <= x <= 2pi}", back: 1, span2: true, title: "定義域を制限します" },
      { label: "条件分岐", insert: "{x < 0: -x, x >= 0: x^2}", back: 0, span2: true, title: "区間ごとに式を切り替えます" },
      { label: "d/dx ( )", insert: "d/dx()", back: 1, span2: true, cls: "kp-action", title: "括弧付き微分 d/dx(式)" },
      { label: "<", insert: "<" },
      { label: "≤", insert: "<=" },
      { label: ">", insert: ">" },
      { label: "≥", insert: ">=" },
      { label: "{", insert: "{" },
      { label: "}", insert: "}" },
      { label: ":", insert: ":" },
      { label: ",", insert: "," },
      { label: "n!", insert: "!", title: "階乗" },
      { label: "sinc", insert: "sinc()", back: 1, title: "sin(πx)/(πx)" },
      { label: "step", insert: "step()", back: 1, title: "単位ステップ関数 u(x)" },
      { label: "矩形波", insert: "square()", back: 1, title: "周期2πの矩形波" },
      { label: "のこぎり", insert: "saw()", back: 1, title: "周期2πののこぎり波" },
      { label: "三角波", insert: "tri()", back: 1, title: "周期2πの三角波" },
      { label: "⌫", action: "backspace", cls: "kp-action" }
    ]
  };

  // ワンクリックで読み込めるサンプル集
  const SAMPLES = [
    {
      title: "1. 三角関数の比較（π/2 目盛り・括弧省略記法）",
      desc: "sin x, cos 2x などの簡潔な入力と π 単位の目盛り表示",
      settings: {
        title: "三角関数の周波数・位相比較",
        subtitle: "",
        xLabel: "位相角 x [rad]",
        yLabel: "振幅 y",
        xMin: "-2*pi",
        xMax: "2*pi",
        yMin: "-2.5",
        yMax: "2.5",
        xStep: "pi/2",
        yStep: "1",
        axisStyle: "origin",
        legendPos: "top-right"
      },
      items: [
        { raw: "sin x", color: "#0ea5e9", label: "sin x" },
        { raw: "cos 2x", color: "#f59e0b", lineStyle: "dashed", label: "cos 2x" },
        { raw: "sin x + 0.5 sin 3x", color: "#10b981", label: "基本波 + 第3高調波" }
      ]
    },
    {
      title: "2. 減衰振動と包絡線（e^(-ax) 肩付き指数表示）",
      desc: "スライダー a, w で減衰率と角周波数をリアルタイム変更",
      settings: {
        title: "減衰振動波形と指数減衰エンベロープ",
        subtitle: "y(t) = e^(−at) cos(wt)",
        xLabel: "時間 t [s]",
        yLabel: "変位 y(t) [m]",
        xMin: "0",
        xMax: "10",
        yMin: "-1.3",
        yMax: "1.3",
        xStep: "1",
        yStep: "0.5",
        axisStyle: "box",
        legendPos: "top-right"
      },
      items: [
        { raw: "e^(-ax) cos(wx)", color: "#0ea5e9", label: "減衰振動 y(t)" },
        { raw: "e^(-ax)", color: "#f59e0b", lineStyle: "dashed", label: "包絡線 +e^(-at)" },
        { raw: "-e^(-ax)", color: "#f59e0b", lineStyle: "dashed", label: "包絡線 -e^(-at)" },
        { raw: "a = 0.35", sliderMin: 0, sliderMax: 1.5, sliderStep: 0.02 },
        { raw: "w = 4.5", sliderMin: 0.5, sliderMax: 15, sliderStep: 0.1 }
      ]
    },
    {
      title: "3. 関数・導関数と動く接線（df/dx 分数微分）",
      desc: "f(x) の定義、df/dx による微分表示、接点 (a, f(a)) の連動",
      settings: {
        title: "関数 f(x) と導関数・接線の可視化",
        subtitle: "スライダー a を動かすと接点と接線が移動します",
        xLabel: "x",
        yLabel: "y",
        xMin: "-4",
        xMax: "4",
        yMin: "-4",
        yMax: "5",
        xStep: "1",
        yStep: "1",
        axisStyle: "origin",
        legendPos: "top-left"
      },
      items: [
        { raw: "f(x) = 0.25x^3 - x + 1", color: "#0ea5e9", label: "f(x)" },
        { raw: "g(x) = df/dx", color: "#10b981", lineStyle: "dashed", label: "導関数 df/dx" },
        { raw: "f(a) + g(a)(x - a)", color: "#ec4899", label: "x = a での接線" },
        { raw: "(a, f(a))", color: "#ec4899", label: "接点 P" },
        { raw: "a = 1.4", sliderMin: -3, sliderMax: 3, sliderStep: 0.05 }
      ]
    },
    {
      title: "4. ガウス分布（正規分布）の標準偏差比較",
      desc: "複雑になりがちな指数・分数・ルート式も1行で直感入力",
      settings: {
        title: "正規分布の確率密度関数比較",
        subtitle: "標準偏差 σ による分布形状の変化",
        xLabel: "確率変数 x",
        yLabel: "確率密度 p(x)",
        xMin: "-5",
        xMax: "5",
        yMin: "-0.05",
        yMax: "0.9",
        xStep: "1",
        yStep: "0.2",
        axisStyle: "box",
        legendPos: "top-right"
      },
      items: [
        { raw: "1/(sqrt(2*pi)*0.5) * exp(-x^2 / (2*0.5^2))", color: "#0ea5e9", label: "σ = 0.5" },
        { raw: "1/(sqrt(2*pi)*1.0) * exp(-x^2 / (2*1.0^2))", color: "#f59e0b", label: "σ = 1.0 (標準)" },
        { raw: "1/(sqrt(2*pi)*1.8) * exp(-x^2 / (2*1.8^2))", color: "#10b981", label: "σ = 1.8" }
      ]
    },
    {
      title: "5. 陰関数グラフ（円・双曲線・ハート曲線）",
      desc: "y = ... に変形できない x と y の方程式をそのまま描画",
      settings: {
        title: "陰関数曲線と交点の観察",
        subtitle: "",
        xLabel: "x",
        yLabel: "y",
        xMin: "-4",
        xMax: "4",
        yMin: "-3",
        yMax: "3",
        xStep: "1",
        yStep: "1",
        axisStyle: "origin",
        legendPos: "top-right"
      },
      items: [
        { raw: "(x^2 + y^2 - 1)^3 = x^2 * y^3", color: "#ec4899", label: "ハート曲線" },
        { raw: "x^2 / 4 + y^2 / 2.25 = 1", color: "#0ea5e9", lineStyle: "dashed", label: "楕円" }
      ]
    },
    {
      title: "6. 媒介変数（リサージュ図形）と極座標（バラ曲線）",
      desc: "(x(t), y(t)) と r = f(θ) の同時プロット",
      settings: {
        title: "リサージュ曲線と極座標ローズ曲線",
        subtitle: "",
        xLabel: "x",
        yLabel: "y",
        xMin: "-3",
        xMax: "3",
        yMin: "-2.4",
        yMax: "2.4",
        xStep: "1",
        yStep: "1",
        axisStyle: "origin",
        legendPos: "top-right"
      },
      items: [
        { raw: "(2*cos(3t), 1.8*sin(2t))", color: "#0ea5e9", label: "リサージュ (3:2)" },
        { raw: "r = 1.5 * cos(k * theta)", color: "#f59e0b", label: "バラ曲線 r=1.5cos(kθ)" },
        { raw: "k = 4", sliderMin: 1, sliderMax: 8, sliderStep: 1 }
      ]
    },
    {
      title: "7. 区間制限・区分関数・不等式領域",
      desc: "定義域 {a <= x <= b} や領域塗りつぶし y <= f(x) の例",
      settings: {
        title: "区分定義関数と不等式領域",
        subtitle: "",
        xLabel: "x",
        yLabel: "y",
        xMin: "-5",
        xMax: "6",
        yMin: "-3",
        yMax: "4",
        xStep: "1",
        yStep: "1",
        axisStyle: "origin",
        legendPos: "top-left"
      },
      items: [
        { raw: "{x < 0: -0.5*x, 0 <= x <= 3: sin(pi*x) + 1, 1}", color: "#0ea5e9", label: "区分関数" },
        { raw: "y <= 2 - 0.25*x^2 {-2.8 <= x <= 2.8}", color: "#10b981", label: "領域 y ≤ 2 - 0.25x²" }
      ]
    }
  ];

  // DOM要素キャッシュ
  const els = {
    workspace: document.getElementById("workspace"),
    btnSampleMenu: document.getElementById("btnSampleMenu"),
    sampleDropdown: document.getElementById("sampleDropdown"),
    btnEqualAspect: document.getElementById("btnEqualAspect"),
    btnResetView: document.getElementById("btnResetView"),
    btnExportPng: document.getElementById("btnExportPng"),
    btnExportSvg: document.getElementById("btnExportSvg"),
    btnToggleExpr: document.getElementById("btnToggleExpr"),
    btnToggleSettings: document.getElementById("btnToggleSettings"),
    btnUndo: document.getElementById("btnUndo"),
    btnRedo: document.getElementById("btnRedo"),
    btnExprUndo: document.getElementById("btnExprUndo"),
    btnExprRedo: document.getElementById("btnExprRedo"),
    btnMobileToolbarSettings: document.getElementById("btnMobileToolbarSettings"),
    btnFloatSettings: document.getElementById("btnFloatSettings"),
    btnToggleFeatures: document.getElementById("btnToggleFeatures"),
    btnCloseSettingsTab: document.getElementById("btnCloseSettingsTab"),
    btnCollapseDrawer: document.getElementById("btnCollapseDrawer"),
    mobileSplitHandle: document.getElementById("mobileSplitHandle"),
    leftSplitHandle: document.getElementById("leftSplitHandle"),
    rightSplitHandle: document.getElementById("rightSplitHandle"),
    graphStage: document.querySelector(".graph-stage"),
    selTheme: document.getElementById("selTheme"),

    btnAddExpr: document.getElementById("btnAddExpr"),
    btnAddSlider: document.getElementById("btnAddSlider"),
    btnToggleKeypad: document.getElementById("btnToggleKeypad"),
    exprList: document.getElementById("exprList"),

    mathKeypad: document.getElementById("mathKeypad"),
    keypadBody: document.getElementById("keypadBody"),
    btnCloseKeypad: document.getElementById("btnCloseKeypad"),

    canvasWrap: document.getElementById("canvasWrap"),
    graphCanvas: document.getElementById("graphCanvas"),
    hoverTooltip: document.getElementById("hoverTooltip"),
    btnZoomIn: document.getElementById("btnZoomIn"),
    btnZoomOut: document.getElementById("btnZoomOut"),
    btnZoomHome: document.getElementById("btnZoomHome"),
    cursorCoords: document.getElementById("cursorCoords"),

    settingsPanel: document.getElementById("settingsPanel"),
    inpGraphTitle: document.getElementById("inpGraphTitle"),
    inpGraphSubtitle: document.getElementById("inpGraphSubtitle"),
    inpXLabel: document.getElementById("inpXLabel"),
    inpYLabel: document.getElementById("inpYLabel"),
    selLegendPos: document.getElementById("selLegendPos"),
    selFontSize: document.getElementById("selFontSize"),
    selAxisLabelScale: document.getElementById("selAxisLabelScale"),

    inpXMin: document.getElementById("inpXMin"),
    inpXMax: document.getElementById("inpXMax"),
    inpXStep: document.getElementById("inpXStep"),
    selXMinor: document.getElementById("selXMinor"),

    inpYMin: document.getElementById("inpYMin"),
    inpYMax: document.getElementById("inpYMax"),
    inpYStep: document.getElementById("inpYStep"),
    selYMinor: document.getElementById("selYMinor"),

    selAxisStyle: document.getElementById("selAxisStyle"),
    chkMajorGrid: document.getElementById("chkMajorGrid"),
    chkMinorGrid: document.getElementById("chkMinorGrid"),
    chkTickLabels: document.getElementById("chkTickLabels"),
    chkFeaturePoints: document.getElementById("chkFeaturePoints"),

    selExportBg: document.getElementById("selExportBg"),
    selExportSize: document.getElementById("selExportSize"),
    btnPanelExportPng: document.getElementById("btnPanelExportPng"),
    btnPanelExportSvg: document.getElementById("btnPanelExportSvg")
  };

  // アプリケーション状態
  const state = {
    nextId: 1,
    colorCursor: 0,
    items: [],
    dataSeries: [],
    cardDomMap: new Map(),
    activeEditor: null,
    activeKeypadTab: "basic",

    // コンパイル結果キャッシュ
    paramEnv: {},
    userFuncs: {},

    // 現在の描画シーンとインタラクション状態
    lastScene: null,
    activeFeature: null,
    curveHover: null,
    pinnedPoints: [],

    isDragging: false,
    dragMoved: false,
    dragStartX: 0,
    dragStartY: 0,
    dragStartBounds: null,

    animRafId: null,
    animLastTs: 0,
    dragItemId: null,

    // Undo / Redo 履歴管理
    history: [],
    historyIndex: -1,
    historyTimer: null,
    isRestoringHistory: false
  };

  // =========================================================================
  // 0. Undo / Redo 履歴管理（Ctrl+Z / Ctrl+Y ＆ 画面ボタン共通）
  // =========================================================================
  const MAX_HISTORY = 60;

  function captureSnapshot() {
    return JSON.stringify(
      state.items.map(function (it) {
        return {
          raw: it.raw,
          visible: it.visible,
          color: it.color,
          lineStyle: it.lineStyle,
          lineWidth: it.lineWidth,
          label: it.label,
          tMinStr: it.tMinStr,
          tMaxStr: it.tMaxStr,
          sliderMin: it.sliderMin,
          sliderMax: it.sliderMax,
          sliderStep: it.sliderStep
        };
      })
    );
  }

  function updateUndoRedoButtons() {
    const canUndo = state.historyIndex > 0;
    const canRedo = state.historyIndex >= 0 && state.historyIndex < state.history.length - 1;
    [els.btnUndo, els.btnExprUndo].forEach(function (b) {
      if (b) b.disabled = !canUndo;
    });
    [els.btnRedo, els.btnExprRedo].forEach(function (b) {
      if (b) b.disabled = !canRedo;
    });
  }

  function commitHistorySnapshot() {
    if (state.isRestoringHistory) return;
    if (state.historyTimer) {
      clearTimeout(state.historyTimer);
      state.historyTimer = null;
    }
    const snap = captureSnapshot();
    if (state.historyIndex >= 0 && state.history[state.historyIndex] === snap) {
      return;
    }
    // 現在の位置より先の Redo 履歴を切り捨てて新しい状態を追加
    state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(snap);
    if (state.history.length > MAX_HISTORY) {
      state.history.shift();
    } else {
      state.historyIndex++;
    }
    updateUndoRedoButtons();
  }

  function pushHistory(immediate) {
    if (state.isRestoringHistory) return;
    if (immediate) {
      commitHistorySnapshot();
      return;
    }
    if (state.historyTimer) clearTimeout(state.historyTimer);
    state.historyTimer = setTimeout(function () {
      state.historyTimer = null;
      commitHistorySnapshot();
    }, 320);
  }

  function restoreSnapshot(snapJson) {
    let list;
    try {
      list = JSON.parse(snapJson);
    } catch (_) {
      return;
    }
    state.isRestoringHistory = true;
    state.items = [];
    state.cardDomMap.clear();
    els.exprList.innerHTML = "";
    state.pinnedPoints = [];

    list.forEach(function (d) {
      state.items.push(createItemData(d));
    });
    if (state.items.length === 0) {
      state.items.push(createItemData({ raw: "" }));
    }

    rebuildExprListOrder();
    compileAllAndRender();
    state.isRestoringHistory = false;
    updateUndoRedoButtons();
  }

  function performUndo() {
    // 保留中の文字入力デバウンスがあれば先に確定
    if (state.historyTimer) {
      clearTimeout(state.historyTimer);
      state.historyTimer = null;
      commitHistorySnapshot();
    }
    if (state.historyIndex <= 0) return;
    state.historyIndex--;
    restoreSnapshot(state.history[state.historyIndex]);
  }

  function performRedo() {
    if (state.historyTimer) {
      clearTimeout(state.historyTimer);
      state.historyTimer = null;
    }
    if (state.historyIndex >= state.history.length - 1) return;
    state.historyIndex++;
    restoreSnapshot(state.history[state.historyIndex]);
  }

  // =========================================================================
  // 1. テーマ管理（6種類）
  // =========================================================================
  const VALID_THEMES = ["dark", "light", "midnight", "paper", "forest", "sunset"];

  function getCurrentTheme() {
    const t = document.documentElement.getAttribute("data-theme");
    return VALID_THEMES.indexOf(t) !== -1 ? t : "dark";
  }

  function applyTheme(theme) {
    const safeTheme = VALID_THEMES.indexOf(theme) !== -1 ? theme : "dark";
    document.documentElement.setAttribute("data-theme", safeTheme);
    if (els.selTheme) els.selTheme.value = safeTheme;
    try {
      localStorage.setItem("wavelab_grapher_theme", safeTheme);
    } catch (_) {}
    renderGraph();
  }

  function initTheme() {
    let saved = "dark";
    try {
      saved = localStorage.getItem("wavelab_grapher_theme") || "dark";
    } catch (_) {}
    applyTheme(saved);
  }

  // =========================================================================
  // 2. 数式アイテムの作成・追加・削除・コンパイル
  // =========================================================================
  function nextColor() {
    const c = TRACE_COLORS[state.colorCursor % TRACE_COLORS.length];
    state.colorCursor++;
    return c;
  }

  function createItemData(opts) {
    const o = opts || {};
    return {
      id: state.nextId++,
      raw: o.raw !== undefined ? o.raw : "",
      visible: o.visible !== undefined ? o.visible : true,
      color: o.color || nextColor(),
      lineStyle: o.lineStyle || "solid",
      lineWidth: o.lineWidth || 2.5,
      label: o.label || "",
      tMinStr: o.tMinStr || "0",
      tMaxStr: o.tMaxStr || "2*pi",
      tMin: 0,
      tMax: 2 * Math.PI,
      drawerOpen: false,

      // スライダー用プロパティ
      sliderMin: o.sliderMin !== undefined ? o.sliderMin : -5,
      sliderMax: o.sliderMax !== undefined ? o.sliderMax : 5,
      sliderStep: o.sliderStep !== undefined ? o.sliderStep : 0.05,
      isPlaying: false,
      playDir: 1,

      // コンパイル後フィールド
      parsed: null,
      error: null
    };
  }

  function addExpressionRow(opts, insertAfterId, shouldFocus) {
    const item = createItemData(opts);
    if (insertAfterId) {
      const idx = state.items.findIndex(function (it) { return it.id === insertAfterId; });
      if (idx !== -1) state.items.splice(idx + 1, 0, item);
      else state.items.push(item);
    } else {
      state.items.push(item);
    }
    rebuildExprListOrder();
    compileAllAndRender();
    pushHistory(true);

    if (shouldFocus !== false) {
      const dom = state.cardDomMap.get(item.id);
      if (dom && dom.editor) {
        dom.editor.focus();
        state.activeEditor = dom.editor;
      }
    }
    return item;
  }

  function removeExpressionRow(id) {
    const idx = state.items.findIndex(function (it) { return it.id === id; });
    if (idx === -1) return;
    state.items.splice(idx, 1);
    const dom = state.cardDomMap.get(id);
    if (dom && dom.card.parentNode) {
      dom.card.parentNode.removeChild(dom.card);
    }
    state.cardDomMap.delete(id);

    if (state.items.length === 0) {
      addExpressionRow({ raw: "" }, null, true);
      return;
    }
    rebuildExprListOrder();
    compileAllAndRender();
    pushHistory(true);
  }

  function duplicateExpressionRow(id) {
    const src = state.items.find(function (it) { return it.id === id; });
    if (!src) return;
    addExpressionRow(
      {
        raw: src.raw,
        color: nextColor(),
        lineStyle: src.lineStyle,
        lineWidth: src.lineWidth,
        label: src.label ? src.label + " (複製)" : "",
        tMinStr: src.tMinStr,
        tMaxStr: src.tMaxStr,
        sliderMin: src.sliderMin,
        sliderMax: src.sliderMax,
        sliderStep: src.sliderStep
      },
      id,
      true
    );
  }

  /**
   * 数式カードの並び替え（上下移動ボタン・ドラッグ＆ドロップ共通）
   */
  function moveExpressionByOffset(id, delta) {
    const idx = state.items.findIndex(function (it) { return it.id === id; });
    if (idx === -1) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= state.items.length) return;
    const moved = state.items.splice(idx, 1)[0];
    state.items.splice(targetIdx, 0, moved);
    rebuildExprListOrder();
    renderGraph();
    pushHistory(true);
  }

  function reorderExpressionToTarget(draggedId, targetId, insertAfter) {
    if (draggedId === targetId) return;
    const fromIdx = state.items.findIndex(function (it) { return it.id === draggedId; });
    if (fromIdx === -1) return;
    const moved = state.items.splice(fromIdx, 1)[0];
    const toIdx = state.items.findIndex(function (it) { return it.id === targetId; });
    if (toIdx === -1) {
      state.items.push(moved);
    } else {
      state.items.splice(insertAfter ? toIdx + 1 : toIdx, 0, moved);
    }
    rebuildExprListOrder();
    renderGraph();
    pushHistory(true);
  }

  /**
   * 既存DOMとフォーカス（日本語IME入力状態など）を壊さずにカード順序と番号を更新
   */
  function rebuildExprListOrder() {
    const total = state.items.length;
    state.items.forEach(function (item, idx) {
      let dom = state.cardDomMap.get(item.id);
      if (!dom) {
        dom = buildExprCardDom(item);
        state.cardDomMap.set(item.id, dom);
      }
      dom.indexEl.textContent = String(idx + 1);
      if (dom.btnMoveUp) dom.btnMoveUp.disabled = idx === 0;
      if (dom.btnMoveDown) dom.btnMoveDown.disabled = idx === total - 1;
      els.exprList.appendChild(dom.card);
    });
  }

  function buildExprCardDom(item) {
    const card = document.createElement("div");
    card.className = "expr-card";

    // 左ガター（ドラッグハンドル・行番号・色/表示切替ドット・上下移動ボタン）
    const gutter = document.createElement("div");
    gutter.className = "expr-gutter";

    const dragHandle = document.createElement("span");
    dragHandle.className = "drag-handle";
    dragHandle.textContent = "⋮⋮";
    dragHandle.title = "ドラッグして順番を変更";
    dragHandle.setAttribute("draggable", "true");

    dragHandle.addEventListener("dragstart", function (e) {
      state.dragItemId = item.id;
      card.classList.add("is-dragging");
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(item.id));
      }
    });
    dragHandle.addEventListener("dragend", function () {
      state.dragItemId = null;
      card.classList.remove("is-dragging");
      state.cardDomMap.forEach(function (d) {
        d.card.classList.remove("drag-over-top", "drag-over-bottom");
      });
    });

    card.addEventListener("dragover", function (e) {
      if (state.dragItemId === null || state.dragItemId === item.id) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
      const rect = card.getBoundingClientRect();
      const isAfter = e.clientY > rect.top + rect.height / 2;
      card.classList.toggle("drag-over-top", !isAfter);
      card.classList.toggle("drag-over-bottom", isAfter);
    });
    card.addEventListener("dragleave", function () {
      card.classList.remove("drag-over-top", "drag-over-bottom");
    });
    card.addEventListener("drop", function (e) {
      if (state.dragItemId === null || state.dragItemId === item.id) return;
      e.preventDefault();
      const rect = card.getBoundingClientRect();
      const isAfter = e.clientY > rect.top + rect.height / 2;
      card.classList.remove("drag-over-top", "drag-over-bottom");
      const draggedId = state.dragItemId;
      state.dragItemId = null;
      reorderExpressionToTarget(draggedId, item.id, isAfter);
    });

    const indexEl = document.createElement("span");
    indexEl.className = "expr-index";

    const colorBtn = document.createElement("button");
    colorBtn.type = "button";
    colorBtn.className = "color-toggle-btn";
    colorBtn.title = "クリックで表示／非表示を切替";
    colorBtn.addEventListener("click", function () {
      item.visible = !item.visible;
      updateCardStatusUI(item);
      renderGraph();
    });

    const reorderBtns = document.createElement("div");
    reorderBtns.className = "reorder-btns";

    const btnMoveUp = document.createElement("button");
    btnMoveUp.type = "button";
    btnMoveUp.className = "reorder-btn";
    btnMoveUp.title = "1つ上へ移動";
    btnMoveUp.textContent = "▲";
    btnMoveUp.addEventListener("click", function () {
      moveExpressionByOffset(item.id, -1);
    });

    const btnMoveDown = document.createElement("button");
    btnMoveDown.type = "button";
    btnMoveDown.className = "reorder-btn";
    btnMoveDown.title = "1つ下へ移動";
    btnMoveDown.textContent = "▼";
    btnMoveDown.addEventListener("click", function () {
      moveExpressionByOffset(item.id, 1);
    });

    reorderBtns.appendChild(btnMoveUp);
    reorderBtns.appendChild(btnMoveDown);

    gutter.appendChild(dragHandle);
    gutter.appendChild(indexEl);
    gutter.appendChild(colorBtn);
    gutter.appendChild(reorderBtns);

    // メイン入力カラム
    const main = document.createElement("div");
    main.className = "expr-main";

    const inputRow = document.createElement("div");
    inputRow.className = "expr-input-row";

    // 数式プレビュー行（自動LaTeX表示・指数モード表示バッジ・種別バッジ）
    const previewRow = document.createElement("div");
    previewRow.className = "expr-preview-row";

    const katexBox = document.createElement("div");
    katexBox.className = "expr-katex-preview";

    const rightTags = document.createElement("div");
    rightTags.style.display = "flex";
    rightTags.style.alignItems = "center";
    rightTags.style.gap = "5px";

    const quickCalcActions = document.createElement("div");
    quickCalcActions.className = "quick-calc-actions hidden";

    const btnQuickDiff = document.createElement("button");
    btnQuickDiff.type = "button";
    btnQuickDiff.className = "quick-calc-btn";
    btnQuickDiff.textContent = "d/dx";
    btnQuickDiff.title = "この関数を微分したグラフをすぐ下の行に追加します";
    btnQuickDiff.addEventListener("click", function () {
      const p = item.parsed;
      if (!p) return;
      let exprStr = "";
      if (p.kind === "func_def") {
        exprStr = "d" + p.fnName + "/d" + p.argName;
      } else {
        let body = item.raw.trim();
        if (/^y\s*=/.test(body)) body = body.replace(/^y\s*=/, "").trim();
        exprStr = "d/dx(" + body + ")";
      }
      addExpressionRow({ raw: exprStr, lineStyle: "dashed" }, item.id, false);
    });

    const btnQuickInt = document.createElement("button");
    btnQuickInt.type = "button";
    btnQuickInt.className = "quick-calc-btn";
    btnQuickInt.textContent = "∫";
    btnQuickInt.title = "この関数の定積分（面積塗りつぶし＋値）をすぐ下の行に追加します";
    btnQuickInt.addEventListener("click", function () {
      const p = item.parsed;
      if (!p) return;
      let targetExpr = "";
      if (p.kind === "func_def") {
        targetExpr = p.fnName + "(" + p.argName + ")";
      } else {
        let body = item.raw.trim();
        if (/^y\s*=/.test(body)) body = body.replace(/^y\s*=/, "").trim();
        targetExpr = body;
      }
      addExpressionRow({ raw: "int(" + targetExpr + ", 0, 2)", color: item.color }, item.id, false);
    });

    quickCalcActions.appendChild(btnQuickDiff);
    quickCalcActions.appendChild(btnQuickInt);

    const supModeBadge = document.createElement("button");
    supModeBadge.type = "button";
    supModeBadge.className = "sup-mode-badge hidden";
    supModeBadge.textContent = "指数モード [→ で戻る]";
    supModeBadge.title = "クリックまたは → キー / Space キーで指数入力を終了して通常の高さに戻ります";

    const typeTag = document.createElement("span");
    typeTag.className = "expr-type-tag hidden";

    rightTags.appendChild(quickCalcActions);
    rightTags.appendChild(supModeBadge);
    rightTags.appendChild(typeTag);

    previewRow.appendChild(katexBox);
    previewRow.appendChild(rightTags);

    const editor = MI.createMathInput({
      value: item.raw,
      placeholder: "数式を入力 (例: sin x, sin(ax), e^x, 1/x)",
      onFocus: function () {
        state.activeEditor = editor;
        state.cardDomMap.forEach(function (d) { d.card.classList.remove("focused"); });
        card.classList.add("focused");
      },
      onModeChange: function (mode) {
        if (mode === "sup") {
          supModeBadge.textContent = "指数モード [→ で戻る]";
          supModeBadge.classList.remove("hidden");
        } else if (mode === "frac-num") {
          supModeBadge.textContent = "分子入力 [↓ で分母]";
          supModeBadge.classList.remove("hidden");
        } else if (mode === "frac-den") {
          supModeBadge.textContent = "分母入力 [→ で戻る]";
          supModeBadge.classList.remove("hidden");
        } else if (mode === "int-lower") {
          supModeBadge.textContent = "積分の下端 [→ で上端]";
          supModeBadge.classList.remove("hidden");
        } else if (mode === "int-upper") {
          supModeBadge.textContent = "積分の上端 [→ で式]";
          supModeBadge.classList.remove("hidden");
        } else if (mode === "int-body") {
          supModeBadge.textContent = "被積分関数 [→ で戻る]";
          supModeBadge.classList.remove("hidden");
        } else {
          supModeBadge.classList.add("hidden");
        }
      },
      onInput: function (serialized) {
        item.raw = serialized;
        state.pinnedPoints = [];
        compileAllAndRender();
        pushHistory(false);
      },
      onEnter: function () {
        addExpressionRow({ raw: "" }, item.id, true);
      },
      onEmptyBackspace: function () {
        if (state.items.length <= 1) return;
        const idx = state.items.findIndex(function (it) { return it.id === item.id; });
        const prevItem = state.items[Math.max(0, idx - 1)];
        removeExpressionRow(item.id);
        if (prevItem) {
          const prevDom = state.cardDomMap.get(prevItem.id);
          if (prevDom && prevDom.editor) prevDom.editor.focus();
        }
      }
    });

    supModeBadge.addEventListener("mousedown", function (e) {
      e.preventDefault();
    });
    supModeBadge.addEventListener("click", function () {
      editor.exitSubBlock();
    });

    const actions = document.createElement("div");
    actions.className = "expr-card-actions";

    const styleBtn = document.createElement("button");
    styleBtn.type = "button";
    styleBtn.className = "icon-action-btn";
    styleBtn.title = "色・線種・太さ・凡例名の設定";
    styleBtn.textContent = "⚙";
    styleBtn.addEventListener("click", function () {
      item.drawerOpen = !item.drawerOpen;
      drawer.classList.toggle("hidden", !item.drawerOpen);
    });

    const dupBtn = document.createElement("button");
    dupBtn.type = "button";
    dupBtn.className = "icon-action-btn";
    dupBtn.title = "この数式を複製";
    dupBtn.textContent = "⧉";
    dupBtn.addEventListener("click", function () {
      duplicateExpressionRow(item.id);
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "icon-action-btn delete";
    delBtn.title = "削除";
    delBtn.textContent = "×";
    delBtn.addEventListener("click", function () {
      removeExpressionRow(item.id);
    });

    actions.appendChild(styleBtn);
    actions.appendChild(dupBtn);
    actions.appendChild(delBtn);

    inputRow.appendChild(editor.el);
    inputRow.appendChild(actions);

    // エラー表示
    const errorEl = document.createElement("div");
    errorEl.className = "expr-error-text hidden";

    // 未定義パラメータ「＋スライダー追加」バー
    const missingBar = document.createElement("div");
    missingBar.className = "missing-params-bar hidden";

    // 定数スライダー操作ボックス（param_def のとき表示）
    const sliderBox = document.createElement("div");
    sliderBox.className = "slider-controls-box hidden";

    const playRow = document.createElement("div");
    playRow.className = "slider-play-row";

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "play-btn";
    playBtn.title = "パラメータを自動アニメーション変化";
    playBtn.textContent = "▶";
    playBtn.addEventListener("click", function () {
      item.isPlaying = !item.isPlaying;
      playBtn.classList.toggle("playing", item.isPlaying);
      playBtn.textContent = item.isPlaying ? "⏸" : "▶";
      ensureAnimationLoop();
    });

    const sliderRange = document.createElement("input");
    sliderRange.type = "range";
    sliderRange.className = "expr-range";
    sliderRange.min = item.sliderMin;
    sliderRange.max = item.sliderMax;
    sliderRange.step = item.sliderStep;
    sliderRange.addEventListener("input", function () {
      if (!item.parsed || item.parsed.kind !== "param_def") return;
      const v = parseFloat(sliderRange.value);
      if (Number.isFinite(v)) {
        item.raw = item.parsed.paramName + " = " + Number(v.toFixed(4));
        editor.setValue(item.raw);
        compileAllAndRender();
      }
    });

    playRow.appendChild(playBtn);
    playRow.appendChild(sliderRange);

    const boundsRow = document.createElement("div");
    boundsRow.className = "slider-bounds-row";

    const minInp = document.createElement("input");
    minInp.type = "number";
    minInp.className = "bound-input";
    minInp.value = item.sliderMin;
    minInp.title = "スライダー最小値";

    const stepInp = document.createElement("input");
    stepInp.type = "number";
    stepInp.className = "bound-input";
    stepInp.value = item.sliderStep;
    stepInp.step = "any";
    stepInp.title = "ステップ刻み";

    const maxInp = document.createElement("input");
    maxInp.type = "number";
    maxInp.className = "bound-input";
    maxInp.value = item.sliderMax;
    maxInp.title = "スライダー最大値";

    function syncSliderBounds() {
      const mn = parseFloat(minInp.value);
      const mx = parseFloat(maxInp.value);
      const st = parseFloat(stepInp.value);
      if (Number.isFinite(mn)) { item.sliderMin = mn; sliderRange.min = mn; }
      if (Number.isFinite(mx) && mx > item.sliderMin) { item.sliderMax = mx; sliderRange.max = mx; }
      if (Number.isFinite(st) && st > 0) { item.sliderStep = st; sliderRange.step = st; }
    }
    minInp.addEventListener("change", syncSliderBounds);
    maxInp.addEventListener("change", syncSliderBounds);
    stepInp.addEventListener("change", syncSliderBounds);

    boundsRow.appendChild(minInp);
    boundsRow.appendChild(document.createTextNode("≦ 値 (刻み "));
    boundsRow.appendChild(stepInp);
    boundsRow.appendChild(document.createTextNode(") ≦"));
    boundsRow.appendChild(maxInp);

    sliderBox.appendChild(playRow);
    sliderBox.appendChild(boundsRow);

    // スタイル設定ドロワー（色・線種・線幅・カスタム凡例ラベル・t/θ範囲）
    const drawer = document.createElement("div");
    drawer.className = "expr-style-drawer hidden";

    const swatchRow = document.createElement("div");
    swatchRow.className = "color-swatches";
    TRACE_COLORS.forEach(function (col) {
      const sw = document.createElement("button");
      sw.type = "button";
      sw.className = "swatch-btn" + (col === item.color ? " selected" : "");
      sw.style.background = col;
      sw.addEventListener("click", function () {
        item.color = col;
        colorPicker.value = col;
        Array.from(swatchRow.querySelectorAll(".swatch-btn")).forEach(function (b) { b.classList.remove("selected"); });
        sw.classList.add("selected");
        updateCardStatusUI(item);
        renderGraph();
        pushHistory(true);
      });
      swatchRow.appendChild(sw);
    });

    const pickerWrap = document.createElement("label");
    pickerWrap.className = "color-picker-wrap";
    pickerWrap.title = "好きな色を自由に選択";
    pickerWrap.textContent = "自由色:";
    const colorPicker = document.createElement("input");
    colorPicker.type = "color";
    colorPicker.className = "color-picker-input";
    colorPicker.value = item.color;
    colorPicker.addEventListener("input", function () {
      item.color = colorPicker.value;
      Array.from(swatchRow.querySelectorAll(".swatch-btn")).forEach(function (b) { b.classList.remove("selected"); });
      updateCardStatusUI(item);
      renderGraph();
    });
    colorPicker.addEventListener("change", function () {
      pushHistory(true);
    });
    pickerWrap.appendChild(colorPicker);
    swatchRow.appendChild(pickerWrap);

    const lineRow = document.createElement("div");
    lineRow.className = "style-row";
    lineRow.innerHTML = '<span class="style-mini-label">線種:</span>';

    const selStyle = document.createElement("select");
    selStyle.className = "mini-select";
    [
      { v: "solid", t: "実線 ───" },
      { v: "dashed", t: "破線 ─ ─" },
      { v: "dotted", t: "点線 ・・・" }
    ].forEach(function (o) {
      const opt = document.createElement("option");
      opt.value = o.v;
      opt.textContent = o.t;
      if (o.v === item.lineStyle) opt.selected = true;
      selStyle.appendChild(opt);
    });
    selStyle.addEventListener("change", function () {
      item.lineStyle = selStyle.value;
      renderGraph();
    });

    const selWidth = document.createElement("select");
    selWidth.className = "mini-select";
    [
      { v: "1.6", t: "細め (1.6px)" },
      { v: "2.5", t: "標準 (2.5px)" },
      { v: "3.6", t: "太め (3.6px)" }
    ].forEach(function (o) {
      const opt = document.createElement("option");
      opt.value = o.v;
      opt.textContent = o.t;
      if (Math.abs(parseFloat(o.v) - item.lineWidth) < 0.2) opt.selected = true;
      selWidth.appendChild(opt);
    });
    selWidth.addEventListener("change", function () {
      item.lineWidth = parseFloat(selWidth.value);
      renderGraph();
    });

    lineRow.appendChild(selStyle);
    lineRow.appendChild(selWidth);

    const labelRow = document.createElement("div");
    labelRow.className = "style-row";
    labelRow.innerHTML = '<span class="style-mini-label">凡例名:</span>';
    const inpLabel = document.createElement("input");
    inpLabel.type = "text";
    inpLabel.className = "mini-input";
    inpLabel.placeholder = "空欄時は数式をそのまま表示";
    inpLabel.value = item.label;
    inpLabel.addEventListener("input", function () {
      item.label = inpLabel.value;
      renderGraph();
    });
    labelRow.appendChild(inpLabel);

    // 媒介変数 t / 極座標 θ の範囲行
    const paramRangeRow = document.createElement("div");
    paramRangeRow.className = "style-row hidden";
    const paramRangeLbl = document.createElement("span");
    paramRangeLbl.className = "style-mini-label";
    paramRangeLbl.textContent = "t 範囲:";
    const inpTMin = document.createElement("input");
    inpTMin.type = "text";
    inpTMin.className = "mini-input mini-num";
    inpTMin.value = item.tMinStr;
    const inpTMax = document.createElement("input");
    inpTMax.type = "text";
    inpTMax.className = "mini-input mini-num";
    inpTMax.value = item.tMaxStr;

    function updateTRange() {
      item.tMinStr = inpTMin.value;
      item.tMaxStr = inpTMax.value;
      const v0 = MP.parseNumericSetting(item.tMinStr);
      const v1 = MP.parseNumericSetting(item.tMaxStr);
      if (v0 !== null) item.tMin = v0;
      if (v1 !== null) item.tMax = v1;
      renderGraph();
    }
    inpTMin.addEventListener("change", updateTRange);
    inpTMax.addEventListener("change", updateTRange);

    paramRangeRow.appendChild(paramRangeLbl);
    paramRangeRow.appendChild(inpTMin);
    paramRangeRow.appendChild(document.createTextNode("〜"));
    paramRangeRow.appendChild(inpTMax);

    drawer.appendChild(swatchRow);
    drawer.appendChild(lineRow);
    drawer.appendChild(labelRow);
    drawer.appendChild(paramRangeRow);

    // 関数電卓の計算結果表示行（定数式や計算を含むパラメータ定義時に自動表示）
    const calcResultRow = document.createElement("div");
    calcResultRow.className = "calc-result-row hidden";

    const calcResultBadge = document.createElement("button");
    calcResultBadge.type = "button";
    calcResultBadge.className = "calc-result-badge";
    calcResultBadge.title = "クリックして計算結果をコピー";
    calcResultBadge.addEventListener("click", function () {
      const valText = calcResultBadge.dataset.copyVal || "";
      if (valText && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(valText).catch(function () {});
        const orig = calcResultBadge.innerHTML;
        calcResultBadge.textContent = "コピーしました";
        setTimeout(function () { calcResultBadge.innerHTML = orig; }, 900);
      }
    });
    calcResultRow.appendChild(calcResultBadge);

    main.appendChild(inputRow);
    main.appendChild(previewRow);
    main.appendChild(calcResultRow);
    main.appendChild(errorEl);
    main.appendChild(missingBar);
    main.appendChild(sliderBox);
    main.appendChild(drawer);

    card.appendChild(gutter);
    card.appendChild(main);

    return {
      card: card,
      indexEl: indexEl,
      colorBtn: colorBtn,
      btnMoveUp: btnMoveUp,
      btnMoveDown: btnMoveDown,
      editor: editor,
      katexBox: katexBox,
      typeTag: typeTag,
      quickCalcActions: quickCalcActions,
      calcResultRow: calcResultRow,
      calcResultBadge: calcResultBadge,
      errorEl: errorEl,
      missingBar: missingBar,
      sliderBox: sliderBox,
      sliderRange: sliderRange,
      playBtn: playBtn,
      paramRangeRow: paramRangeRow,
      paramRangeLbl: paramRangeLbl
    };
  }

  // =========================================================================
  // 3. 全数式の2パス依存解決コンパイル ＆ カード状態更新
  // =========================================================================
  function compileAllAndRender() {
    // 第1パス: ユーザー定義関数名 f(x)=... および 定義済み定数名 a=... の収集
    const knownFuncs = new Set();
    const knownUserSymbols = new Set();
    const definedParams = new Set();

    for (let i = 0; i < state.items.length; i++) {
      const norm = MP.normalizeInput(state.items[i].raw);
      const fnM = /^([a-zA-Z_][a-zA-Z0-9_]*)\s*\(\s*[a-zA-Z_][a-zA-Z0-9_]*\s*\)\s*=/.exec(norm);
      if (fnM && !Object.prototype.hasOwnProperty.call(MP.BUILTIN_FUNCS, fnM[1])) {
        knownFuncs.add(fnM[1]);
        knownUserSymbols.add(fnM[1]);
        continue;
      }
      const paramM = /^([a-zA-Z_][a-zA-Z0-9_]*)\s*=[^=]/.exec(norm);
      if (paramM) {
        const lhsName = paramM[1];
        if (lhsName !== "x" && lhsName !== "y" && lhsName !== "r" && lhsName !== "xy") {
          definedParams.add(lhsName);
          if (lhsName.length >= 2 && lhsName.indexOf("x") === -1 && lhsName.indexOf("y") === -1) {
            knownUserSymbols.add(lhsName);
          }
        }
      }
    }

    const parseCtx = {
      knownFuncs: knownFuncs,
      knownUserSymbols: knownUserSymbols,
      definedParams: definedParams
    };

    // 第2パス: 各行のASTパース
    for (let i = 0; i < state.items.length; i++) {
      const item = state.items[i];
      try {
        item.parsed = MP.parseStatement(item.raw, parseCtx);
        item.error = null;
        const v0 = MP.parseNumericSetting(item.tMinStr);
        const v1 = MP.parseNumericSetting(item.tMaxStr);
        item.tMin = v0 !== null ? v0 : 0;
        item.tMax = v1 !== null ? v1 : 2 * Math.PI;
      } catch (err) {
        item.parsed = null;
        item.error = err.message;
      }
    }

    // 第3パス: 定数・スライダー環境 paramEnv とユーザー関数テーブル userFuncs の構築
    const paramEnv = {};
    const userFuncs = {};

    // 定数は他の定数を参照できるよう2回パスして解決（例: a=2, b=2*a）
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < state.items.length; i++) {
        const p = state.items[i].parsed;
        if (p && p.kind === "param_def") {
          const val = p.evalConst(paramEnv, userFuncs);
          if (Number.isFinite(val)) {
            paramEnv[p.paramName] = val;
          }
        }
      }
    }

    for (let i = 0; i < state.items.length; i++) {
      const p = state.items[i].parsed;
      if (p && p.kind === "func_def") {
        userFuncs[p.fnName] = p.makeCallable(paramEnv, function () { return userFuncs; });
      }
    }

    state.paramEnv = paramEnv;
    state.userFuncs = userFuncs;

    // 各数式カードUIの部分更新
    for (let i = 0; i < state.items.length; i++) {
      updateCardStatusUI(state.items[i]);
    }

    renderGraph();
  }

  function updateCardStatusUI(item) {
    const dom = state.cardDomMap.get(item.id);
    if (!dom) return;

    const p = item.parsed;
    const isParam = p && p.kind === "param_def";
    const isEmpty = !item.raw.trim();

    // 左端カラードットの状態
    dom.colorBtn.style.color = isParam ? "var(--accent)" : item.color;
    dom.colorBtn.style.background = !isParam && item.visible ? item.color : "transparent";
    dom.colorBtn.classList.toggle("hidden-trace", !item.visible && !isParam);
    dom.colorBtn.style.visibility = isEmpty || isParam ? "hidden" : "visible";

    // エラー表示
    if (item.error) {
      dom.card.classList.add("has-error");
      dom.errorEl.textContent = item.error;
      dom.errorEl.classList.remove("hidden");
      dom.katexBox.innerHTML = "";
      dom.typeTag.classList.add("hidden");
      dom.calcResultRow.classList.add("hidden");
      dom.missingBar.classList.add("hidden");
      dom.sliderBox.classList.add("hidden");
      return;
    }

    dom.card.classList.remove("has-error");
    dom.errorEl.classList.add("hidden");

    if (!p || p.kind === "empty") {
      dom.katexBox.innerHTML = "";
      dom.typeTag.classList.add("hidden");
      dom.calcResultRow.classList.add("hidden");
      dom.missingBar.classList.add("hidden");
      dom.sliderBox.classList.add("hidden");
      return;
    }

    // 関数定義または陽関数ならワンクリック「d/dx」「∫」ボタンを表示
    const showCalcButtons = (p.kind === "func_def" || (p.kind === "explicit_y" && !p.isConstExpr));
    dom.quickCalcActions.classList.toggle("hidden", !showCalcButtons);

    // 種別バッジ
    if (p.typeLabel) {
      dom.typeTag.textContent = p.typeLabel;
      dom.typeTag.classList.remove("hidden");
    } else {
      dom.typeTag.classList.add("hidden");
    }

    // KaTeX 自動プレビュー描画
    if (window.katex && typeof window.katex.render === "function") {
      try {
        window.katex.render(p.latex, dom.katexBox, {
          displayMode: false,
          throwOnError: false
        });
      } catch (_) {
        dom.katexBox.textContent = item.raw;
      }
    } else {
      dom.katexBox.textContent = p.latex
        .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)")
        .replace(/\\sqrt\{([^{}]+)\}/g, "√($1)")
        .replace(/\\left|\\right|\\,|\\;/g, "");
    }

    // 媒介変数 / 極座標 の範囲設定欄表示
    if (p.kind === "parametric" || p.kind === "polar") {
      dom.paramRangeRow.classList.remove("hidden");
      dom.paramRangeLbl.textContent = p.kind === "polar" ? "θ 範囲:" : "t 範囲:";
    } else {
      dom.paramRangeRow.classList.add("hidden");
    }

    // 定数スライダーUI
    if (isParam) {
      dom.sliderBox.classList.remove("hidden");
      const val = state.paramEnv[p.paramName];
      if (Number.isFinite(val)) {
        if (val < item.sliderMin) {
          item.sliderMin = Math.floor(val) - 2;
          dom.sliderRange.min = item.sliderMin;
        }
        if (val > item.sliderMax) {
          item.sliderMax = Math.ceil(val) + 2;
          dom.sliderRange.max = item.sliderMax;
        }
        dom.sliderRange.value = val;
      }
    } else {
      dom.sliderBox.classList.add("hidden");
      item.isPlaying = false;
    }

    // 未定義パラメータの「＋スライダー追加」チップ表示（Desmos風）
    const missing = (p.freeParams || []).filter(function (vName) {
      return !Object.prototype.hasOwnProperty.call(state.paramEnv, vName);
    });

    // 関数電卓モード: 定数式または定数定義の計算結果をリアルタイム表示
    let calcVal = null;
    if (missing.length === 0) {
      if (p.isConstExpr && typeof p.evalConst === "function") {
        calcVal = p.evalConst(state.paramEnv, state.userFuncs);
      } else if (isParam && Number.isFinite(state.paramEnv[p.paramName])) {
        // `a = 1.5` のような純粋な数値リテラルだけの行は重複するので省略し、式を含む場合だけ表示
        if (p.ast && p.ast.kind !== "num" && !(p.ast.kind === "unary" && p.ast.arg.kind === "num")) {
          calcVal = state.paramEnv[p.paramName];
        }
      }
    }
    if (calcVal !== null && Number.isFinite(calcVal)) {
      const formatted = formatCalcResult(calcVal);
      dom.calcResultBadge.dataset.copyVal = formatted;
      dom.calcResultBadge.innerHTML = '<span class="calc-eq-sym">=</span> ' + formatted;
      dom.calcResultRow.classList.remove("hidden");
    } else {
      dom.calcResultRow.classList.add("hidden");
    }

    if (missing.length > 0) {
      dom.missingBar.innerHTML = '<span class="missing-caption">スライダーを追加:</span>';
      missing.forEach(function (vName) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "add-param-chip";
        chip.textContent = "＋ " + vName;
        chip.addEventListener("click", function () {
          addExpressionRow({ raw: vName + " = 1" }, item.id, false);
        });
        dom.missingBar.appendChild(chip);
      });
      if (missing.length >= 2) {
        const allChip = document.createElement("button");
        allChip.type = "button";
        allChip.className = "add-param-chip";
        allChip.textContent = "すべて追加";
        allChip.addEventListener("click", function () {
          let afterId = item.id;
          missing.forEach(function (vName) {
            const added = addExpressionRow({ raw: vName + " = 1" }, afterId, false);
            afterId = added.id;
          });
        });
        dom.missingBar.appendChild(allChip);
      }
      dom.missingBar.classList.remove("hidden");
    } else {
      dom.missingBar.classList.add("hidden");
    }
  }

  // スライダー自動再生アニメーションループ
  function ensureAnimationLoop() {
    if (state.animRafId) return;
    state.animLastTs = performance.now();

    function step(now) {
      const anyPlaying = state.items.some(function (it) {
        return it.isPlaying && it.parsed && it.parsed.kind === "param_def";
      });
      if (!anyPlaying) {
        state.animRafId = null;
        return;
      }

      const dt = Math.min(0.05, (now - state.animLastTs) / 1000);
      state.animLastTs = now;

      state.items.forEach(function (it) {
        if (!it.isPlaying || !it.parsed || it.parsed.kind !== "param_def") return;
        const pName = it.parsed.paramName;
        const curr = Number.isFinite(state.paramEnv[pName]) ? state.paramEnv[pName] : 0;
        const span = it.sliderMax - it.sliderMin;
        let next = curr + it.playDir * (span / 4.5) * dt;
        if (next >= it.sliderMax) {
          next = it.sliderMax;
          it.playDir = -1;
        } else if (next <= it.sliderMin) {
          next = it.sliderMin;
          it.playDir = 1;
        }
        const rounded = it.sliderStep >= 1 ? Math.round(next) : Number(next.toFixed(3));
        it.raw = pName + " = " + rounded;
        const dom = state.cardDomMap.get(it.id);
        if (dom && dom.editor) dom.editor.setValue(it.raw);
      });

      compileAllAndRender();
      state.animRafId = requestAnimationFrame(step);
    }

    state.animRafId = requestAnimationFrame(step);
  }

  // =========================================================================
  // 4. 右パネル設定の読み取り ＆ グラフ描画・PNG/SVGエクスポート
  // =========================================================================
  function readGraphSettings() {
    const xMin = MP.parseNumericSetting(els.inpXMin.value);
    const xMax = MP.parseNumericSetting(els.inpXMax.value);
    const yMin = MP.parseNumericSetting(els.inpYMin.value);
    const yMax = MP.parseNumericSetting(els.inpYMax.value);
    const xStepVal = MP.parseNumericSetting(els.inpXStep.value);
    const yStepVal = MP.parseNumericSetting(els.inpYStep.value);

    return {
      title: els.inpGraphTitle.value,
      subtitle: els.inpGraphSubtitle.value,
      xLabel: els.inpXLabel.value,
      yLabel: els.inpYLabel.value,
      legendPos: els.selLegendPos.value,
      fontSize: parseFloat(els.selFontSize.value) || 13.5,
      axisLabelScale: els.selAxisLabelScale ? parseFloat(els.selAxisLabelScale.value) || 1 : 1,

      xMin: xMin !== null ? xMin : -10,
      xMax: xMax !== null ? xMax : 10,
      yMin: yMin !== null ? yMin : -6,
      yMax: yMax !== null ? yMax : 6,

      xStepRaw: els.inpXStep.value.trim(),
      xStepValue: xStepVal && xStepVal > 0 ? xStepVal : null,
      xMinor: parseInt(els.selXMinor.value, 10) || 1,

      yStepRaw: els.inpYStep.value.trim(),
      yStepValue: yStepVal && yStepVal > 0 ? yStepVal : null,
      yMinor: parseInt(els.selYMinor.value, 10) || 1,

      axisStyle: els.selAxisStyle.value,
      showMajorGrid: els.chkMajorGrid.checked,
      showMinorGrid: els.chkMinorGrid.checked,
      showTickLabels: els.chkTickLabels.checked,
      showFeatures: els.chkFeaturePoints.checked
    };
  }

  function renderGraph() {
    const rect = els.canvasWrap.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;

    const dpr = window.devicePixelRatio || 1;
    els.graphCanvas.width = Math.round(rect.width * dpr);
    els.graphCanvas.height = Math.round(rect.height * dpr);

    const ctx = els.graphCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const settings = readGraphSettings();
    const scene = GR.buildScene({
      width: rect.width,
      height: rect.height,
      settings: settings,
      compiledItems: state.items,
      dataSeries: state.dataSeries,
      paramEnv: state.paramEnv,
      userFuncs: state.userFuncs,
      theme: getCurrentTheme(),
      transparentBg: false
    });

    state.lastScene = scene;
    GR.drawSceneToCanvas(ctx, scene, {
      activeFeature: state.activeFeature,
      curveHover: state.curveHover,
      pinnedPoints: state.pinnedPoints
    });
    scheduleGrapherSave();
  }

  function getExportDimensions() {
    const sizeVal = els.selExportSize.value;
    if (sizeVal === "screen") {
      const r = els.canvasWrap.getBoundingClientRect();
      return { w: Math.max(600, Math.round(r.width)), h: Math.max(420, Math.round(r.height)) };
    }
    const parts = sizeVal.split("x");
    return { w: parseInt(parts[0], 10) || 1200, h: parseInt(parts[1], 10) || 800 };
  }

  function buildExportScene() {
    const dim = getExportDimensions();
    const bgMode = els.selExportBg.value; // "current" | "light" | "transparent"
    const theme = bgMode === "light" || bgMode === "transparent" ? "light" : getCurrentTheme();
    const transparent = bgMode === "transparent" && getCurrentTheme() === "light"
      ? true
      : bgMode === "transparent";

    return GR.buildScene({
      width: dim.w,
      height: dim.h,
      settings: readGraphSettings(),
      compiledItems: state.items,
      dataSeries: state.dataSeries,
      paramEnv: state.paramEnv,
      userFuncs: state.userFuncs,
      theme: bgMode === "transparent" ? getCurrentTheme() : theme,
      transparentBg: transparent
    });
  }

  function getExportFilenameBase() {
    const t = els.inpGraphTitle.value.trim();
    const base = t ? t.replace(/[\\/:*?"<>|\s]+/g, "_") : "wavelab_graph";
    return base;
  }

  function exportAsPng() {
    const scene = buildExportScene();
    const scale = 2; // 2倍高解像度（Retina品質）
    const off = document.createElement("canvas");
    off.width = scene.W * scale;
    off.height = scene.H * scale;
    const ctx = off.getContext("2d");
    ctx.scale(scale, scale);

    GR.drawSceneToCanvas(ctx, scene, {
      pinnedPoints: state.pinnedPoints
    });

    const link = document.createElement("a");
    link.download = getExportFilenameBase() + ".png";
    link.href = off.toDataURL("image/png");
    link.click();
  }

  function exportAsSvg() {
    const scene = buildExportScene();
    const svgXml = GR.renderSceneToSvg(scene, state.pinnedPoints);
    const blob = new Blob([svgXml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = getExportFilenameBase() + ".svg";
    link.href = url;
    link.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  // =========================================================================
  // 5. キャンバス上のマウス操作（パン・ホイールズーム・交点/曲線スナップ・ピン留め）
  // =========================================================================
  function setBoundsInputs(xMin, xMax, yMin, yMax) {
    els.inpXMin.value = Number(xMin.toPrecision(6)).toString();
    els.inpXMax.value = Number(xMax.toPrecision(6)).toString();
    els.inpYMin.value = Number(yMin.toPrecision(6)).toString();
    els.inpYMax.value = Number(yMax.toPrecision(6)).toString();
  }

  function zoomAroundRatio(factorX, factorY, rx, ry) {
    if (!state.lastScene) return;
    const sc = state.lastScene;
    const xc = sc.xMin + rx * (sc.xMax - sc.xMin);
    const yc = sc.yMin + ry * (sc.yMax - sc.yMin);
    const nSpanX = (sc.xMax - sc.xMin) * factorX;
    const nSpanY = (sc.yMax - sc.yMin) * factorY;
    if (nSpanX < 1e-8 || nSpanX > 1e9 || nSpanY < 1e-8 || nSpanY > 1e9) return;

    setBoundsInputs(
      xc - rx * nSpanX,
      xc + (1 - rx) * nSpanX,
      yc - ry * nSpanY,
      yc + (1 - ry) * nSpanY
    );
    renderGraph();
  }

  function applyEqualAspectRatio() {
    if (!state.lastScene) return;
    const sc = state.lastScene;
    const xSpan = sc.xMax - sc.xMin;
    const yCenter = 0.5 * (sc.yMin + sc.yMax);
    const targetYSpan = xSpan * (sc.ph / sc.pw);
    setBoundsInputs(sc.xMin, sc.xMax, yCenter - targetYSpan / 2, yCenter + targetYSpan / 2);
    renderGraph();
  }

  function bindCanvasInteractions() {
    const canvas = els.graphCanvas;

    let activeIntegralDrag = null; // { itemId, boundSide: "a" | "b" }

    function findHitIntegralHandle(sc, mx, my) {
      if (!sc || !sc.integralHandles) return null;
      let best = null;
      let bestD = 20;
      for (let i = 0; i < sc.integralHandles.length; i++) {
        const hd = sc.integralHandles[i];
        const d = Math.hypot(hd.px - mx, hd.py - my);
        if (d < bestD) {
          bestD = d;
          best = hd;
        }
      }
      return best;
    }

    function updateIntegralBoundFromDrag(dragInfo, newVal) {
      const item = state.items.find(function (it) { return it.id === dragInfo.itemId; });
      if (!item) return;
      const m = /^\s*int\s*\((.+)\)\s*$/.exec(item.raw.trim());
      if (!m) return;
      // トップレベルカンマで3分割
      const inner = m[1];
      const parts = [];
      let dP = 0, dB = 0, last = 0;
      for (let i = 0; i < inner.length; i++) {
        const c = inner[i];
        if (c === "(") dP++;
        else if (c === ")") dP--;
        else if (c === "{") dB++;
        else if (c === "}") dB--;
        else if (c === "," && dP === 0 && dB === 0) {
          parts.push(inner.slice(last, i).trim());
          last = i + 1;
        }
      }
      parts.push(inner.slice(last).trim());
      if (parts.length !== 3) return;

      const rounded = Number((Math.round(newVal * 20) / 20).toFixed(2));
      if (dragInfo.boundSide === "a") parts[1] = String(rounded);
      else parts[2] = String(rounded);

      item.raw = "int(" + parts[0] + ", " + parts[1] + ", " + parts[2] + ")";
      const dom = state.cardDomMap.get(item.id);
      if (dom && dom.editor) dom.editor.setValue(item.raw);
      compileAllAndRender();
    }

    canvas.addEventListener("mousedown", function (e) {
      if (e.button !== 0 || !state.lastScene) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hitHandle = findHitIntegralHandle(state.lastScene, mx, my);
      if (hitHandle) {
        activeIntegralDrag = { itemId: hitHandle.itemId, boundSide: hitHandle.boundSide };
        state.dragMoved = true;
        return;
      }
      state.isDragging = true;
      state.dragMoved = false;
      state.dragStartX = mx;
      state.dragStartY = my;
      state.dragStartBounds = {
        xMin: state.lastScene.xMin,
        xMax: state.lastScene.xMax,
        yMin: state.lastScene.yMin,
        yMax: state.lastScene.yMax
      };
    });

    window.addEventListener("mouseup", function () {
      if (activeIntegralDrag) {
        activeIntegralDrag = null;
        pushHistory(true);
      }
      state.isDragging = false;
    });

    canvas.addEventListener("click", function () {
      if (state.dragMoved) return;
      // ホバー中の特徴点または曲線点をクリックでピン留め／解除
      const cand = state.activeFeature || state.curveHover;
      if (!cand) return;

      const existingIdx = state.pinnedPoints.findIndex(function (p) {
        return Math.abs(p.x - cand.x) < 1e-5 && Math.abs(p.y - cand.y) < 1e-5;
      });
      if (existingIdx !== -1) {
        state.pinnedPoints.splice(existingIdx, 1);
      } else {
        state.pinnedPoints.push({
          x: cand.x,
          y: cand.y,
          kind: cand.kind || "",
          color: cand.color
        });
      }
      renderGraph();
    });

    canvas.addEventListener("mousemove", function (e) {
      const sc = state.lastScene;
      if (!sc) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      // 積分範囲つまみのドラッグ
      if (activeIntegralDrag) {
        updateIntegralBoundFromDrag(activeIntegralDrag, sc.unmapX(mx));
        return;
      }

      // ドラッグによるパン移動
      if (state.isDragging && state.dragStartBounds) {
        const dxPx = mx - state.dragStartX;
        const dyPx = my - state.dragStartY;
        if (Math.abs(dxPx) > 3 || Math.abs(dyPx) > 3) state.dragMoved = true;

        const b = state.dragStartBounds;
        const shiftX = (-dxPx / sc.pw) * (b.xMax - b.xMin);
        const shiftY = (dyPx / sc.ph) * (b.yMax - b.yMin);
        setBoundsInputs(b.xMin + shiftX, b.xMax + shiftX, b.yMin + shiftY, b.yMax + shiftY);
        els.hoverTooltip.classList.add("hidden");
        renderGraph();
        return;
      }

      if (mx < sc.px0 || mx > sc.px0 + sc.pw || my < sc.py0 || my > sc.py0 + sc.ph) {
        els.cursorCoords.textContent = "x: — , y: —";
        els.hoverTooltip.classList.add("hidden");
        if (state.activeFeature || state.curveHover) {
          state.activeFeature = null;
          state.curveHover = null;
          renderGraph();
        }
        return;
      }

      const xVal = sc.unmapX(mx);
      const yVal = sc.unmapY(my);
      els.cursorCoords.textContent = "x: " + GR.fmtCoord(xVal) + " , y: " + GR.fmtCoord(yVal);

      // 1) 特徴点（交点・極値・切片）へのスナップ判定 (半径14px以内)
      let bestFeat = null;
      let bestDist = 14;
      for (let i = 0; i < sc.featurePoints.length; i++) {
        const fp = sc.featurePoints[i];
        const d = Math.hypot(fp.px - mx, fp.py - my);
        if (d < bestDist) {
          bestDist = d;
          bestFeat = fp;
        }
      }

      state.activeFeature = bestFeat;
      state.curveHover = null;

      if (bestFeat) {
        showHoverTooltip(
          bestFeat.px,
          bestFeat.py,
          "<strong>" + bestFeat.kind + "</strong> (" + GR.fmtCoord(bestFeat.x) + ", " + GR.fmtCoord(bestFeat.y) + ")"
        );
        renderGraph();
        return;
      }

      // 2) 陽関数曲線上への近接トレース判定 (縦距離14px以内)
      let bestCurveHit = null;
      let bestCurveDist = 14;
      for (let c = 0; c < sc.explicitCurves.length; c++) {
        const cv = sc.explicitCurves[c];
        const cyVal = cv.parsed.evalY(xVal, state.paramEnv, state.userFuncs);
        if (!Number.isFinite(cyVal)) continue;
        const cyPx = sc.mapY(cyVal);
        const dist = Math.abs(cyPx - my);
        if (dist < bestCurveDist && cyPx >= sc.py0 && cyPx <= sc.py0 + sc.ph) {
          bestCurveDist = dist;
          bestCurveHit = {
            x: xVal,
            y: cyVal,
            px: mx,
            py: cyPx,
            color: cv.item.color
          };
        }
      }

      if (bestCurveHit) {
        state.curveHover = bestCurveHit;
        showHoverTooltip(
          bestCurveHit.px,
          bestCurveHit.py,
          "(" + GR.fmtCoord(bestCurveHit.x) + ", " + GR.fmtCoord(bestCurveHit.y) + ")"
        );
      } else {
        els.hoverTooltip.classList.add("hidden");
      }

      renderGraph();
    });

    canvas.addEventListener("mouseleave", function () {
      els.hoverTooltip.classList.add("hidden");
      state.activeFeature = null;
      state.curveHover = null;
      renderGraph();
    });

    canvas.addEventListener(
      "wheel",
      function (e) {
        const sc = state.lastScene;
        if (!sc) return;
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;

        const rx = Math.max(0, Math.min(1, (mx - sc.px0) / sc.pw));
        const ry = Math.max(0, Math.min(1, (sc.py0 + sc.ph - my) / sc.ph));
        const f = e.deltaY > 0 ? 1.14 : 0.875;

        // 軸の上でのホイール操作、または Shift/Alt 押下時はその軸のみ拡大縮小
        const axisHit = detectAxisHit(sc, mx, my);
        let fx = e.altKey ? 1 : f;
        let fy = e.shiftKey ? 1 : f;
        if (!e.altKey && !e.shiftKey) {
          if (axisHit === "x") fy = 1;
          else if (axisHit === "y") fx = 1;
        }
        zoomAroundRatio(fx, fy, rx, ry);
      },
      { passive: false }
    );

    // 座標が X軸 / Y軸 の近くにあるかを判定（軸ロック拡大縮小用）
    function detectAxisHit(sc, px, py) {
      const distXAxis = Math.abs(py - sc.xAxisPy);
      const distYAxis = Math.abs(px - sc.yAxisPx);
      const threshold = 32;
      if (distXAxis <= threshold && distYAxis <= threshold) return "both";
      if (distXAxis <= threshold) return "x";
      if (distYAxis <= threshold) return "y";
      return "both";
    }

    // iPhone / iPad Safari 用タッチ操作（1本指パン ＆ タップで交点ピン留め ＆ 2本指ピンチズーム）
    let touchMode = null; // "pan" | "pinch" | null
    let pinchAxis = "both"; // "both" | "x" | "y"
    let touchStartX = 0;
    let touchStartY = 0;
    let touchMoved = false;
    let touchStartDist = 0;
    let touchStartBounds = null;
    let touchMidRatio = { rx: 0.5, ry: 0.5 };

    function getTouchDist(t0, t1) {
      return Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    }

    function togglePinAtScreenPos(mx, my) {
      const sc = state.lastScene;
      if (!sc) return;
      // 特徴点（交点・極値・切片）優先スナップ（指タップ用にやや広め 22px）
      let best = null;
      let bestDist = 22;
      for (let i = 0; i < sc.featurePoints.length; i++) {
        const fp = sc.featurePoints[i];
        const d = Math.hypot(fp.px - mx, fp.py - my);
        if (d < bestDist) {
          bestDist = d;
          best = fp;
        }
      }
      // 特徴点が近くになければ陽関数曲線上の点をスナップ
      if (!best && mx >= sc.px0 && mx <= sc.px0 + sc.pw) {
        const xVal = sc.unmapX(mx);
        let bestCurveDist = 18;
        for (let c = 0; c < sc.explicitCurves.length; c++) {
          const cv = sc.explicitCurves[c];
          const cyVal = cv.parsed.evalY(xVal, state.paramEnv, state.userFuncs);
          if (!Number.isFinite(cyVal)) continue;
          const cyPx = sc.mapY(cyVal);
          const dist = Math.abs(cyPx - my);
          if (dist < bestCurveDist && cyPx >= sc.py0 && cyPx <= sc.py0 + sc.ph) {
            bestCurveDist = dist;
            best = { x: xVal, y: cyVal, kind: "", color: cv.item.color };
          }
        }
      }
      if (!best) return;
      const existingIdx = state.pinnedPoints.findIndex(function (p) {
        return Math.abs(p.x - best.x) < 1e-4 && Math.abs(p.y - best.y) < 1e-4;
      });
      if (existingIdx !== -1) {
        state.pinnedPoints.splice(existingIdx, 1);
      } else {
        state.pinnedPoints.push({ x: best.x, y: best.y, kind: best.kind || "", color: best.color });
      }
      renderGraph();
    }

    canvas.addEventListener(
      "touchstart",
      function (e) {
        const sc = state.lastScene;
        if (!sc) return;
        const rect = canvas.getBoundingClientRect();
        touchStartBounds = {
          xMin: sc.xMin,
          xMax: sc.xMax,
          yMin: sc.yMin,
          yMax: sc.yMax
        };
        if (e.touches.length === 1) {
          const tx = e.touches[0].clientX - rect.left;
          const ty = e.touches[0].clientY - rect.top;
          const hitHandle = findHitIntegralHandle(sc, tx, ty);
          if (hitHandle) {
            activeIntegralDrag = { itemId: hitHandle.itemId, boundSide: hitHandle.boundSide };
            touchMode = "integral";
            touchMoved = true;
            return;
          }
          touchMode = "pan";
          touchMoved = false;
          touchStartX = tx;
          touchStartY = ty;
        } else if (e.touches.length === 2) {
          touchMode = "pinch";
          touchMoved = true;
          touchStartDist = Math.max(10, getTouchDist(e.touches[0], e.touches[1]));
          const midX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5 - rect.left;
          const midY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5 - rect.top;
          pinchAxis = detectAxisHit(sc, midX, midY);
          touchMidRatio = {
            rx: Math.max(0, Math.min(1, (midX - sc.px0) / sc.pw)),
            ry: Math.max(0, Math.min(1, (sc.py0 + sc.ph - midY) / sc.ph))
          };
        }
      },
      { passive: true }
    );

    canvas.addEventListener(
      "touchmove",
      function (e) {
        const sc = state.lastScene;
        if (!sc || !touchStartBounds) return;
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const b = touchStartBounds;

        if (touchMode === "integral" && activeIntegralDrag && e.touches.length === 1) {
          const mx = e.touches[0].clientX - rect.left;
          updateIntegralBoundFromDrag(activeIntegralDrag, sc.unmapX(mx));
          return;
        }
        if (touchMode === "pan" && e.touches.length === 1) {
          const mx = e.touches[0].clientX - rect.left;
          const my = e.touches[0].clientY - rect.top;
          if (Math.hypot(mx - touchStartX, my - touchStartY) > 7) {
            touchMoved = true;
          }
          if (!touchMoved) return;
          const shiftX = (-(mx - touchStartX) / sc.pw) * (b.xMax - b.xMin);
          const shiftY = ((my - touchStartY) / sc.ph) * (b.yMax - b.yMin);
          setBoundsInputs(b.xMin + shiftX, b.xMax + shiftX, b.yMin + shiftY, b.yMax + shiftY);
          renderGraph();
        } else if (touchMode === "pinch" && e.touches.length === 2) {
          touchMoved = true;
          const dist = Math.max(10, getTouchDist(e.touches[0], e.touches[1]));
          const factor = touchStartDist / dist;
          const factorX = pinchAxis === "y" ? 1 : factor;
          const factorY = pinchAxis === "x" ? 1 : factor;
          const xSpan = (b.xMax - b.xMin) * factorX;
          const ySpan = (b.yMax - b.yMin) * factorY;
          if (xSpan < 1e-8 || xSpan > 1e9 || ySpan < 1e-8 || ySpan > 1e9) return;
          const xc = b.xMin + touchMidRatio.rx * (b.xMax - b.xMin);
          const yc = b.yMin + touchMidRatio.ry * (b.yMax - b.yMin);
          setBoundsInputs(
            xc - touchMidRatio.rx * xSpan,
            xc + (1 - touchMidRatio.rx) * xSpan,
            yc - touchMidRatio.ry * ySpan,
            yc + (1 - touchMidRatio.ry) * ySpan
          );
          renderGraph();
        }
      },
      { passive: false }
    );

    canvas.addEventListener("touchend", function (e) {
      if (e.touches.length === 0) {
        if (touchMode === "integral" && activeIntegralDrag) {
          activeIntegralDrag = null;
          pushHistory(true);
        } else if (touchMode === "pan" && !touchMoved) {
          togglePinAtScreenPos(touchStartX, touchStartY);
        }
        touchMode = null;
        touchStartBounds = null;
      }
    });
  }

  function showHoverTooltip(px, py, html) {
    els.hoverTooltip.innerHTML = html;
    els.hoverTooltip.classList.remove("hidden");
    const left = Math.min(els.canvasWrap.clientWidth - 180, Math.max(8, px + 12));
    const top = Math.max(8, py - 34);
    els.hoverTooltip.style.left = left + "px";
    els.hoverTooltip.style.top = top + "px";
  }

  // =========================================================================
  // 6. かんたん数式入力パレット ＆ サンプルメニュー構築
  // =========================================================================
  function formatCalcResult(v) {
    if (!Number.isFinite(v)) return "未定義";
    if (Math.abs(v) < 1e-12) return "0";
    const av = Math.abs(v);
    if (av >= 1e10 || av < 1e-6) {
      return v.toExponential(6).replace(/\.?0+e/, "e");
    }
    return Number(v.toPrecision(10)).toString();
  }

  function renderKeypadTab(tabName) {
    state.activeKeypadTab = tabName;
    const btns = KEYPAD_TABS[tabName] || [];
    els.keypadBody.innerHTML = "";
    els.keypadBody.classList.toggle("alpha-grid", tabName === "alpha");
    els.keypadBody.classList.toggle("desmos-grid", tabName === "basic");

    document.querySelectorAll(".keypad-tab").forEach(function (tb) {
      tb.classList.toggle("active", tb.dataset.kpTab === tabName);
    });

    btns.forEach(function (b) {
      if (b.spacer) {
        const sp = document.createElement("div");
        sp.className = "kp-spacer";
        els.keypadBody.appendChild(sp);
        return;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kp-btn" + (b.span2 ? " span-2" : "") + (b.cls ? " " + b.cls : "");
      btn.textContent = b.label;
      if (b.title) btn.title = b.title;

      btn.addEventListener("mousedown", function (e) {
        e.preventDefault();
      });
      btn.addEventListener("click", function () {
        if (b.switchTab) {
          renderKeypadTab(b.switchTab);
        } else if (b.action) {
          runEditorAction(b.action);
        } else {
          insertIntoActiveInput(b.insert, b.back || 0);
        }
      });
      els.keypadBody.appendChild(btn);
    });
  }

  function runEditorAction(action) {
    let targetEditor = state.activeEditor;
    if (!targetEditor || !document.body.contains(targetEditor.el)) {
      const firstItem = state.items[0];
      const dom = firstItem ? state.cardDomMap.get(firstItem.id) : null;
      if (!dom || !dom.editor) return;
      targetEditor = dom.editor;
    }
    if (action === "backspace") targetEditor.backspace();
    else if (action === "left") targetEditor.moveLeft();
    else if (action === "right") targetEditor.moveRight();
    else if (action === "space") targetEditor.pressSpace();
    else if (action === "enter") targetEditor.triggerEnter();
  }

  function insertIntoActiveInput(text, cursorBack) {
    let targetEditor = state.activeEditor;
    if (!targetEditor || !document.body.contains(targetEditor.el)) {
      const firstItem = state.items[0];
      const dom = firstItem ? state.cardDomMap.get(firstItem.id) : null;
      if (!dom || !dom.editor) return;
      targetEditor = dom.editor;
    }
    targetEditor.insertSnippet(text, cursorBack || 0);
  }

  function buildSampleMenu() {
    const categories = (window.SampleCatalog && window.SampleCatalog.categories) || [];
    els.sampleDropdown.innerHTML = "";

    const searchBox = document.createElement("div");
    searchBox.className = "sample-search-box";
    const searchInp = document.createElement("input");
    searchInp.type = "text";
    searchInp.className = "sample-search-input";
    searchInp.placeholder = "サンプルを検索（例: フーリエ, RLC, テイラー）";
    searchInp.addEventListener("click", function (e) { e.stopPropagation(); });
    searchBox.appendChild(searchInp);
    els.sampleDropdown.appendChild(searchBox);

    const listWrap = document.createElement("div");
    els.sampleDropdown.appendChild(listWrap);

    function renderList(filterText) {
      listWrap.innerHTML = "";
      const q = (filterText || "").trim().toLowerCase();

      categories.forEach(function (cat, catIdx) {
        const matchedSamples = q
          ? cat.samples.filter(function (s) {
              return (
                s.title.toLowerCase().indexOf(q) !== -1 ||
                (s.desc && s.desc.toLowerCase().indexOf(q) !== -1) ||
                cat.name.toLowerCase().indexOf(q) !== -1
              );
            })
          : cat.samples;

        if (matchedSamples.length === 0) return;

        const grp = document.createElement("div");
        grp.className = "sample-cat-group";

        const catBtn = document.createElement("button");
        catBtn.type = "button";
        catBtn.className = "sample-cat-btn";
        catBtn.innerHTML =
          "<span>" + cat.name + '</span><span class="sample-cat-count">' + matchedSamples.length + "件</span>";

        const subList = document.createElement("div");
        subList.className = "sample-cat-list" + (!q && catIdx > 0 ? " hidden" : "");

        catBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          subList.classList.toggle("hidden");
        });

        matchedSamples.forEach(function (smp) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "sample-item";
          btn.innerHTML =
            '<span class="sample-item-title">' +
            smp.title +
            '</span><span class="sample-item-desc">' +
            (smp.desc || "") +
            "</span>";
          btn.addEventListener("click", function () {
            loadSample(smp);
            els.sampleDropdown.classList.add("hidden");
          });
          subList.appendChild(btn);
        });

        grp.appendChild(catBtn);
        grp.appendChild(subList);
        listWrap.appendChild(grp);
      });
    }

    searchInp.addEventListener("input", function () {
      renderList(searchInp.value);
    });

    renderList("");
  }

  function loadSample(smp) {
    // 既存カードDOMクリア
    state.items = [];
    state.cardDomMap.clear();
    els.exprList.innerHTML = "";
    state.pinnedPoints = [];
    state.colorCursor = 0;

    // 設定反映
    const st = smp.settings || {};
    els.inpGraphTitle.value = st.title || "";
    els.inpGraphSubtitle.value = st.subtitle || "";
    els.inpXLabel.value = st.xLabel !== undefined ? st.xLabel : "x";
    els.inpYLabel.value = st.yLabel !== undefined ? st.yLabel : "y";
    els.inpXMin.value = st.xMin || "-10";
    els.inpXMax.value = st.xMax || "10";
    els.inpYMin.value = st.yMin || "-6";
    els.inpYMax.value = st.yMax || "6";
    els.inpXStep.value = st.xStep || "";
    els.inpYStep.value = st.yStep || "";
    if (st.axisStyle) els.selAxisStyle.value = st.axisStyle;
    if (st.legendPos) els.selLegendPos.value = st.legendPos;

    (smp.items || []).forEach(function (itDef) {
      const item = createItemData(itDef);
      state.items.push(item);
    });

    rebuildExprListOrder();
    compileAllAndRender();
    pushHistory(true);
  }

  // =========================================================================
  // 7. グローバルUIイベント登録
  // =========================================================================
  function bindUIEvents() {
    els.selTheme.addEventListener("change", function () {
      applyTheme(els.selTheme.value);
    });

    // Undo / Redo ボタン（PCトップバー ＆ 数式ツールバー共通）
    [els.btnUndo, els.btnExprUndo].forEach(function (b) {
      if (b) b.addEventListener("click", performUndo);
    });
    [els.btnRedo, els.btnExprRedo].forEach(function (b) {
      if (b) b.addEventListener("click", performRedo);
    });

    // グローバル Ctrl+Z / Ctrl+Y (Cmd+Z / Cmd+Shift+Z) ショートカット
    document.addEventListener("keydown", function (e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      // 通常のテキスト設定欄（タイトル入力など）ではブラウザ標準のUndoを使う
      const activeTag = document.activeElement ? document.activeElement.tagName : "";
      const isSettingsTextInput =
        (activeTag === "INPUT" || activeTag === "TEXTAREA") &&
        !document.activeElement.classList.contains("math-proxy-input");
      if (isSettingsTextInput) return;

      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        performUndo();
      } else if (key === "y" || (key === "z" && e.shiftKey)) {
        e.preventDefault();
        performRedo();
      }
    });

    // スマホ用「グラフ・軸・保存設定」別タブオーバーレイ開閉
    function openMobileSettings() {
      els.settingsPanel.classList.add("mobile-settings-open");
    }
    function closeMobileSettings() {
      els.settingsPanel.classList.remove("mobile-settings-open");
      setTimeout(renderGraph, 15);
    }
    if (els.btnMobileToolbarSettings) {
      els.btnMobileToolbarSettings.addEventListener("click", openMobileSettings);
    }
    if (els.btnFloatSettings) {
      els.btnFloatSettings.addEventListener("click", openMobileSettings);
    }
    if (els.btnCloseSettingsTab) {
      els.btnCloseSettingsTab.addEventListener("click", closeMobileSettings);
    }

    // 交点・極値・切片の常時表示 ON/OFF ボタン（右パネルのチェックボックスと同期）
    function syncFeatureToggleBtn() {
      if (!els.btnToggleFeatures) return;
      const on = els.chkFeaturePoints.checked;
      els.btnToggleFeatures.classList.toggle("active", on);
      els.btnToggleFeatures.setAttribute("aria-pressed", on ? "true" : "false");
    }
    if (els.btnToggleFeatures) {
      els.btnToggleFeatures.addEventListener("click", function () {
        els.chkFeaturePoints.checked = !els.chkFeaturePoints.checked;
        syncFeatureToggleBtn();
        renderGraph();
      });
    }
    els.chkFeaturePoints.addEventListener("change", syncFeatureToggleBtn);
    syncFeatureToggleBtn();

    // スマホ用「数式欄を折りたたんでグラフを広く表示」切替
    if (els.btnCollapseDrawer) {
      els.btnCollapseDrawer.addEventListener("click", function () {
        els.workspace.classList.toggle("drawer-collapsed");
        setTimeout(renderGraph, 15);
      });
    }

    // スマホ用「グラフ領域と数式欄の境界」上下ドラッグリサイズ
    if (els.mobileSplitHandle && els.graphStage) {
      let splitDragging = false;
      let splitStartY = 0;
      let splitStartH = 0;

      function applySplitHeight(clientY) {
        const wsRect = els.workspace.getBoundingClientRect();
        const minGraphH = 130;
        const maxGraphH = Math.max(minGraphH, wsRect.height - 130);
        const nextH = Math.max(minGraphH, Math.min(maxGraphH, splitStartH + (clientY - splitStartY)));
        els.graphStage.style.flex = "0 0 " + Math.round(nextH) + "px";
        renderGraph();
      }

      els.mobileSplitHandle.addEventListener(
        "touchstart",
        function (e) {
          if (e.touches.length !== 1) return;
          els.workspace.classList.remove("drawer-collapsed");
          splitDragging = true;
          splitStartY = e.touches[0].clientY;
          splitStartH = els.graphStage.getBoundingClientRect().height;
        },
        { passive: true }
      );
      window.addEventListener(
        "touchmove",
        function (e) {
          if (!splitDragging || e.touches.length !== 1) return;
          e.preventDefault();
          applySplitHeight(e.touches[0].clientY);
        },
        { passive: false }
      );
      window.addEventListener("touchend", function () {
        splitDragging = false;
      });

      els.mobileSplitHandle.addEventListener("mousedown", function (e) {
        e.preventDefault();
        els.workspace.classList.remove("drawer-collapsed");
        splitDragging = true;
        splitStartY = e.clientY;
        splitStartH = els.graphStage.getBoundingClientRect().height;
      });
      window.addEventListener("mousemove", function (e) {
        if (!splitDragging) return;
        applySplitHeight(e.clientY);
      });
      window.addEventListener("mouseup", function () {
        splitDragging = false;
      });
    }

    // PC / iPad用「左右パネル幅」ドラッグリサイズ
    function setupColResizer(handleEl, cssVarName, isLeft, minW, maxW) {
      if (!handleEl) return;
      let dragging = false;
      let startX = 0;
      let startW = isLeft ? 380 : 316;

      function readCurrentWidth() {
        const val = parseFloat(getComputedStyle(els.workspace).getPropertyValue(cssVarName));
        return Number.isFinite(val) ? val : (isLeft ? 380 : 316);
      }

      function updateWidth(clientX) {
        const delta = clientX - startX;
        const rawW = isLeft ? startW + delta : startW - delta;
        const clamped = Math.max(minW, Math.min(maxW, Math.round(rawW)));
        els.workspace.style.setProperty(cssVarName, clamped + "px");
        renderGraph();
      }

      handleEl.addEventListener("mousedown", function (e) {
        e.preventDefault();
        dragging = true;
        startX = e.clientX;
        startW = readCurrentWidth();
        handleEl.classList.add("active");
      });
      window.addEventListener("mousemove", function (e) {
        if (!dragging) return;
        updateWidth(e.clientX);
      });
      window.addEventListener("mouseup", function () {
        if (!dragging) return;
        dragging = false;
        handleEl.classList.remove("active");
      });

      handleEl.addEventListener(
        "touchstart",
        function (e) {
          if (e.touches.length !== 1) return;
          dragging = true;
          startX = e.touches[0].clientX;
          startW = readCurrentWidth();
          handleEl.classList.add("active");
        },
        { passive: true }
      );
      window.addEventListener(
        "touchmove",
        function (e) {
          if (!dragging || e.touches.length !== 1) return;
          e.preventDefault();
          updateWidth(e.touches[0].clientX);
        },
        { passive: false }
      );
      window.addEventListener("touchend", function () {
        if (!dragging) return;
        dragging = false;
        handleEl.classList.remove("active");
      });
    }

    setupColResizer(els.leftSplitHandle, "--left-col-w", true, 240, 620);
    setupColResizer(els.rightSplitHandle, "--right-col-w", false, 230, 520);

    els.btnAddExpr.addEventListener("click", function () {
      addExpressionRow({ raw: "" }, null, true);
    });

    els.btnAddSlider.addEventListener("click", function () {
      // 未使用のパラメータ文字 a, b, c, k, m, n... を自動選択
      const candidates = ["a", "b", "c", "k", "m", "n", "p", "q", "w"];
      let chosen = "a";
      for (let i = 0; i < candidates.length; i++) {
        if (!Object.prototype.hasOwnProperty.call(state.paramEnv, candidates[i])) {
          chosen = candidates[i];
          break;
        }
      }
      addExpressionRow({ raw: chosen + " = 1" }, null, true);
    });

    els.btnToggleKeypad.addEventListener("click", function () {
      const hide = !els.mathKeypad.classList.contains("hidden");
      els.mathKeypad.classList.toggle("hidden", hide);
      els.btnToggleKeypad.classList.toggle("active", !hide);
      setTimeout(renderGraph, 15);
    });

    els.btnCloseKeypad.addEventListener("click", function () {
      els.mathKeypad.classList.add("hidden");
      els.btnToggleKeypad.classList.remove("active");
      setTimeout(renderGraph, 15);
    });

    document.querySelectorAll(".keypad-tab").forEach(function (tabBtn) {
      tabBtn.addEventListener("click", function () {
        document.querySelectorAll(".keypad-tab").forEach(function (b) { b.classList.remove("active"); });
        tabBtn.classList.add("active");
        renderKeypadTab(tabBtn.dataset.kpTab);
      });
    });

    // サンプルメニュー開閉
    els.btnSampleMenu.addEventListener("click", function (e) {
      e.stopPropagation();
      els.sampleDropdown.classList.toggle("hidden");
    });
    document.addEventListener("click", function () {
      els.sampleDropdown.classList.add("hidden");
    });

    // 表示範囲・比率・ズームボタン
    els.btnEqualAspect.addEventListener("click", applyEqualAspectRatio);
    function resetDefaultView() {
      setBoundsInputs(-10, 10, -6, 6);
      renderGraph();
    }
    els.btnResetView.addEventListener("click", resetDefaultView);
    els.btnZoomHome.addEventListener("click", resetDefaultView);
    els.btnZoomIn.addEventListener("click", function () { zoomAroundRatio(0.8, 0.8, 0.5, 0.5); });
    els.btnZoomOut.addEventListener("click", function () { zoomAroundRatio(1.25, 1.25, 0.5, 0.5); });

    // 左数式欄パネル表示トグル
    if (els.btnToggleExpr) {
      els.btnToggleExpr.addEventListener("click", function () {
        const collapsed = els.workspace.classList.toggle("expr-collapsed");
        els.btnToggleExpr.classList.toggle("active", !collapsed);
        setTimeout(renderGraph, 15);
      });
    }

    // 右設定パネル表示トグル
    els.btnToggleSettings.addEventListener("click", function () {
      const collapsed = els.workspace.classList.toggle("settings-collapsed");
      els.settingsPanel.classList.toggle("hidden", collapsed);
      els.btnToggleSettings.classList.toggle("active", !collapsed);
      renderGraph();
    });

    // 右設定パネルのすべての入力変更で即座に再描画
    const liveInputs = [
      els.inpGraphTitle, els.inpGraphSubtitle, els.inpXLabel, els.inpYLabel,
      els.inpXMin, els.inpXMax, els.inpXStep, els.inpYMin, els.inpYMax, els.inpYStep
    ];
    liveInputs.forEach(function (inp) {
      inp.addEventListener("input", renderGraph);
    });

    const liveSelectsAndChecks = [
      els.selLegendPos, els.selFontSize, els.selAxisLabelScale, els.selXMinor, els.selYMinor,
      els.selAxisStyle, els.chkMajorGrid, els.chkMinorGrid, els.chkTickLabels, els.chkFeaturePoints
    ];
    liveSelectsAndChecks.forEach(function (el) {
      el.addEventListener("change", renderGraph);
    });

    // 目盛り間隔クイックプリセットチップ
    document.querySelectorAll("[data-xstep]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        els.inpXStep.value = chip.dataset.xstep;
        renderGraph();
      });
    });
    document.querySelectorAll("[data-ystep]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        els.inpYStep.value = chip.dataset.ystep;
        renderGraph();
      });
    });

    // PNG / SVG 保存ボタン（トップバー＆右パネル）
    els.btnExportPng.addEventListener("click", exportAsPng);
    els.btnPanelExportPng.addEventListener("click", exportAsPng);
    els.btnExportSvg.addEventListener("click", exportAsSvg);
    els.btnPanelExportSvg.addEventListener("click", exportAsSvg);

    window.addEventListener("resize", renderGraph);
    window.addEventListener("load", function () {
      // KaTeX CDNの遅延読込完了時に全数式プレビューを再レンダリング
      state.items.forEach(updateCardStatusUI);
      renderGraph();
    });
  }

  // =========================================================================
  // 初期化起動
  // =========================================================================
  // 実験データダイアログ（data-ui.js）から使う公開API
  window.WaveLabApp = {
    getDataSeries: function () { return state.dataSeries; },
    addDataSeries: function (ds) { state.dataSeries.push(ds); renderGraph(); },
    removeDataSeries: function (id) {
      state.dataSeries = state.dataSeries.filter(function (d) { return d.id !== id; });
      renderGraph();
    },
    clearDataSeries: function () { state.dataSeries = []; renderGraph(); },
    redraw: function () { renderGraph(); },
    setAxisLabels: function (xl, yl) {
      els.inpXLabel.value = xl;
      els.inpYLabel.value = yl;
      renderGraph();
    },
    fitViewToData: function () {
      let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
      state.dataSeries.forEach(function (ds) {
        if (!ds.visible) return;
        for (let i = 0; i < ds.xs.length; i++) {
          const x = ds.xs[i];
          const y = ds.ys[i];
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
          if (x < xMin) xMin = x;
          if (x > xMax) xMax = x;
          if (y < yMin) yMin = y;
          if (y > yMax) yMax = y;
        }
      });
      if (!Number.isFinite(xMin)) return;
      const dx = (xMax - xMin) || Math.max(1, Math.abs(xMax));
      const dy = (yMax - yMin) || Math.max(1, Math.abs(yMax));
      setBoundsInputs(xMin - dx * 0.08, xMax + dx * 0.08, yMin - dy * 0.1, yMax + dy * 0.1);
      els.inpXStep.value = "";
      els.inpYStep.value = "";
      renderGraph();
    }
  };

  // =========================================================================
  // 状態自動保存・復元（電気回路シミュレータとの行き来でも状態を維持）
  // =========================================================================
  const GRAPHER_STORAGE_KEY = "wavelab_grapher_state_v1";
  let grapherSaveTimer = null;
  let grapherReadyToSave = false;

  function saveGrapherState() {
    if (!grapherReadyToSave) return;
    try {
      const payload = {
        v: 1,
        items: JSON.parse(captureSnapshot()),
        dataSeries: state.dataSeries.map(function (ds) {
          return Object.assign({}, ds, {
            xs: Array.isArray(ds.xs) ? ds.xs : Array.from(ds.xs || []),
            ys: Array.isArray(ds.ys) ? ds.ys : Array.from(ds.ys || [])
          });
        }),
        settings: {
          title: els.inpGraphTitle.value,
          subtitle: els.inpGraphSubtitle.value,
          xLabel: els.inpXLabel.value,
          yLabel: els.inpYLabel.value,
          legendPos: els.selLegendPos.value,
          fontSize: els.selFontSize.value,
          axisLabelScale: els.selAxisLabelScale.value,
          xMin: els.inpXMin.value,
          xMax: els.inpXMax.value,
          xStep: els.inpXStep.value,
          xMinor: els.selXMinor.value,
          yMin: els.inpYMin.value,
          yMax: els.inpYMax.value,
          yStep: els.inpYStep.value,
          yMinor: els.selYMinor.value,
          axisStyle: els.selAxisStyle.value,
          majorGrid: els.chkMajorGrid.checked,
          minorGrid: els.chkMinorGrid.checked,
          tickLabels: els.chkTickLabels.checked,
          featurePoints: els.chkFeaturePoints.checked,
          exportBg: els.selExportBg ? els.selExportBg.value : "light",
          exportSize: els.selExportSize ? els.selExportSize.value : "1200x800"
        }
      };
      localStorage.setItem(GRAPHER_STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function scheduleGrapherSave() {
    if (!grapherReadyToSave) return;
    if (grapherSaveTimer) clearTimeout(grapherSaveTimer);
    grapherSaveTimer = setTimeout(function () {
      grapherSaveTimer = null;
      saveGrapherState();
    }, 220);
  }

  function restoreGrapherState() {
    try {
      const raw = localStorage.getItem(GRAPHER_STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.items) || data.items.length === 0) return false;

      if (data.settings) {
        const s = data.settings;
        if (typeof s.title === "string") els.inpGraphTitle.value = s.title;
        if (typeof s.subtitle === "string") els.inpGraphSubtitle.value = s.subtitle;
        if (typeof s.xLabel === "string") els.inpXLabel.value = s.xLabel;
        if (typeof s.yLabel === "string") els.inpYLabel.value = s.yLabel;
        if (typeof s.legendPos === "string") els.selLegendPos.value = s.legendPos;
        if (typeof s.fontSize === "string") els.selFontSize.value = s.fontSize;
        if (typeof s.axisLabelScale === "string") els.selAxisLabelScale.value = s.axisLabelScale;
        if (typeof s.xMin === "string") els.inpXMin.value = s.xMin;
        if (typeof s.xMax === "string") els.inpXMax.value = s.xMax;
        if (typeof s.xStep === "string") els.inpXStep.value = s.xStep;
        if (typeof s.xMinor === "string") els.selXMinor.value = s.xMinor;
        if (typeof s.yMin === "string") els.inpYMin.value = s.yMin;
        if (typeof s.yMax === "string") els.inpYMax.value = s.yMax;
        if (typeof s.yStep === "string") els.inpYStep.value = s.yStep;
        if (typeof s.yMinor === "string") els.selYMinor.value = s.yMinor;
        if (typeof s.axisStyle === "string") els.selAxisStyle.value = s.axisStyle;
        if (typeof s.majorGrid === "boolean") els.chkMajorGrid.checked = s.majorGrid;
        if (typeof s.minorGrid === "boolean") els.chkMinorGrid.checked = s.minorGrid;
        if (typeof s.tickLabels === "boolean") els.chkTickLabels.checked = s.tickLabels;
        if (typeof s.featurePoints === "boolean") els.chkFeaturePoints.checked = s.featurePoints;
        if (els.selExportBg && typeof s.exportBg === "string") els.selExportBg.value = s.exportBg;
        if (els.selExportSize && typeof s.exportSize === "string") els.selExportSize.value = s.exportSize;
      }

      if (Array.isArray(data.dataSeries)) {
        state.dataSeries = data.dataSeries;
      }

      state.isRestoringHistory = true;
      data.items.forEach(function (it) {
        addExpressionRow(it, null, false);
      });
      state.isRestoringHistory = false;
      return true;
    } catch (_) {
      state.isRestoringHistory = false;
      return false;
    }
  }

  renderKeypadTab("basic");
  buildSampleMenu();
  bindUIEvents();
  bindCanvasInteractions();
  initTheme();

  // 前回の状態が保存されていれば復元、なければ初期サンプルセットを読み込む
  const restored = restoreGrapherState();
  if (!restored) {
    state.isRestoringHistory = true;
    addExpressionRow({ raw: "sin x", color: TRACE_COLORS[0] }, null, false);
    addExpressionRow({ raw: "e^(-0.2x) sin(ax)", color: TRACE_COLORS[1] }, null, false);
    addExpressionRow({ raw: "a = 3", sliderMin: 0.5, sliderMax: 8, sliderStep: 0.1 }, null, false);
    state.isRestoringHistory = false;
  }
  grapherReadyToSave = true;
  compileAllAndRender();
  commitHistorySnapshot();

  window.addEventListener("pagehide", saveGrapherState);
  window.addEventListener("beforeunload", saveGrapherState);
})();
