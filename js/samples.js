/* ==========================================================================
   WaveLab Grapher — samples.js
   11分野・全84テーマの講義・実験・数学サンプルカタログ
   ========================================================================== */
(function (global) {
  "use strict";

  const C1 = "#0ea5e9";
  const C2 = "#f59e0b";
  const C3 = "#10b981";
  const C4 = "#ec4899";
  const C5 = "#8b5cf6";

  const SAMPLE_CATEGORIES = [
    // =========================================================================
    // 1. 微分・積分
    // =========================================================================
    {
      id: "calculus",
      name: "1. 微分・積分",
      samples: [
        {
          title: "微分係数と接線の関係",
          desc: "スライダー a を動かして接点と接線の傾き df/dx を観察",
          settings: { title: "微分係数と接線", xLabel: "x", yLabel: "y", xMin: "-4", xMax: "4", yMin: "-4", yMax: "5", xStep: "1", yStep: "1", axisStyle: "origin", legendPos: "top-left" },
          items: [
            { raw: "f(x) = 0.25x^3 - x + 1", color: C1, label: "f(x)" },
            { raw: "g(x) = df/dx", color: C3, lineStyle: "dashed", label: "導関数 df/dx" },
            { raw: "f(a) + g(a)(x - a)", color: C4, label: "x=a での接線" },
            { raw: "(a, f(a))", color: C4, label: "接点" },
            { raw: "a = 1.4", sliderMin: -3, sliderMax: 3, sliderStep: 0.05 }
          ]
        },
        {
          title: "平均変化率と瞬間変化率",
          desc: "2点間 (a, a+h) の割線が h→0 で接線に近づく様子",
          settings: { title: "平均変化率から瞬間変化率へ", xLabel: "x", yLabel: "y", xMin: "-1", xMax: "5", yMin: "-1", yMax: "9", xStep: "1", yStep: "1", axisStyle: "origin", legendPos: "top-left" },
          items: [
            { raw: "f(x) = 0.4x^2", color: C1, label: "f(x)" },
            { raw: "f(a) + ((f(a+h)-f(a))/h)(x - a)", color: C2, label: "割線（平均変化率）" },
            { raw: "(a, f(a)), (a+h, f(a+h))", color: C4, label: "2点" },
            { raw: "a = 1.5", sliderMin: 0.2, sliderMax: 3, sliderStep: 0.1 },
            { raw: "h = 1.5", sliderMin: 0.05, sliderMax: 2.5, sliderStep: 0.05 }
          ]
        },
        {
          title: "リーマン和と定積分",
          desc: "定積分の面積と階段近似の比較",
          settings: { title: "リーマン和と定積分", xLabel: "x", yLabel: "y", xMin: "-0.5", xMax: "3.8", yMin: "-0.3", yMax: "1.4", xStep: "pi/2", yStep: "0.5", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "sin x", color: C1, label: "f(x) = sin x" },
            { raw: "int(sin x, 0, pi)", color: C3, label: "定積分 ∫ sin x dx" },
            { raw: "sin(floor(n*x/pi)*pi/n) {0 <= x <= pi}", color: C2, label: "短冊近似 (n分割)" },
            { raw: "n = 6", sliderMin: 2, sliderMax: 30, sliderStep: 1 }
          ]
        },
        {
          title: "積分区間と面積の変化",
          desc: "グラフ上のつまみ a, b を直接ドラッグして面積と積分値を変更",
          settings: { title: "積分区間 [a, b] と面積", xLabel: "x", yLabel: "y", xMin: "-1", xMax: "5", yMin: "-2", yMax: "3", xStep: "1", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "0.5x^2 - 1.5x + 1.5", color: C1, label: "f(x)" },
            { raw: "int(0.5x^2 - 1.5x + 1.5, 0.5, 3)", color: C3, label: "定積分面積" }
          ]
        },
        {
          title: "不定積分と原始関数の比較",
          desc: "導関数 f(x) と積分定数 C の異なる原始関数 F(x)+C",
          settings: { title: "原始関数 F(x) + C の族", xLabel: "x", yLabel: "y", xMin: "-3", xMax: "3", yMin: "-4", yMax: "5", xStep: "1", yStep: "1", axisStyle: "origin", legendPos: "top-left" },
          items: [
            { raw: "x^2 - 1", color: C2, lineStyle: "dashed", label: "被積分関数 f(x)" },
            { raw: "x^3/3 - x", color: C1, label: "F(x) (C=0)" },
            { raw: "x^3/3 - x + C", color: C3, label: "F(x) + C" },
            { raw: "C = 1.5", sliderMin: -3, sliderMax: 3, sliderStep: 0.25 }
          ]
        },
        {
          title: "高階導関数の比較",
          desc: "元の関数 f(x) と 1階導関数 f'(x)・2階導関数 f''(x)",
          settings: { title: "高階導関数 f, f', f''", xLabel: "x", yLabel: "y", xMin: "-3.5", xMax: "3.5", yMin: "-4", yMax: "4", xStep: "1", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "f(x) = 0.2x^4 - x^2 + 1", color: C1, label: "f(x)" },
            { raw: "g(x) = df/dx", color: C2, lineStyle: "dashed", label: "1階微分 f'(x)" },
            { raw: "dg/dx", color: C4, lineStyle: "dotted", label: "2階微分 f''(x)" }
          ]
        },
        {
          title: "ロピタルの定理の可視化",
          desc: "0/0 の不定形 sin(x)/x と分子・分母それぞれの導関数の比 cos(x)/1",
          settings: { title: "ロピタルの定理: sin(x)/x (x→0)", xLabel: "x", yLabel: "y", xMin: "-6", xMax: "6", yMin: "-1.5", yMax: "2", xStep: "pi/2", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "sin(x)/x", color: C1, label: "f(x)/g(x) = sin(x)/x" },
            { raw: "cos(x)/1", color: C2, lineStyle: "dashed", label: "f'(x)/g'(x) = cos(x)" },
            { raw: "(0, 1)", color: C4, label: "極限値 (0, 1)" }
          ]
        },
        {
          title: "テイラー展開による近似",
          desc: "sin x のマクローリン多項式近似（1次・3次・5次・7次）",
          settings: { title: "sin x のテイラー近似比較", xLabel: "x", yLabel: "y", xMin: "-5", xMax: "5", yMin: "-2.5", yMax: "2.5", xStep: "pi/2", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "sin x", color: C1, label: "sin x (厳密)" },
            { raw: "x - x^3/6", color: C2, lineStyle: "dashed", label: "3次近似" },
            { raw: "x - x^3/6 + x^5/120", color: C3, lineStyle: "dashed", label: "5次近似" },
            { raw: "x - x^3/6 + x^5/120 - x^7/5040", color: C4, label: "7次近似" }
          ]
        }
      ]
    },

    // =========================================================================
    // 2. 数列・級数
    // =========================================================================
    {
      id: "series",
      name: "2. 数列・級数",
      samples: [
        {
          title: "等差数列・等比数列",
          desc: "連続関数包絡線と整数点の比較（a_n = a0 + d*n, b_n = b0 * r^n）",
          settings: { title: "等差数列と等比数列の成長比較", xLabel: "項番号 n", yLabel: "値", xMin: "0", xMax: "10", yMin: "-1", yMax: "25", xStep: "1", yStep: "5", axisStyle: "box", legendPos: "top-left" },
          items: [
            { raw: "1 + 2x {x >= 0}", color: C1, label: "等差: 1 + 2n" },
            { raw: "1.4^x {x >= 0}", color: C2, label: "等比: 1.4^n" }
          ]
        },
        {
          title: "数列の収束と発散",
          desc: "減衰振動する数列 (1/n)sin(n) と発散する数列",
          settings: { title: "数列の収束 (0へ) と発散", xLabel: "n", yLabel: "a_n", xMin: "0.5", xMax: "15", yMin: "-2", yMax: "2", xStep: "2", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "sin(x)/x {x >= 0.5}", color: C1, label: "収束: sin(n)/n" },
            { raw: "1/x {x >= 0.5}", color: C3, lineStyle: "dashed", label: "上側包絡 1/n" },
            { raw: "-1/x {x >= 0.5}", color: C3, lineStyle: "dashed", label: "下側包絡 -1/n" }
          ]
        },
        {
          title: "無限級数の収束",
          desc: "調和級数 ln(x)（発散）と p級数 Σ1/n²（収束）の比較",
          settings: { title: "級数の収束 vs 発散", xLabel: "n", yLabel: "和", xMin: "1", xMax: "15", yMin: "0", yMax: "4", xStep: "2", yStep: "1", axisStyle: "box", legendPos: "top-left" },
          items: [
            { raw: "ln(x) + 0.577 {x >= 1}", color: C4, label: "調和級数 ≈ ln(n)+γ (発散)" },
            { raw: "pi^2/6 - 1/x {x >= 1}", color: C1, label: "バーゼル級数 Σ1/n² → π²/6" }
          ]
        },
        {
          title: "幾何級数",
          desc: "初項1・公比 r の等比級数部分和 (1 - r^n)/(1 - r) と極限 1/(1-r)",
          settings: { title: "幾何級数 Σ r^k の収束", xLabel: "項数 n", yLabel: "部分和 S_n", xMin: "0", xMax: "15", yMin: "0", yMax: "6", xStep: "2", yStep: "1", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "(1 - r^x)/(1 - r) {x >= 0}", color: C1, label: "部分和 (1-r^n)/(1-r)" },
            { raw: "1/(1 - r) {x >= 0}", color: C2, lineStyle: "dashed", label: "無限和 1/(1-r)" },
            { raw: "r = 0.75", sliderMin: 0.1, sliderMax: 0.95, sliderStep: 0.05 }
          ]
        },
        {
          title: "テイラー級数",
          desc: "x = a まわりのテイラー展開による e^x の近似",
          settings: { title: "e^x のテイラー級数近似", xLabel: "x", yLabel: "y", xMin: "-3", xMax: "3", yMin: "-1", yMax: "10", xStep: "1", yStep: "2", axisStyle: "origin", legendPos: "top-left" },
          items: [
            { raw: "e^x", color: C1, label: "e^x" },
            { raw: "1 + x + x^2/2 + x^3/6", color: C2, lineStyle: "dashed", label: "3次テイラー多項式" },
            { raw: "1 + x + x^2/2 + x^3/6 + x^4/24", color: C3, label: "4次テイラー多項式" }
          ]
        },
        {
          title: "マクローリン展開",
          desc: "ln(1 + x) のマクローリン展開（収束半径 |x| < 1 の確認）",
          settings: { title: "ln(1+x) のマクローリン展開", xLabel: "x", yLabel: "y", xMin: "-1.5", xMax: "2.2", yMin: "-3", yMax: "2", xStep: "0.5", yStep: "1", axisStyle: "origin", legendPos: "bottom-right" },
          items: [
            { raw: "ln(1 + x)", color: C1, label: "ln(1+x)" },
            { raw: "x - x^2/2 + x^3/3 - x^4/4", color: C4, lineStyle: "dashed", label: "4次マクローリン近似" }
          ]
        },
        {
          title: "フーリエ級数",
          desc: "矩形波のフーリエ級数展開（第1〜第7高調波の合成）",
          settings: { title: "矩形波のフーリエ級数合成", xLabel: "x", yLabel: "f(x)", xMin: "-pi", xMax: "2*pi", yMin: "-1.5", yMax: "1.5", xStep: "pi/2", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "square(x)", color: C2, lineStyle: "dashed", label: "理想矩形波" },
            { raw: "(4/pi)*(sin(x) + sin(3x)/3 + sin(5x)/5 + sin(7x)/7)", color: C1, label: "4項部分和" }
          ]
        },
        {
          title: "部分和の収束アニメーション",
          desc: "スライダー a を ▶ 再生して高調波の収束とギブス現象を観察",
          settings: { title: "フーリエ部分和の収束", xLabel: "x", yLabel: "y", xMin: "-pi", xMax: "pi", yMin: "-1.6", yMax: "1.6", xStep: "pi/2", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "square(x)", color: C2, lineStyle: "dashed", label: "目標矩形波" },
            { raw: "(4/pi)*(sin(x) + step(a-2)*sin(3x)/3 + step(a-3)*sin(5x)/5 + step(a-4)*sin(7x)/7 + step(a-5)*sin(9x)/9)", color: C1, label: "a項までの部分和" },
            { raw: "a = 3", sliderMin: 1, sliderMax: 5, sliderStep: 1 }
          ]
        }
      ]
    },

    // =========================================================================
    // 3. 特殊な関数・曲線
    // =========================================================================
    {
      id: "special_curves",
      name: "6. 特殊な関数・曲線",
      samples: [
        {
          title: "カージオイド",
          desc: "極座標方程式 r = a(1 + cos θ) で表される心臓形曲線",
          settings: { title: "カージオイド (心臓形)", xLabel: "x", yLabel: "y", xMin: "-2", xMax: "4.5", yMin: "-2.8", yMax: "2.8", xStep: "1", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "r = a*(1 + cos(theta))", color: C4, label: "r = a(1 + cos θ)" },
            { raw: "a = 1.5", sliderMin: 0.5, sliderMax: 3, sliderStep: 0.1 }
          ]
        },
        {
          title: "リサージュ曲線",
          desc: "周波数比 a:b と位相差 d による媒介変数図形",
          settings: { title: "リサージュ曲線", xLabel: "x", yLabel: "y", xMin: "-3", xMax: "3", yMin: "-2.5", yMax: "2.5", xStep: "1", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "(2*sin(a*t + d), 2*sin(b*t))", color: C1, label: "(2sin(at+d), 2sin(bt))" },
            { raw: "a = 3", sliderMin: 1, sliderMax: 7, sliderStep: 1 },
            { raw: "b = 2", sliderMin: 1, sliderMax: 7, sliderStep: 1 },
            { raw: "d = 0.5", sliderMin: 0, sliderMax: 3.14, sliderStep: 0.05 }
          ]
        },
        {
          title: "アルキメデスの螺旋",
          desc: "極座標 r = aθ（t 範囲を 0〜6π に広げて表示）",
          settings: { title: "アルキメデスの螺旋", xLabel: "x", yLabel: "y", xMin: "-8", xMax: "8", yMin: "-8", yMax: "8", xStep: "2", yStep: "2", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "r = a*theta", color: C3, label: "r = aθ", tMinStr: "0", tMaxStr: "6*pi" },
            { raw: "a = 0.4", sliderMin: 0.1, sliderMax: 1.0, sliderStep: 0.05 }
          ]
        },
        {
          title: "対数螺旋",
          desc: "自然界の貝殻や台風に現れる自己相似な螺旋 r = a e^(bθ)",
          settings: { title: "対数螺旋 (等角螺旋)", xLabel: "x", yLabel: "y", xMin: "-8", xMax: "8", yMin: "-8", yMax: "8", xStep: "2", yStep: "2", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "r = a*e^(b*theta)", color: C2, label: "r = a e^(bθ)", tMinStr: "-2*pi", tMaxStr: "4*pi" },
            { raw: "a = 0.4", sliderMin: 0.1, sliderMax: 1.5, sliderStep: 0.05 },
            { raw: "b = 0.2", sliderMin: 0.05, sliderMax: 0.4, sliderStep: 0.02 }
          ]
        },
        {
          title: "バラ曲線",
          desc: "極座標 r = a cos(kθ)（k が奇数なら k枚、偶数なら 2k枚の花びら）",
          settings: { title: "バラ曲線 r = a cos(kθ)", xLabel: "x", yLabel: "y", xMin: "-3.5", xMax: "3.5", yMin: "-3", yMax: "3", xStep: "1", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "r = 2.5*cos(k*theta)", color: C4, label: "r = 2.5 cos(kθ)" },
            { raw: "k = 4", sliderMin: 1, sliderMax: 9, sliderStep: 1 }
          ]
        },
        {
          title: "カテナリー曲線",
          desc: "両端を固定した鎖・電線が重力で垂れ下がる懸垂線 y = a cosh(x/a)",
          settings: { title: "カテナリー（懸垂線）", xLabel: "x", yLabel: "y", xMin: "-5", xMax: "5", yMin: "0", yMax: "8", xStep: "1", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "a*cosh(x/a)", color: C1, label: "カテナリー a cosh(x/a)" },
            { raw: "a + x^2/(2a)", color: C2, lineStyle: "dashed", label: "放物線近似" },
            { raw: "a = 1.5", sliderMin: 0.5, sliderMax: 4, sliderStep: 0.1 }
          ]
        },
        {
          title: "カッシーニの卵形線",
          desc: "2焦点からの距離の積が一定 (x²+y²)² - 2a²(x²-y²) = b⁴ - a⁴",
          settings: { title: "カッシーニの卵形線", xLabel: "x", yLabel: "y", xMin: "-3.5", xMax: "3.5", yMin: "-2.5", yMax: "2.5", xStep: "1", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "(x^2 + y^2)^2 - 2*a^2*(x^2 - y^2) = b^4 - a^4", color: C5, label: "カッシーニの卵形線" },
            { raw: "a = 1.5", sliderMin: 0.5, sliderMax: 2.5, sliderStep: 0.1 },
            { raw: "b = 1.6", sliderMin: 0.5, sliderMax: 2.5, sliderStep: 0.05 }
          ]
        },
        {
          title: "クロソイド曲線",
          desc: "高速道路の緩和曲線（曲率が曲線長に比例、フレネル積分の近似表示）",
          settings: { title: "クロソイド曲線（オイラー螺旋）", xLabel: "x", yLabel: "y", xMin: "-2", xMax: "2", yMin: "-2", yMax: "2", xStep: "0.5", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "(t - t^5/10 + t^9/216, t^3/3 - t^7/42 + t^11/1320)", color: C1, label: "クロソイド (近似展開)", tMinStr: "-1.9", tMaxStr: "1.9" }
          ]
        }
      ]
    },

    // =========================================================================
    // 4. RC回路
    // =========================================================================
    {
      id: "rc_circuit",
      name: "7. RC回路",
      samples: [
        {
          title: "コンデンサの充電",
          desc: "ステップ電圧 E を印加したときのコンデンサ電圧 v_C(t) = E(1 - e^(-t/τ))",
          settings: { title: "RC直列回路：コンデンサの充電", xLabel: "時間 t [ms]", yLabel: "電圧 v_C [V]", xMin: "0", xMax: "12", yMin: "-0.5", yMax: "12", xStep: "2", yStep: "2", axisStyle: "box", legendPos: "bottom-right" },
          items: [
            { raw: "E*(1 - e^(-t/(R*C))) {t >= 0}", color: C1, label: "v_C(t)" },
            { raw: "E {t >= 0}", color: C2, lineStyle: "dashed", label: "電源電圧 E" },
            { raw: "E = 10", sliderMin: 1, sliderMax: 15, sliderStep: 0.5 },
            { raw: "R = 2", sliderMin: 0.5, sliderMax: 5, sliderStep: 0.1 },
            { raw: "C = 1", sliderMin: 0.5, sliderMax: 5, sliderStep: 0.1 }
          ]
        },
        {
          title: "コンデンサの放電",
          desc: "初期電圧 E から抵抗 R を通して放電する特性 v_C(t) = E e^(-t/τ)",
          settings: { title: "RC直列回路：コンデンサの放電", xLabel: "時間 t [ms]", yLabel: "電圧 v_C [V]", xMin: "0", xMax: "12", yMin: "-0.5", yMax: "12", xStep: "2", yStep: "2", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "E*e^(-t/(R*C)) {t >= 0}", color: C1, label: "放電電圧 v_C(t)" },
            { raw: "E*e^(-1) {t >= 0}", color: C3, lineStyle: "dashed", label: "36.8% (t=τ)" },
            { raw: "E = 10", sliderMin: 1, sliderMax: 15, sliderStep: 0.5 },
            { raw: "R = 2", sliderMin: 0.5, sliderMax: 5, sliderStep: 0.1 },
            { raw: "C = 1", sliderMin: 0.5, sliderMax: 5, sliderStep: 0.1 }
          ]
        },
        {
          title: "時定数の比較",
          desc: "異なる時定数 τ = 0.5, 1.5, 4.0 ms の立ち上がり速度を比較",
          settings: { title: "時定数 τ = RC による応答比較", xLabel: "時間 t [ms]", yLabel: "電圧 [V]", xMin: "0", xMax: "12", yMin: "-0.5", yMax: "11", xStep: "2", yStep: "2", axisStyle: "box", legendPos: "bottom-right" },
          items: [
            { raw: "10*(1 - e^(-t/0.5)) {t >= 0}", color: C1, label: "τ = 0.5 ms (速い)" },
            { raw: "10*(1 - e^(-t/1.5)) {t >= 0}", color: C2, label: "τ = 1.5 ms (中)" },
            { raw: "10*(1 - e^(-t/4.0)) {t >= 0}", color: C3, label: "τ = 4.0 ms (遅い)" }
          ]
        },
        {
          title: "抵抗値による応答変化",
          desc: "C=1μF 固定で抵抗 R を変化させたときの充電・電流特性",
          settings: { title: "抵抗値 R による応答変化", xLabel: "時間 t [ms]", yLabel: "電圧 v_C [V]", xMin: "0", xMax: "12", yMin: "-0.5", yMax: "11", xStep: "2", yStep: "2", axisStyle: "box", legendPos: "bottom-right" },
          items: [
            { raw: "10*(1 - e^(-t/R)) {t >= 0}", color: C1, label: "R 可変応答" },
            { raw: "10*(1 - e^(-t/2)) {t >= 0}", color: C2, lineStyle: "dashed", label: "基準 (R=2kΩ)" },
            { raw: "R = 4", sliderMin: 0.5, sliderMax: 8, sliderStep: 0.2 }
          ]
        },
        {
          title: "容量による応答変化",
          desc: "R=2kΩ 固定で静電容量 C を変化させたときの充電波形",
          settings: { title: "静電容量 C による応答変化", xLabel: "時間 t [ms]", yLabel: "電圧 v_C [V]", xMin: "0", xMax: "12", yMin: "-0.5", yMax: "11", xStep: "2", yStep: "2", axisStyle: "box", legendPos: "bottom-right" },
          items: [
            { raw: "10*(1 - e^(-t/(2*C))) {t >= 0}", color: C3, label: "C 可変応答" },
            { raw: "10*(1 - e^(-t/2)) {t >= 0}", color: C2, lineStyle: "dashed", label: "基準 (C=1μF)" },
            { raw: "C = 2.5", sliderMin: 0.2, sliderMax: 5, sliderStep: 0.1 }
          ]
        },
        {
          title: "充電・放電の連続切り替え",
          desc: "パルス幅 Tp の矩形波を入力したときの充放電応答",
          settings: { title: "パルス入力による充放電切り替え", xLabel: "時間 t [ms]", yLabel: "電圧 [V]", xMin: "0", xMax: "12", yMin: "-0.5", yMax: "12", xStep: "2", yStep: "2", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "{0 <= t <= Tp: 10*(1 - e^(-t/tau)), t > Tp: 10*(1 - e^(-Tp/tau))*e^(-(t-Tp)/tau)}", color: C1, label: "コンデンサ電圧 v_C(t)" },
            { raw: "10*step(Tp - t) {t >= 0}", color: C2, lineStyle: "dashed", label: "パルス入力" },
            { raw: "Tp = 4", sliderMin: 1, sliderMax: 8, sliderStep: 0.5 },
            { raw: "tau = 1.8", sliderMin: 0.3, sliderMax: 5, sliderStep: 0.1 }
          ]
        }
      ]
    },

    // =========================================================================
    // 5. RLC回路
    // =========================================================================
    {
      id: "rlc_circuit",
      name: "8. RLC回路",
      samples: [
        {
          title: "直列RLC回路の過渡応答",
          desc: "ステップ入力に対する不足減衰応答（減衰比 z と固有角周波数 w）",
          settings: { title: "直列RLC回路のステップ応答", xLabel: "時間 t [ms]", yLabel: "v_C(t) [V]", xMin: "0", xMax: "10", yMin: "-0.5", yMax: "10", xStep: "2", yStep: "2", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "5*(1 - (e^(-z*w*t)/sqrt(1-z^2))*sin(w*sqrt(1-z^2)*t + acos(z))) {t >= 0}", color: C1, label: "v_C(t)" },
            { raw: "5 {t >= 0}", color: C2, lineStyle: "dashed", label: "ステップ入力 5V" },
            { raw: "z = 0.25", sliderMin: 0.05, sliderMax: 0.95, sliderStep: 0.05 },
            { raw: "w = 3.0", sliderMin: 1, sliderMax: 8, sliderStep: 0.2 }
          ]
        },
        {
          title: "並列RLC回路",
          desc: "電流源ステップ入力時の並列RLC回路の電圧過渡応答（z = 1/(2R)√(L/C)）",
          settings: { title: "並列RLC回路の過渡応答", xLabel: "時間 t [ms]", yLabel: "電圧 v(t) [V]", xMin: "0", xMax: "10", yMin: "-0.5", yMax: "6", xStep: "2", yStep: "1", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "5*(1/sqrt(1-z^2))*e^(-z*w*t)*sin(w*sqrt(1-z^2)*t) {t >= 0}", color: C3, label: "並列RLC インパルス/過渡電圧" },
            { raw: "z = 0.2", sliderMin: 0.05, sliderMax: 0.95, sliderStep: 0.05 },
            { raw: "w = 3.0", sliderMin: 1, sliderMax: 8, sliderStep: 0.2 }
          ]
        },
        {
          title: "共振周波数",
          desc: "正規化周波数比 f/f0 に対する直列RLC電流振幅の共振カーブ",
          settings: { title: "RLC直列共振特性", xLabel: "周波数比 f / f₀", yLabel: "正規化電流 I / I_max", xMin: "0", xMax: "3", yMin: "0", yMax: "1.15", xStep: "0.5", yStep: "0.2", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "1 / sqrt(1 + Q^2 * (x - 1/x)^2) {x > 0}", color: C1, label: "共振曲線 (Q可変)" },
            { raw: "0.707 {x > 0}", color: C2, lineStyle: "dashed", label: "-3dB 帯域ライン" },
            { raw: "Q = 5", sliderMin: 0.5, sliderMax: 15, sliderStep: 0.5 }
          ]
        },
        {
          title: "減衰振動",
          desc: "RLC回路における減衰比 ζ < 1 のリンギング波形と減衰包絡線",
          settings: { title: "RLC回路の減衰振動と包絡線", xLabel: "時間 t [ms]", yLabel: "電圧 [V]", xMin: "0", xMax: "10", yMin: "-5", yMax: "5", xStep: "2", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "4*e^(-a*t)*cos(w*t) {t >= 0}", color: C1, label: "減衰振動" },
            { raw: "4*e^(-a*t) {t >= 0}", color: C2, lineStyle: "dashed", label: "包絡線 +e^(-at)" },
            { raw: "-4*e^(-a*t) {t >= 0}", color: C2, lineStyle: "dashed", label: "包絡線 -e^(-at)" },
            { raw: "a = 0.4", sliderMin: 0.05, sliderMax: 2, sliderStep: 0.05 },
            { raw: "w = 4.5", sliderMin: 1, sliderMax: 10, sliderStep: 0.2 }
          ]
        },
        {
          title: "過減衰・臨界減衰・不足減衰",
          desc: "3種類の減衰モード（ζ = 0.2, 1.0, 2.5）を同一グラフで比較",
          settings: { title: "不足減衰・臨界減衰・過減衰の比較", xLabel: "正規化時間 ω₀t", yLabel: "応答 y(t)", xMin: "0", xMax: "12", yMin: "-0.1", yMax: "1.6", xStep: "2", yStep: "0.5", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "1 - (e^(-0.2x)/sqrt(1-0.04))*sin(sqrt(1-0.04)*x + acos(0.2)) {x >= 0}", color: C1, label: "不足減衰 (ζ=0.2)" },
            { raw: "1 - (1 + x)*e^(-x) {x >= 0}", color: C3, label: "臨界減衰 (ζ=1.0・最速)" },
            { raw: "1 - (2.5 + sqrt(5.25))/(2*sqrt(5.25))*e^((-2.5+sqrt(5.25))*x) + (2.5 - sqrt(5.25))/(2*sqrt(5.25))*e^((-2.5-sqrt(5.25))*x) {x >= 0}", color: C2, label: "過減衰 (ζ=2.5)" }
          ]
        },
        {
          title: "Q値による共振特性の比較",
          desc: "Q = 1, 3, 10 での共振鋭度の違い",
          settings: { title: "Q値による共振鋭度の比較", xLabel: "周波数比 f / f₀", yLabel: "電流比", xMin: "0.2", xMax: "2.2", yMin: "0", yMax: "1.1", xStep: "0.2", yStep: "0.2", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "1 / sqrt(1 + 1^2 * (x - 1/x)^2) {x > 0}", color: C2, label: "Q = 1 (広帯域)" },
            { raw: "1 / sqrt(1 + 3^2 * (x - 1/x)^2) {x > 0}", color: C3, label: "Q = 3" },
            { raw: "1 / sqrt(1 + 10^2 * (x - 1/x)^2) {x > 0}", color: C1, label: "Q = 10 (鋭い共振)" }
          ]
        }
      ]
    },

    // =========================================================================
    // 6. 交流回路
    // =========================================================================
    {
      id: "ac_circuit",
      name: "9. 交流回路",
      samples: [
        {
          title: "正弦波交流電圧",
          desc: "実効値 V_rms と最大値 V_m = √2 V_rms の関係",
          settings: { title: "正弦波交流電圧 v(t) = √2 V_rms sin(ωt)", xLabel: "位相 ωt [rad]", yLabel: "電圧 [V]", xMin: "0", xMax: "4*pi", yMin: "-160", yMax: "160", xStep: "pi/2", yStep: "50", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "1.414*V*sin(x)", color: C1, label: "瞬時電圧 v(t)" },
            { raw: "V {x >= 0}", color: C2, lineStyle: "dashed", label: "実効値 V_rms" },
            { raw: "V = 100", sliderMin: 10, sliderMax: 120, sliderStep: 10 }
          ]
        },
        {
          title: "電流と電圧の位相差",
          desc: "電圧 v(t) に対して位相角 p だけ進み・遅れする電流 i(t)",
          settings: { title: "交流電圧と電流の位相差", xLabel: "位相 θ [rad]", yLabel: "振幅", xMin: "0", xMax: "4*pi", yMin: "-2.5", yMax: "2.5", xStep: "pi/2", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "2*sin(x)", color: C1, label: "電圧 v(t)" },
            { raw: "1.5*sin(x - p)", color: C2, label: "電流 i(t) (遅れ角 p)" },
            { raw: "p = 1.05", sliderMin: -1.57, sliderMax: 1.57, sliderStep: 0.05 }
          ]
        },
        {
          title: "抵抗・コイル・コンデンサの位相特性",
          desc: "電圧 V に対する R（同相）・L（90°遅れ）・C（90°進み）の電流比較",
          settings: { title: "R・L・C素子の位相関係", xLabel: "ωt [rad]", yLabel: "正規化振幅", xMin: "0", xMax: "2*pi", yMin: "-1.5", yMax: "1.5", xStep: "pi/2", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "sin(x)", color: C1, label: "電圧 v / R電流 i_R (同相)" },
            { raw: "0.8*sin(x - pi/2)", color: C2, lineStyle: "dashed", label: "コイル電流 i_L (90°遅れ)" },
            { raw: "0.8*sin(x + pi/2)", color: C3, lineStyle: "dashed", label: "コンデンサ電流 i_C (90°進み)" }
          ]
        },
        {
          title: "インピーダンス",
          desc: "RLC直列インピーダンス |Z| = √(R² + (ωL - 1/(ωC))²) の周波数特性",
          settings: { title: "RLC直列インピーダンス |Z| の周波数特性", xLabel: "正規化周波数 ω/ω₀", yLabel: "|Z| [Ω]", xMin: "0.1", xMax: "3", yMin: "0", yMax: "300", xStep: "0.5", yStep: "50", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "sqrt(R^2 + (X*(x - 1/x))^2) {x > 0}", color: C1, label: "|Z(ω)|" },
            { raw: "R {x > 0}", color: C3, lineStyle: "dashed", label: "抵抗成分 R (最小値)" },
            { raw: "R = 50", sliderMin: 10, sliderMax: 150, sliderStep: 5 },
            { raw: "X = 100", sliderMin: 20, sliderMax: 200, sliderStep: 10 }
          ]
        },
        {
          title: "力率",
          desc: "位相角 θ に対する力率 cos θ と無効電力率 sin θ の変化",
          settings: { title: "力率 cos θ の変化", xLabel: "位相差 θ [rad]", yLabel: "比率", xMin: "-pi/2", xMax: "pi/2", yMin: "-1.1", yMax: "1.2", xStep: "pi/4", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "cos(x)", color: C1, label: "力率 cos θ" },
            { raw: "sin(x)", color: C2, lineStyle: "dashed", label: "無効率 sin θ" }
          ]
        },
        {
          title: "有効電力・無効電力・皮相電力",
          desc: "瞬時電力 p(t) = v(t)i(t) の振動と平均電力（有効電力）",
          settings: { title: "瞬時電力 p(t) と有効電力 P", xLabel: "ωt [rad]", yLabel: "電力 / 振幅", xMin: "0", xMax: "2*pi", yMin: "-2", yMax: "3", xStep: "pi/2", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "2*sin(x)*sin(x - p)", color: C4, label: "瞬時電力 p(t) = v·i" },
            { raw: "cos(p)", color: C3, lineStyle: "dashed", label: "平均有効電力 P" },
            { raw: "p = 0.7", sliderMin: 0, sliderMax: 1.57, sliderStep: 0.05 }
          ]
        },
        {
          title: "フェーザ図",
          desc: "複素平面（実部 x・虚部 y）上の電圧ベクトルと基準円",
          settings: { title: "フェーザ図（複素ベクトル表示）", xLabel: "実軸 Re", yLabel: "虚軸 Im", xMin: "-2.5", xMax: "2.5", yMin: "-2.5", yMax: "2.5", xStep: "1", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "x^2 + y^2 = 4", color: C1, lineStyle: "dashed", label: "基準円 |V|=2" },
            { raw: "(t*2*cos(p), t*2*sin(p))", color: C4, label: "電圧フェーザ V∠p", tMinStr: "0", tMaxStr: "1" },
            { raw: "(2*cos(p), 2*sin(p))", color: C4, label: "先端" },
            { raw: "p = 0.6", sliderMin: -3.14, sliderMax: 3.14, sliderStep: 0.05 }
          ]
        }
      ]
    },

    // =========================================================================
    // 7. 半導体
    // =========================================================================
    {
      id: "semiconductor",
      name: "10. 半導体",
      samples: [
        {
          title: "ダイオードのI-V特性",
          desc: "ショックレーのダイオード式 I = I_s (e^(V/(n V_T)) - 1)",
          settings: { title: "シリコンダイオードの I-V 特性", xLabel: "印加電圧 V [V]", yLabel: "電流 I [mA]", xMin: "-1", xMax: "1.2", yMin: "-2", yMax: "30", xStep: "0.2", yStep: "5", axisStyle: "origin", legendPos: "top-left" },
          items: [
            { raw: "0.0001*(e^(x/(n*0.026)) - 1) {x <= 0.9}", color: C1, label: "ダイオード電流 I(V)" },
            { raw: "n = 1.8", sliderMin: 1.0, sliderMax: 2.5, sliderStep: 0.1 }
          ]
        },
        {
          title: "LEDの電流・電圧特性",
          desc: "赤色LED (Vf≈1.8V) と青色LED (Vf≈3.1V) の立ち上がり電圧比較",
          settings: { title: "LEDの I-V 特性比較 (赤 vs 青)", xLabel: "順方向電圧 V_F [V]", yLabel: "順電流 I_F [mA]", xMin: "0", xMax: "4", yMin: "-2", yMax: "30", xStep: "0.5", yStep: "5", axisStyle: "box", legendPos: "top-left" },
          items: [
            { raw: "0.001*(e^((x-1.5)/0.05)) {x <= 2.3}", color: "#ef4444", label: "赤色LED (Vf ≈ 1.8V)" },
            { raw: "0.001*(e^((x-2.8)/0.06)) {x <= 3.6}", color: C1, label: "青色LED (Vf ≈ 3.1V)" }
          ]
        },
        {
          title: "ツェナーダイオード",
          desc: "順方向導通と逆方向ツェナー降伏電圧 -Vz での定電圧特性",
          settings: { title: "ツェナーダイオードの I-V 特性", xLabel: "電圧 V [V]", yLabel: "電流 I [mA]", xMin: "-7", xMax: "2", yMin: "-30", yMax: "25", xStep: "1", yStep: "10", axisStyle: "origin", legendPos: "top-left" },
          items: [
            { raw: "0.001*e^(x/0.06) - 0.001*e^((-x - Vz)/0.08) {x <= 1.2}", color: C5, label: "ツェナー特性 (-Vzで降伏)" },
            { raw: "Vz = 4.7", sliderMin: 2.4, sliderMax: 6.2, sliderStep: 0.1 }
          ]
        },
        {
          title: "トランジスタの出力特性",
          desc: "NPNバイポーラトランジスタのコレクタ電流 I_C - V_CE 曲線",
          settings: { title: "BJT 出力特性 (I_C vs V_CE)", xLabel: "コレクタ-エミッタ電圧 V_CE [V]", yLabel: "I_C [mA]", xMin: "0", xMax: "10", yMin: "0", yMax: "25", xStep: "2", yStep: "5", axisStyle: "box", legendPos: "top-left" },
          items: [
            { raw: "5*(1 - e^(-x/0.3))*(1 + 0.02*x) {x >= 0}", color: C2, label: "I_B = 50 μA" },
            { raw: "10*(1 - e^(-x/0.3))*(1 + 0.02*x) {x >= 0}", color: C1, label: "I_B = 100 μA" },
            { raw: "15*(1 - e^(-x/0.3))*(1 + 0.02*x) {x >= 0}", color: C3, label: "I_B = 150 μA" }
          ]
        },
        {
          title: "MOSFETの特性",
          desc: "線形領域と飽和領域を含むドレイン電流 I_D - V_DS 特性",
          settings: { title: "MOSFET 出力特性 (I_D vs V_DS)", xLabel: "V_DS [V]", yLabel: "I_D [mA]", xMin: "0", xMax: "8", yMin: "0", yMax: "20", xStep: "1", yStep: "5", axisStyle: "box", legendPos: "top-left" },
          items: [
            { raw: "{x < Vov: k*(Vov*x - 0.5*x^2), x >= Vov: 0.5*k*Vov^2} {x >= 0}", color: C1, label: "MOSFET I_D(V_DS)" },
            { raw: "0.5*k*x^2 {x >= 0}", color: C4, lineStyle: "dashed", label: "ピンチオフ境界 V_DS = V_ov" },
            { raw: "Vov = 3", sliderMin: 1, sliderMax: 5, sliderStep: 0.2 },
            { raw: "k = 2", sliderMin: 0.5, sliderMax: 4, sliderStep: 0.2 }
          ]
        },
        {
          title: "バンドギャップと温度",
          desc: "ヴァルシュニの式によるシリコンのバンドギャップ温度依存性 Eg(T)",
          settings: { title: "シリコンのバンドギャップ Eg(T)", xLabel: "絶対温度 T [K]", yLabel: "Eg [eV]", xMin: "0", xMax: "600", yMin: "0.95", yMax: "1.20", xStep: "100", yStep: "0.05", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "1.169 - (0.000473 * x^2) / (x + 636) {x >= 0}", color: C1, label: "Si バンドギャップ Eg(T)" }
          ]
        },
        {
          title: "キャリア濃度と温度",
          desc: "真性キャリア濃度 n_i(T) の指数関数的増加（log10(n_i) 表示）",
          settings: { title: "真性キャリア濃度の対数 log₁₀(n_i)", xLabel: "温度 T [K]", yLabel: "log₁₀(n_i [cm⁻³])", xMin: "200", xMax: "600", yMin: "6", yMax: "16", xStep: "100", yStep: "2", axisStyle: "box", legendPos: "bottom-right" },
          items: [
            { raw: "15.5 + 1.5*log10(x) - (1.12 / (2*0.00008617*x))*log10(e) {x >= 100}", color: C4, label: "Si log₁₀(n_i)" }
          ]
        }
      ]
    },

    // =========================================================================
    // 8. 増幅回路
    // =========================================================================
    {
      id: "amplifier",
      name: "11. 増幅回路",
      samples: [
        {
          title: "反転増幅回路",
          desc: "ゲイン -(Rf/Rin) の反転増幅と電源電圧 ±Vsat でのクリップ飽和",
          settings: { title: "反転増幅回路の入出力伝達特性", xLabel: "入力電圧 V_in [V]", yLabel: "出力電圧 V_out [V]", xMin: "-5", xMax: "5", yMin: "-15", yMax: "15", xStep: "1", yStep: "5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "clamp(-(Rf/Rin)*x, -12, 12)", color: C1, label: "出力 V_out (飽和±12V)" },
            { raw: "x", color: C2, lineStyle: "dashed", label: "入力基準 V_in" },
            { raw: "Rf = 4", sliderMin: 1, sliderMax: 10, sliderStep: 0.5 },
            { raw: "Rin = 1", sliderMin: 0.5, sliderMax: 5, sliderStep: 0.5 }
          ]
        },
        {
          title: "非反転増幅回路",
          desc: "ゲイン (1 + Rf/R1) の同相増幅特性",
          settings: { title: "非反転増幅回路の入出力伝達特性", xLabel: "V_in [V]", yLabel: "V_out [V]", xMin: "-5", xMax: "5", yMin: "-15", yMax: "15", xStep: "1", yStep: "5", axisStyle: "origin", legendPos: "top-left" },
          items: [
            { raw: "clamp((1 + Rf/R1)*x, -12, 12)", color: C3, label: "出力 V_out = (1+Rf/R1)V_in" },
            { raw: "Rf = 3", sliderMin: 0, sliderMax: 10, sliderStep: 0.5 },
            { raw: "R1 = 1", sliderMin: 0.5, sliderMax: 5, sliderStep: 0.5 }
          ]
        },
        {
          title: "増幅率の変化",
          desc: "正弦波入力に対するゲイン A の時間波形変化",
          settings: { title: "増幅率 A による波形増幅とクリップ", xLabel: "時間 t [ms]", yLabel: "電圧 [V]", xMin: "0", xMax: "6.28", yMin: "-14", yMax: "14", xStep: "pi/2", yStep: "5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "clamp(A*sin(2*x), -12, 12)", color: C1, label: "増幅出力" },
            { raw: "sin(2*x)", color: C2, lineStyle: "dashed", label: "入力信号" },
            { raw: "A = 5", sliderMin: 1, sliderMax: 18, sliderStep: 0.5 }
          ]
        },
        {
          title: "オペアンプの周波数特性",
          desc: "GB積（ゲイン帯域幅積）一定による開ループ／閉ループ特性（横軸 log₁₀ f）",
          settings: { title: "オペアンプのボード線図 (GB積一定)", xLabel: "log₁₀(周波数 f [Hz])", yLabel: "ゲイン [dB]", xMin: "0", xMax: "7", yMin: "-10", yMax: "110", xStep: "1", yStep: "20", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "100 - 10*log10(1 + (10^x / 10)^2)", color: C1, label: "開ループゲイン (GB積=1MHz)" },
            { raw: "min(G, 100 - 10*log10(1 + (10^x / 10)^2))", color: C2, lineStyle: "dashed", label: "閉ループゲイン G[dB]" },
            { raw: "G = 40", sliderMin: 0, sliderMax: 80, sliderStep: 5 }
          ]
        },
        {
          title: "ローパスフィルタ",
          desc: "1次LPFのゲイン特性（横軸は正規化対数周波数 log₁₀(f/fc)）",
          settings: { title: "1次ローパスフィルタ (LPF) 特性", xLabel: "log₁₀(f / f_c)", yLabel: "ゲイン [dB]", xMin: "-2", xMax: "2.5", yMin: "-45", yMax: "5", xStep: "1", yStep: "10", axisStyle: "box", legendPos: "bottom-left" },
          items: [
            { raw: "-10*log10(1 + (10^x)^2)", color: C1, label: "1次LPF (-20dB/dec)" },
            { raw: "-3.01", color: C4, lineStyle: "dashed", label: "-3dB カットオフ" }
          ]
        },
        {
          title: "ハイパスフィルタ",
          desc: "1次HPFのゲイン特性（低域を遮断し高域を通過）",
          settings: { title: "1次ハイパスフィルタ (HPF) 特性", xLabel: "log₁₀(f / f_c)", yLabel: "ゲイン [dB]", xMin: "-2.5", xMax: "2", yMin: "-45", yMax: "5", xStep: "1", yStep: "10", axisStyle: "box", legendPos: "bottom-right" },
          items: [
            { raw: "20*x - 10*log10(1 + (10^x)^2)", color: C3, label: "1次HPF (+20dB/dec)" },
            { raw: "-3.01", color: C4, lineStyle: "dashed", label: "-3dB カットオフ" }
          ]
        },
        {
          title: "バンドパスフィルタ",
          desc: "Q値により通過帯域幅が変わる2次BPF特性",
          settings: { title: "バンドパスフィルタ (BPF) 特性", xLabel: "log₁₀(f / f₀)", yLabel: "ゲイン [dB]", xMin: "-1.5", xMax: "1.5", yMin: "-40", yMax: "5", xStep: "0.5", yStep: "10", axisStyle: "box", legendPos: "bottom-center" },
          items: [
            { raw: "20*log10((10^x / Q) / sqrt((1 - (10^x)^2)^2 + (10^x / Q)^2))", color: C5, label: "BPF ゲイン (Q可変)" },
            { raw: "Q = 4", sliderMin: 0.5, sliderMax: 15, sliderStep: 0.5 }
          ]
        }
      ]
    },

    // =========================================================================
    // 9. 振動・波動
    // =========================================================================
    {
      id: "waves",
      name: "13. 振動・波動",
      samples: [
        {
          title: "単振動",
          desc: "変位 x(t)=A sin(ωt)、速度 v(t)=Aω cos(ωt) の比較",
          settings: { title: "単振動の変位と速度", xLabel: "時間 t [s]", yLabel: "変位 / 速度", xMin: "0", xMax: "6.28", yMin: "-5", yMax: "5", xStep: "pi/2", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "A*sin(w*t)", color: C1, label: "変位 x(t)" },
            { raw: "A*w*cos(w*t)", color: C2, lineStyle: "dashed", label: "速度 v(t)" },
            { raw: "A = 1.5", sliderMin: 0.5, sliderMax: 3, sliderStep: 0.1 },
            { raw: "w = 2", sliderMin: 0.5, sliderMax: 4, sliderStep: 0.1 }
          ]
        },
        {
          title: "バネ振り子",
          desc: "ばね定数 k と質量 m で固有角周波数 ω = √(k/m) が決まる",
          settings: { title: "バネ振り子の運動 y(t) = A cos(√(k/m)t)", xLabel: "時間 t [s]", yLabel: "変位 y [m]", xMin: "0", xMax: "10", yMin: "-3", yMax: "3", xStep: "2", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "2*cos(sqrt(k/m)*t)", color: C1, label: "変位 y(t)" },
            { raw: "k = 10", sliderMin: 1, sliderMax: 30, sliderStep: 1 },
            { raw: "m = 1", sliderMin: 0.5, sliderMax: 5, sliderStep: 0.5 }
          ]
        },
        {
          title: "単振り子",
          desc: "糸の長さ L による周期 T = 2π√(L/g) の変化",
          settings: { title: "単振り子の振れ角 θ(t)", xLabel: "時間 t [s]", yLabel: "角度 θ [rad]", xMin: "0", xMax: "10", yMin: "-0.6", yMax: "0.6", xStep: "2", yStep: "0.2", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "0.4*cos(sqrt(9.8/L)*t)", color: C3, label: "角度 θ(t)" },
            { raw: "L = 1.5", sliderMin: 0.2, sliderMax: 5, sliderStep: 0.1 }
          ]
        },
        {
          title: "減衰振動",
          desc: "空気抵抗やダンパによる減衰振動 y = A e^(-at) cos(ωt)",
          settings: { title: "減衰振動波形", xLabel: "時間 t [s]", yLabel: "変位 y", xMin: "0", xMax: "12", yMin: "-3", yMax: "3", xStep: "2", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "2.5*e^(-a*t)*cos(w*t) {t >= 0}", color: C1, label: "減衰振動" },
            { raw: "2.5*e^(-a*t) {t >= 0}", color: C2, lineStyle: "dashed", label: "包絡線" },
            { raw: "a = 0.25", sliderMin: 0, sliderMax: 1.5, sliderStep: 0.05 },
            { raw: "w = 4", sliderMin: 1, sliderMax: 10, sliderStep: 0.2 }
          ]
        },
        {
          title: "強制振動",
          desc: "外力角周波数 w と固有角周波数 w0=3 の関係による定常振幅",
          settings: { title: "強制振動の過渡＋定常解イメージ", xLabel: "時間 t [s]", yLabel: "変位", xMin: "0", xMax: "15", yMin: "-5", yMax: "5", xStep: "3", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "(1/sqrt((9-w^2)^2 + 0.5*w^2))*sin(w*t)", color: C1, label: "強制振動応答 (w0=3)" },
            { raw: "w = 2.6", sliderMin: 0.5, sliderMax: 6, sliderStep: 0.1 }
          ]
        },
        {
          title: "共振",
          desc: "減衰 c が小さいほど ω=ω₀ で振幅が大きく跳ね上がる共振曲線",
          settings: { title: "共振倍率カーブ (ω₀ = 3)", xLabel: "外力角周波数 ω", yLabel: "振幅倍率", xMin: "0", xMax: "6", yMin: "0", yMax: "10", xStep: "1", yStep: "2", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "1 / sqrt((1 - (x/3)^2)^2 + (2*z*(x/3))^2) {x >= 0}", color: C4, label: "振幅倍率 M" },
            { raw: "z = 0.1", sliderMin: 0.05, sliderMax: 0.8, sliderStep: 0.02 }
          ]
        },
        {
          title: "うなり",
          desc: "わずかに異なる2つの周波数 w1, w2 の重ね合わせで生じるうなり",
          settings: { title: "2つの波の干渉による「うなり」", xLabel: "時間 t [s]", yLabel: "合成振幅", xMin: "0", xMax: "20", yMin: "-2.5", yMax: "2.5", xStep: "5", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "sin(w1*t) + sin(w2*t)", color: C1, label: "合成波" },
            { raw: "2*cos((w1-w2)*t/2)", color: C2, lineStyle: "dashed", label: "うなり包絡線" },
            { raw: "w1 = 6.0", sliderMin: 3, sliderMax: 12, sliderStep: 0.1 },
            { raw: "w2 = 6.6", sliderMin: 3, sliderMax: 12, sliderStep: 0.1 }
          ]
        },
        {
          title: "波の重ね合わせ",
          desc: "右へ進む波と左へ進む波の合成",
          settings: { title: "進行波と後退波の重ね合わせ", xLabel: "位置 x [m]", yLabel: "変位 y", xMin: "-4*pi", xMax: "4*pi", yMin: "-2.5", yMax: "2.5", xStep: "pi", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "sin(x - t)", color: C2, lineStyle: "dashed", label: "進行波 (+x方向)" },
            { raw: "sin(x + t)", color: C3, lineStyle: "dashed", label: "進行波 (-x方向)" },
            { raw: "sin(x - t) + sin(x + t)", color: C1, label: "合成波" },
            { raw: "t = 0.5", sliderMin: 0, sliderMax: 6.28, sliderStep: 0.1 }
          ]
        },
        {
          title: "定常波",
          desc: "腹と節の位置が変わらずその場で振動する定常波（t を ▶ 再生）",
          settings: { title: "定常波 y = 2 sin(kx) cos(ωt)", xLabel: "位置 x", yLabel: "変位 y", xMin: "0", xMax: "3*pi", yMin: "-2.5", yMax: "2.5", xStep: "pi/2", yStep: "1", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "2*sin(x)*cos(t)", color: C1, label: "定常波" },
            { raw: "2*sin(x)", color: C4, lineStyle: "dotted", label: "振幅包絡" },
            { raw: "-2*sin(x)", color: C4, lineStyle: "dotted", label: "振幅包絡(下)" },
            { raw: "t = 0", sliderMin: 0, sliderMax: 6.28, sliderStep: 0.1 }
          ]
        },
        {
          title: "ドップラー効果",
          desc: "音源の速度 v_s（音速 c=340m/s）に対する観測周波数比 f' / f",
          settings: { title: "ドップラー効果（近づく・遠ざかる）", xLabel: "音源速度 v_s [m/s] (+接近 / −遠ざかり)", yLabel: "観測周波数比 f' / f", xMin: "-250", xMax: "250", yMin: "0", yMax: "4", xStep: "50", yStep: "1", axisStyle: "box", legendPos: "top-left" },
          items: [
            { raw: "340 / (340 - x)", color: C1, label: "f' / f = c / (c - v_s)" },
            { raw: "1", color: C2, lineStyle: "dashed", label: "静止時 (1.0)" }
          ]
        }
      ]
    },

    // =========================================================================
    // 10. 制御系の応答
    // =========================================================================
    {
      id: "control",
      name: "17. 制御系の応答",
      samples: [
        {
          title: "一次遅れ系",
          desc: "伝達関数 K / (τs + 1) のステップ応答",
          settings: { title: "1次遅れ系のステップ応答", xLabel: "時間 t [s]", yLabel: "出力 y(t)", xMin: "0", xMax: "10", yMin: "-0.1", yMax: "2.5", xStep: "2", yStep: "0.5", axisStyle: "box", legendPos: "bottom-right" },
          items: [
            { raw: "K*(1 - e^(-t/tau)) {t >= 0}", color: C1, label: "応答 y(t)" },
            { raw: "K {t >= 0}", color: C2, lineStyle: "dashed", label: "目標値 K" },
            { raw: "K = 1.8", sliderMin: 0.5, sliderMax: 2.3, sliderStep: 0.1 },
            { raw: "tau = 1.5", sliderMin: 0.2, sliderMax: 5, sliderStep: 0.1 }
          ]
        },
        {
          title: "二次遅れ系",
          desc: "伝達関数 ω₀² / (s² + 2ζω₀s + ω₀²) のステップ応答",
          settings: { title: "2次遅れ系のステップ応答", xLabel: "時間 t [s]", yLabel: "出力 y(t)", xMin: "0", xMax: "10", yMin: "-0.1", yMax: "1.8", xStep: "2", yStep: "0.5", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "1 - (e^(-z*w*t)/sqrt(1-z^2))*sin(w*sqrt(1-z^2)*t + acos(z)) {t >= 0}", color: C1, label: "2次応答" },
            { raw: "1 {t >= 0}", color: C2, lineStyle: "dashed", label: "目標値 1.0" },
            { raw: "z = 0.3", sliderMin: 0.05, sliderMax: 0.95, sliderStep: 0.05 },
            { raw: "w = 2.5", sliderMin: 0.5, sliderMax: 6, sliderStep: 0.2 }
          ]
        },
        {
          title: "ステップ応答",
          desc: "1次遅れ系と2次遅れ系のステップ応答の立ち上がり比較",
          settings: { title: "ステップ応答比較（1次系 vs 2次系）", xLabel: "時間 t [s]", yLabel: "応答", xMin: "0", xMax: "10", yMin: "-0.1", yMax: "1.6", xStep: "2", yStep: "0.5", axisStyle: "box", legendPos: "bottom-right" },
          items: [
            { raw: "1 - e^(-t/1.5) {t >= 0}", color: C3, label: "1次遅れ (オーバーシュートなし)" },
            { raw: "1 - (e^(-0.35*2*t)/sqrt(1-0.35^2))*sin(2*sqrt(1-0.35^2)*t + acos(0.35)) {t >= 0}", color: C1, label: "2次遅れ (ζ=0.35)" }
          ]
        },
        {
          title: "インパルス応答",
          desc: "単位インパルス δ(t) を入力したときの1次・2次系の減衰応答",
          settings: { title: "インパルス応答比較", xLabel: "時間 t [s]", yLabel: "h(t)", xMin: "0", xMax: "10", yMin: "-1", yMax: "2.5", xStep: "2", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "e^(-t/1.5)/1.5 {t >= 0}", color: C3, label: "1次系 h(t)" },
            { raw: "(2/sqrt(1-0.25^2))*e^(-0.25*2*t)*sin(2*sqrt(1-0.25^2)*t) {t >= 0}", color: C1, label: "2次系 h(t)" }
          ]
        },
        {
          title: "オーバーシュート",
          desc: "減衰比 ζ に対する最大オーバーシュート率 Mp = exp(-πζ/√(1-ζ²))",
          settings: { title: "減衰比 ζ とオーバーシュート率 Mp", xLabel: "減衰比 ζ", yLabel: "オーバーシュート率 (1=100%)", xMin: "0", xMax: "1", yMin: "0", yMax: "1.05", xStep: "0.2", yStep: "0.2", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "e^(-pi*x / sqrt(1 - x^2)) {0 <= x < 1}", color: C4, label: "Mp(ζ)" }
          ]
        },
        {
          title: "整定時間",
          desc: "目標値±5%バンド（0.95〜1.05）に収まるまでの整定時間 Ts",
          settings: { title: "整定時間と ±5% 許容バンド", xLabel: "時間 t [s]", yLabel: "y(t)", xMin: "0", xMax: "10", yMin: "0", yMax: "1.6", xStep: "2", yStep: "0.5", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "1 - (e^(-z*3*t)/sqrt(1-z^2))*sin(3*sqrt(1-z^2)*t + acos(z)) {t >= 0}", color: C1, label: "2次応答" },
            { raw: "1.05 {t >= 0}", color: C3, lineStyle: "dashed", label: "+5% 許容上限" },
            { raw: "0.95 {t >= 0}", color: C3, lineStyle: "dashed", label: "-5% 許容下限" },
            { raw: "z = 0.25", sliderMin: 0.1, sliderMax: 0.9, sliderStep: 0.05 }
          ]
        },
        {
          title: "時定数",
          desc: "1次遅れ系における t = τ (63.2%) と初期接線の交点",
          settings: { title: "時定数 τ と初期接線", xLabel: "時間 t [s]", yLabel: "y(t)", xMin: "0", xMax: "8", yMin: "0", yMax: "1.3", xStep: "1", yStep: "0.2", axisStyle: "box", legendPos: "bottom-right" },
          items: [
            { raw: "1 - e^(-t/tau) {t >= 0}", color: C1, label: "y(t) = 1 - e^(-t/τ)" },
            { raw: "t/tau {0 <= t <= tau}", color: C2, lineStyle: "dashed", label: "初期接線 (t=τで1到達)" },
            { raw: "tau = 2", sliderMin: 0.5, sliderMax: 4, sliderStep: 0.2 }
          ]
        },
        {
          title: "減衰係数の比較",
          desc: "ζ = 0.1, 0.4, 0.7 のステップ応答の比較（最適設計目安 ζ≈0.7）",
          settings: { title: "減衰比 ζ = 0.1, 0.4, 0.7 の比較", xLabel: "時間 t [s]", yLabel: "y(t)", xMin: "0", xMax: "10", yMin: "0", yMax: "1.8", xStep: "2", yStep: "0.5", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "1 - (e^(-0.1*2*t)/sqrt(1-0.01))*sin(2*sqrt(1-0.01)*t + acos(0.1)) {t >= 0}", color: C4, label: "ζ = 0.1 (振動大)" },
            { raw: "1 - (e^(-0.4*2*t)/sqrt(1-0.16))*sin(2*sqrt(1-0.16)*t + acos(0.4)) {t >= 0}", color: C2, label: "ζ = 0.4" },
            { raw: "1 - (e^(-0.7*2*t)/sqrt(1-0.49))*sin(2*sqrt(1-0.49)*t + acos(0.7)) {t >= 0}", color: C3, label: "ζ = 0.7 (最適付近)" }
          ]
        }
      ]
    },

    // =========================================================================
    // 11. 信号処理
    // =========================================================================
    {
      id: "signal_processing",
      name: "19. 信号処理",
      samples: [
        {
          title: "フーリエ変換",
          desc: "時間領域の矩形パルス rect(t) と周波数領域の sinc(f) スペクトル",
          settings: { title: "矩形パルスのフーリエ変換ペア", xLabel: "t / f", yLabel: "振幅", xMin: "-4", xMax: "4", yMin: "-0.4", yMax: "1.3", xStep: "1", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "rect(x)", color: C2, lineStyle: "dashed", label: "時間信号 rect(t)" },
            { raw: "sinc(x)", color: C1, label: "スペクトル sinc(f)" }
          ]
        },
        {
          title: "フーリエ級数",
          desc: "のこぎり波のフーリエ級数展開（奇・偶すべての高調波を含む）",
          settings: { title: "のこぎり波のフーリエ級数", xLabel: "x", yLabel: "f(x)", xMin: "-pi", xMax: "2*pi", yMin: "-1.5", yMax: "1.5", xStep: "pi/2", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "saw(x)", color: C2, lineStyle: "dashed", label: "理想のこぎり波" },
            { raw: "(2/pi)*(sin(x) - sin(2x)/2 + sin(3x)/3 - sin(4x)/4 + sin(5x)/5)", color: C1, label: "5次部分和" }
          ]
        },
        {
          title: "FFT",
          desc: "2つの周波数成分 (f1=2, f2=5) を含む合成信号の振幅スペクトル風表示",
          settings: { title: "合成波の周波数スペクトル（FFTイメージ）", xLabel: "周波数 f [Hz]", yLabel: "スペクトル強度", xMin: "0", xMax: "8", yMin: "0", yMax: "1.3", xStep: "1", yStep: "0.5", axisStyle: "box", legendPos: "top-right" },
          items: [
            { raw: "1.0*e^(-((x-2)/0.12)^2) + 0.6*e^(-((x-5)/0.12)^2) {x >= 0}", color: C1, label: "スペクトルピーク (2Hz, 5Hz)" }
          ]
        },
        {
          title: "矩形波の周波数成分",
          desc: "基本波 sin x と第3・第5高調波の個別寄与",
          settings: { title: "矩形波を構成する奇数次高調波", xLabel: "x", yLabel: "振幅", xMin: "0", xMax: "2*pi", yMin: "-1.5", yMax: "1.5", xStep: "pi/2", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "(4/pi)*sin(x)", color: C1, label: "基本波 (4/π)sin x" },
            { raw: "(4/(3*pi))*sin(3x)", color: C2, lineStyle: "dashed", label: "第3高調波" },
            { raw: "(4/(5*pi))*sin(5x)", color: C3, lineStyle: "dotted", label: "第5高調波" }
          ]
        },
        {
          title: "三角波の周波数成分",
          desc: "係数が 1/n² で減衰するため第3高調波まででも高精度",
          settings: { title: "三角波のフーリエ級数合成", xLabel: "x", yLabel: "振幅", xMin: "-pi", xMax: "2*pi", yMin: "-1.4", yMax: "1.4", xStep: "pi/2", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "tri(x)", color: C2, lineStyle: "dashed", label: "理想三角波" },
            { raw: "(8/pi^2)*(sin(x) - sin(3x)/9 + sin(5x)/25)", color: C1, label: "3項合成" }
          ]
        },
        {
          title: "サンプリング定理",
          desc: "信号周波数 f とサンプリング周波数 fs >= 2f の標本化イメージ",
          settings: { title: "標本化と折り返し限界 (fs = 2f)", xLabel: "時間 t", yLabel: "振幅", xMin: "0", xMax: "4", yMin: "-1.5", yMax: "1.5", xStep: "0.5", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "sin(2*pi*f*t)", color: C1, label: "原信号 sin(2πft)" },
            { raw: "sin(2*pi*f*floor(fs*t)/fs)", color: C2, lineStyle: "dashed", label: "サンプル・ホールド" },
            { raw: "f = 1", sliderMin: 0.5, sliderMax: 3, sliderStep: 0.25 },
            { raw: "fs = 8", sliderMin: 2, sliderMax: 20, sliderStep: 1 }
          ]
        },
        {
          title: "エイリアシング",
          desc: "高い周波数 f=4.5Hz を fs=5Hz で標本化すると低い偽の波 (0.5Hz) に見える",
          settings: { title: "エイリアシング（折り返し雑音）", xLabel: "時間 t [s]", yLabel: "振幅", xMin: "0", xMax: "2", yMin: "-1.4", yMax: "1.4", xStep: "0.5", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "sin(2*pi*4.5*t)", color: C2, lineStyle: "dashed", label: "元の高周波 (4.5Hz)" },
            { raw: "sin(-2*pi*0.5*t)", color: C4, label: "エイリアス偽信号 (0.5Hz)" }
          ]
        },
        {
          title: "ローパスフィルタによるノイズ除去",
          desc: "高周波ノイズの乗った信号から低周波成分のみを取り出す",
          settings: { title: "LPFによるノイズ除去イメージ", xLabel: "時間 t", yLabel: "振幅", xMin: "0", xMax: "6.28", yMin: "-2", yMax: "2", xStep: "pi/2", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "sin(x) + A*sin(15x)", color: C2, label: "ノイズ混入信号" },
            { raw: "sin(x)", color: C1, label: "LPF後のクリーン信号" },
            { raw: "A = 0.45", sliderMin: 0, sliderMax: 1.0, sliderStep: 0.05 }
          ]
        },
        {
          title: "畳み込み",
          desc: "2つの矩形波 rect(t) の畳み込み結果である三角関数 ∧(t)",
          settings: { title: "2つの矩形波の畳み込み (rect * rect = tri)", xLabel: "t", yLabel: "振幅", xMin: "-2.5", xMax: "2.5", yMin: "-0.2", yMax: "1.3", xStep: "0.5", yStep: "0.5", axisStyle: "origin", legendPos: "top-right" },
          items: [
            { raw: "rect(x)", color: C2, lineStyle: "dashed", label: "矩形波 rect(t)" },
            { raw: "max(0, 1 - abs(x))", color: C1, label: "畳み込み結果 (三角パルス)" }
          ]
        }
      ]
    }
  ];

  global.SampleCatalog = {
    categories: SAMPLE_CATEGORIES
  };
})(window);
