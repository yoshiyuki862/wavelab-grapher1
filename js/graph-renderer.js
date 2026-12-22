/* ==========================================================================
   WaveLab Grapher — graph-renderer.js
   Canvas 60fps 描画 ＆ ベクター SVG エクスポート共通シーングラフ・描画エンジン
   ========================================================================== */
(function (global) {
  "use strict";

  const MP = global.MathParser;

  // テーマ別カラーパレット定義
  const PALETTES = {
    dark: {
      bg: "#080d17",
      gridMajor: "rgba(148, 163, 184, 0.19)",
      gridMinor: "rgba(148, 163, 184, 0.065)",
      axis: "#cbd5e1",
      boxBorder: "#475569",
      title: "#f1f5f9",
      subtitle: "#94a3b8",
      axisLabel: "#e2e8f0",
      tickText: "#94a3b8",
      tickLabelBg: "rgba(8, 13, 23, 0.78)",
      legendBg: "rgba(18, 26, 42, 0.90)",
      legendBorder: "#334155",
      legendText: "#e2e8f0",
      featureDot: "#94a3b8",
      featureDotActive: "#f8fafc",
      pinBg: "rgba(18, 26, 42, 0.94)",
      pinBorder: "#475569",
      pinText: "#f1f5f9"
    },
    light: {
      bg: "#ffffff",
      gridMajor: "rgba(15, 23, 42, 0.14)",
      gridMinor: "rgba(15, 23, 42, 0.055)",
      axis: "#1e293b",
      boxBorder: "#334155",
      title: "#0f172a",
      subtitle: "#475569",
      axisLabel: "#0f172a",
      tickText: "#334155",
      tickLabelBg: "rgba(255, 255, 255, 0.84)",
      legendBg: "rgba(255, 255, 255, 0.93)",
      legendBorder: "#cbd5e1",
      legendText: "#0f172a",
      featureDot: "#64748b",
      featureDotActive: "#0f172a",
      pinBg: "rgba(255, 255, 255, 0.96)",
      pinBorder: "#94a3b8",
      pinText: "#0f172a"
    },
    midnight: {
      bg: "#0b0918",
      gridMajor: "rgba(167, 139, 250, 0.19)",
      gridMinor: "rgba(167, 139, 250, 0.07)",
      axis: "#ddd6fe",
      boxBorder: "#5b4f96",
      title: "#f3f1ff",
      subtitle: "#a5b4fc",
      axisLabel: "#ede9fe",
      tickText: "#a5b4fc",
      tickLabelBg: "rgba(11, 9, 24, 0.8)",
      legendBg: "rgba(23, 20, 46, 0.92)",
      legendBorder: "#463f7d",
      legendText: "#f3f1ff",
      featureDot: "#a5b4fc",
      featureDotActive: "#ffffff",
      pinBg: "rgba(23, 20, 46, 0.95)",
      pinBorder: "#6d5fb8",
      pinText: "#f3f1ff"
    },
    paper: {
      bg: "#fdfaf2",
      gridMajor: "rgba(120, 102, 70, 0.22)",
      gridMinor: "rgba(120, 102, 70, 0.08)",
      axis: "#2d2922",
      boxBorder: "#524b3f",
      title: "#2d2922",
      subtitle: "#655c4c",
      axisLabel: "#2d2922",
      tickText: "#524b3f",
      tickLabelBg: "rgba(253, 250, 242, 0.86)",
      legendBg: "rgba(250, 246, 235, 0.94)",
      legendBorder: "#c4b89c",
      legendText: "#2d2922",
      featureDot: "#7e7565",
      featureDotActive: "#2d2922",
      pinBg: "rgba(250, 246, 235, 0.96)",
      pinBorder: "#bcae91",
      pinText: "#2d2922"
    },
    forest: {
      bg: "#07100d",
      gridMajor: "rgba(110, 231, 183, 0.16)",
      gridMinor: "rgba(110, 231, 183, 0.055)",
      axis: "#a7f3d0",
      boxBorder: "#376150",
      title: "#ecfdf5",
      subtitle: "#6ee7b7",
      axisLabel: "#d1fae5",
      tickText: "#6ee7b7",
      tickLabelBg: "rgba(7, 16, 13, 0.8)",
      legendBg: "rgba(17, 33, 27, 0.92)",
      legendBorder: "#376150",
      legendText: "#ecfdf5",
      featureDot: "#6ee7b7",
      featureDotActive: "#ffffff",
      pinBg: "rgba(17, 33, 27, 0.95)",
      pinBorder: "#376150",
      pinText: "#ecfdf5"
    },
    sunset: {
      bg: "#120b0f",
      gridMajor: "rgba(251, 146, 60, 0.16)",
      gridMinor: "rgba(251, 146, 60, 0.055)",
      axis: "#fed7aa",
      boxBorder: "#694157",
      title: "#fdf2f8",
      subtitle: "#d6b2c5",
      axisLabel: "#ffedd5",
      tickText: "#fdba74",
      tickLabelBg: "rgba(18, 11, 15, 0.8)",
      legendBg: "rgba(36, 22, 30, 0.92)",
      legendBorder: "#694157",
      legendText: "#fdf2f8",
      featureDot: "#fdba74",
      featureDotActive: "#ffffff",
      pinBg: "rgba(36, 22, 30, 0.95)",
      pinBorder: "#694157",
      pinText: "#fdf2f8"
    }
  };

  /** 自動主目盛りステップ（1, 2, 5 × 10^n） */
  function computeNiceStep(span, targetTicks) {
    if (!Number.isFinite(span) || span <= 0) return 1;
    const raw = span / Math.max(2, targetTicks || 8);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    let step;
    if (norm < 1.5) step = 1;
    else if (norm < 3.2) step = 2;
    else if (norm < 7.2) step = 5;
    else step = 10;
    return step * mag;
  }

  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtCoord(v) {
    if (!Number.isFinite(v)) return "—";
    if (Math.abs(v) < 1e-10) return "0";
    if (Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3) return v.toExponential(3);
    return Number(v.toFixed(4)).toString();
  }

  function getDashArray(lineStyle) {
    if (lineStyle === "dashed") return [8, 5];
    if (lineStyle === "dotted") return [2.5, 4.5];
    return [];
  }

  // =========================================================================
  // 1. 共通シーンジオメトリ構築（Canvas / SVG 完全共通）
  // =========================================================================
  function buildScene(opts) {
    const W = Math.max(200, opts.width);
    const H = Math.max(160, opts.height);
    const settings = opts.settings;
    const items = opts.compiledItems || [];
    const paramEnv = opts.paramEnv || {};
    const userFuncs = opts.userFuncs || {};
    const themeName = PALETTES[opts.theme] ? opts.theme : "dark";
    const pal = PALETTES[themeName];
    const transparentBg = !!opts.transparentBg;

    const baseFs = parseFloat(settings.fontSize) || 13.5;
    const hasTitle = !!(settings.title && settings.title.trim());
    const hasSub = !!(settings.subtitle && settings.subtitle.trim());
    const axisStyle = settings.axisStyle || "origin"; // "origin" | "box" | "both"
    const isBoxed = axisStyle === "box" || axisStyle === "both";
    const showOriginAxes = axisStyle === "origin" || axisStyle === "both";

    // 余白の動的計算（原点軸モード時は四隅の余白を最小限にして領域いっぱいまで描画）
    let padTop = isBoxed ? 12 : 4;
    if (hasTitle) padTop += baseFs * 1.55 + 6;
    if (hasSub) padTop += baseFs * 1.1 + 4;

    const hasXLabel = !!(settings.xLabel && settings.xLabel.trim());
    const hasYLabel = !!(settings.yLabel && settings.yLabel.trim());

    let padLeft = isBoxed ? 52 : 4;
    if (isBoxed && hasYLabel) padLeft += baseFs * 1.35;
    let padBottom = isBoxed ? 36 : 4;
    if (isBoxed && hasXLabel) padBottom += baseFs * 1.25;
    const padRight = isBoxed ? 12 : 4;

    const px0 = padLeft;
    const py0 = padTop;
    const pw = Math.max(60, W - padLeft - padRight);
    const ph = Math.max(60, H - padTop - padBottom);

    let xMin = settings.xMin;
    let xMax = settings.xMax;
    let yMin = settings.yMin;
    let yMax = settings.yMax;
    if (!(xMax > xMin)) { xMin = -10; xMax = 10; }
    if (!(yMax > yMin)) { yMin = -6; yMax = 6; }

    function mapX(x) {
      return px0 + ((x - xMin) / (xMax - xMin)) * pw;
    }
    function mapY(y) {
      return py0 + ph - ((y - yMin) / (yMax - yMin)) * ph;
    }
    function unmapX(px) {
      return xMin + ((px - px0) / pw) * (xMax - xMin);
    }
    function unmapY(py) {
      return yMin + ((py0 + ph - py) / ph) * (yMax - yMin);
    }

    // 主目盛り・補助目盛りの生成
    let xStep = settings.xStepValue;
    if (!xStep || xStep <= 0 || (xMax - xMin) / xStep > 160) {
      xStep = computeNiceStep(xMax - xMin, Math.max(4, Math.floor(pw / 85)));
    }
    let yStep = settings.yStepValue;
    if (!yStep || yStep <= 0 || (yMax - yMin) / yStep > 160) {
      yStep = computeNiceStep(yMax - yMin, Math.max(4, Math.floor(ph / 65)));
    }

    const fmtX = MP.createTickFormatter(xStep, settings.xStepRaw);
    const fmtY = MP.createTickFormatter(yStep, settings.yStepRaw);

    const xMinorDiv = Math.max(1, parseInt(settings.xMinor, 10) || 1);
    const yMinorDiv = Math.max(1, parseInt(settings.yMinor, 10) || 1);

    const xMajorTicks = [];
    const xMinorLines = [];
    const kXStart = Math.floor(xMin / xStep) - 1;
    const kXEnd = Math.ceil(xMax / xStep) + 1;
    for (let k = kXStart; k <= kXEnd; k++) {
      const xv = k * xStep;
      if (xv >= xMin - 1e-10 && xv <= xMax + 1e-10) {
        xMajorTicks.push({ val: xv, px: mapX(xv), label: fmtX(xv), isZero: Math.abs(xv) < xStep * 1e-6 });
      }
      if (xMinorDiv > 1) {
        const subStep = xStep / xMinorDiv;
        for (let m = 1; m < xMinorDiv; m++) {
          const xSub = xv + m * subStep;
          if (xSub > xMin && xSub < xMax) {
            xMinorLines.push(mapX(xSub));
          }
        }
      }
    }

    const yMajorTicks = [];
    const yMinorLines = [];
    const kYStart = Math.floor(yMin / yStep) - 1;
    const kYEnd = Math.ceil(yMax / yStep) + 1;
    for (let k = kYStart; k <= kYEnd; k++) {
      const yv = k * yStep;
      if (yv >= yMin - 1e-10 && yv <= yMax + 1e-10) {
        yMajorTicks.push({ val: yv, py: mapY(yv), label: fmtY(yv), isZero: Math.abs(yv) < yStep * 1e-6 });
      }
      if (yMinorDiv > 1) {
        const subStep = yStep / yMinorDiv;
        for (let m = 1; m < yMinorDiv; m++) {
          const ySub = yv + m * subStep;
          if (ySub > yMin && ySub < yMax) {
            yMinorLines.push(mapY(ySub));
          }
        }
      }
    }

    // 原点スクリーン座標（クランプ位置も計算）
    const originPx = mapX(0);
    const originPy = mapY(0);
    const xAxisPy = Math.min(py0 + ph, Math.max(py0, originPy));
    const yAxisPx = Math.min(px0 + pw, Math.max(px0, originPx));

    // =======================================================================
    // 各数式の曲線・領域・点データを生成
    // =======================================================================
    const shapes = [];
    const legendEntries = [];
    const explicitCurvesForFeatures = [];
    const integralHandles = [];

    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      if (!item.visible || !item.parsed || item.parsed.kind === "empty" || item.parsed.kind === "param_def") {
        continue;
      }

      const p = item.parsed;
      const color = item.color;
      const lineWidth = item.lineWidth || 2.5;
      const lineStyle = item.lineStyle || "solid";
      const legendName = (item.label && item.label.trim()) || item.raw.trim();

      if (p.kind === "explicit_y" || p.kind === "func_def" || p.kind === "inequality_y") {
        const sampled = sampleExplicitY(p, xMin, xMax, yMin, yMax, pw, mapX, mapY, paramEnv, userFuncs);
        if (p.kind === "inequality_y") {
          const isStrict = p.ineqOp === "<" || p.ineqOp === ">";
          const fillToTop = p.ineqOp === ">" || p.ineqOp === ">=";
          shapes.push({
            type: "ineq_y",
            segments: sampled.segments,
            fillYEdge: fillToTop ? py0 : py0 + ph,
            color: color,
            lineWidth: lineWidth,
            dash: isStrict ? [7, 5] : getDashArray(lineStyle)
          });
        } else {
          shapes.push({
            type: "polylines",
            segments: sampled.segments,
            color: color,
            lineWidth: lineWidth,
            dash: getDashArray(lineStyle)
          });
          explicitCurvesForFeatures.push({
            item: item,
            parsed: p,
            xs: sampled.rawXs,
            ys: sampled.rawYs
          });
        }
        legendEntries.push({ label: legendName, color: color, dash: p.kind === "inequality_y" && (p.ineqOp === "<" || p.ineqOp === ">") ? [7, 5] : getDashArray(lineStyle) });
      } else if (p.kind === "explicit_x") {
        const segs = sampleExplicitX(p, xMin, xMax, yMin, yMax, ph, mapX, mapY, paramEnv, userFuncs);
        shapes.push({
          type: "polylines",
          segments: segs,
          color: color,
          lineWidth: lineWidth,
          dash: getDashArray(lineStyle)
        });
        legendEntries.push({ label: legendName, color: color, dash: getDashArray(lineStyle) });
      } else if (p.kind === "parametric") {
        const t0 = Number.isFinite(item.tMin) ? item.tMin : 0;
        const t1 = Number.isFinite(item.tMax) ? item.tMax : 2 * Math.PI;
        const segs = sampleParametric(p, t0, t1, xMin, xMax, yMin, yMax, mapX, mapY, paramEnv, userFuncs);
        shapes.push({
          type: "polylines",
          segments: segs,
          color: color,
          lineWidth: lineWidth,
          dash: getDashArray(lineStyle)
        });
        legendEntries.push({ label: legendName, color: color, dash: getDashArray(lineStyle) });
      } else if (p.kind === "polar") {
        const th0 = Number.isFinite(item.tMin) ? item.tMin : 0;
        const th1 = Number.isFinite(item.tMax) ? item.tMax : 2 * Math.PI;
        const segs = samplePolar(p, th0, th1, xMin, xMax, yMin, yMax, mapX, mapY, paramEnv, userFuncs);
        shapes.push({
          type: "polylines",
          segments: segs,
          color: color,
          lineWidth: lineWidth,
          dash: getDashArray(lineStyle)
        });
        legendEntries.push({ label: legendName, color: color, dash: getDashArray(lineStyle) });
      } else if (p.kind === "implicit" || p.kind === "inequality_xy") {
        const ms = sampleImplicitMarchingSquares(p, xMin, xMax, yMin, yMax, mapX, mapY, paramEnv, userFuncs);
        if (p.kind === "inequality_xy") {
          shapes.push({
            type: "ineq_cells",
            rects: ms.shadedRects,
            color: color
          });
        }
        const isStrict = p.kind === "inequality_xy" && (p.ineqOp === "<" || p.ineqOp === ">");
        shapes.push({
          type: "polylines",
          segments: ms.segments,
          color: color,
          lineWidth: lineWidth,
          dash: isStrict ? [7, 5] : getDashArray(lineStyle)
        });
        legendEntries.push({ label: legendName, color: color, dash: isStrict ? [7, 5] : getDashArray(lineStyle) });
      } else if (p.kind === "integral_area") {
        const bounds = p.evalBounds(paramEnv, userFuncs);
        const rawA = bounds[0];
        const rawB = bounds[1];
        const a = Math.min(rawA, rawB);
        const b = Math.max(rawA, rawB);
        if (Number.isFinite(rawA) && Number.isFinite(rawB)) {
          const handleY = mapY(0);
          const clampedHandleY = Math.max(py0 + 18, Math.min(py0 + ph - 18, handleY));
          integralHandles.push(
            { itemId: item.id, boundSide: "a", val: rawA, px: mapX(rawA), py: clampedHandleY, color: color },
            { itemId: item.id, boundSide: "b", val: rawB, px: mapX(rawB), py: clampedHandleY, color: color }
          );
        }
        if (Number.isFinite(a) && Number.isFinite(b) && b > a) {
          const N = 260;
          const dx = (b - a) / N;
          const polyPts = [];
          for (let k = 0; k <= N; k++) {
            const xv = a + k * dx;
            const yv = p.evalIntegrand(xv, paramEnv, userFuncs);
            if (Number.isFinite(yv)) {
              polyPts.push([mapX(xv), mapY(yv)]);
            }
          }
          if (polyPts.length >= 2) {
            shapes.push({
              type: "ineq_y",
              segments: [polyPts],
              fillYEdge: mapY(0),
              color: color,
              lineWidth: lineWidth,
              dash: getDashArray(lineStyle)
            });
          }
        }
        legendEntries.push({ label: legendName, color: color, dash: getDashArray(lineStyle) });
      } else if (p.kind === "points") {
        const pts = p.evalPoints(paramEnv, userFuncs);
        const screenPts = [];
        for (let k = 0; k < pts.length; k++) {
          const xv = pts[k][0];
          const yv = pts[k][1];
          if (Number.isFinite(xv) && Number.isFinite(yv)) {
            screenPts.push({
              x: xv,
              y: yv,
              px: mapX(xv),
              py: mapY(yv),
              showLabel: item.showPointLabel !== false
            });
          }
        }
        shapes.push({
          type: "points",
          points: screenPts,
          color: color,
          radius: Math.max(4.5, lineWidth * 1.8)
        });
        legendEntries.push({ label: legendName, color: color, isPoint: true });
      }
    }

    // =======================================================================
    // 実験データ系列（CSV読込）：散布図・平滑線・直線・近似曲線
    // =======================================================================
    const dataSeriesList = opts.dataSeries || [];
    const DT = global.DataTools;
    for (let di = 0; di < dataSeriesList.length; di++) {
      const ds = dataSeriesList[di];
      if (!ds || !ds.visible) continue;
      const pts = [];
      for (let i = 0; i < ds.xs.length; i++) {
        if (Number.isFinite(ds.xs[i]) && Number.isFinite(ds.ys[i])) pts.push({ x: ds.xs[i], y: ds.ys[i] });
      }
      if (pts.length === 0) continue;
      const dsColor = ds.color || "#0ea5e9";
      const plotType = ds.plotType || "markers";
      const dsName = ds.name || "データ";

      if ((plotType === "smooth" || plotType === "line") && pts.length >= 2) {
        const sorted = pts.slice().sort(function (a, b) { return a.x - b.x; });
        let lx = sorted.map(function (p) { return p.x; });
        let ly = sorted.map(function (p) { return p.y; });
        if (plotType === "smooth" && lx.length >= 3 && DT) {
          if (!ds._smooth || ds._smoothN !== lx.length) {
            ds._smooth = DT.smoothCurve(lx, ly, 20);
            ds._smoothN = lx.length;
          }
          lx = ds._smooth.xs;
          ly = ds._smooth.ys;
        }
        const seg = [];
        for (let i = 0; i < lx.length; i++) seg.push([mapX(lx[i]), mapY(ly[i])]);
        shapes.push({ type: "polylines", segments: [seg], color: dsColor, lineWidth: ds.lineWidth || 2, dash: [] });
      }

      if (ds.showMarkers !== false) {
        shapes.push({
          type: "markers",
          points: pts.map(function (p) { return [mapX(p.x), mapY(p.y)]; }),
          color: dsColor,
          shape: ds.markerShape || "circle",
          size: ds.markerSize || 5,
          hollow: !!ds.hollow
        });
      }
      legendEntries.push({
        label: dsName,
        color: dsColor,
        isPoint: plotType === "markers",
        dash: []
      });

      if (ds.trend && ds.trend !== "none" && DT) {
        if (!ds._fit || ds._fitKey !== ds.trend + ":" + pts.length) {
          ds._fit = DT.fitModel(ds.trend, ds.xs, ds.ys);
          ds._fitKey = ds.trend + ":" + pts.length;
        }
        if (ds._fit && ds._fit.ok) {
          let fxMin = Infinity;
          let fxMax = -Infinity;
          for (let i = 0; i < pts.length; i++) {
            if (pts[i].x < fxMin) fxMin = pts[i].x;
            if (pts[i].x > fxMax) fxMax = pts[i].x;
          }
          const ext = (fxMax - fxMin) * (ds.trendExtend ? 0.15 : 0);
          fxMin -= ext;
          fxMax += ext;
          const NF = 240;
          const fseg = [];
          const fsegs = [];
          for (let i = 0; i <= NF; i++) {
            const fx = fxMin + ((fxMax - fxMin) * i) / NF;
            const fy = ds._fit.predict(fx);
            if (Number.isFinite(fy)) {
              fseg.push([mapX(fx), mapY(fy)]);
            } else if (fseg.length > 1) {
              fsegs.push(fseg.splice(0));
            } else {
              fseg.length = 0;
            }
          }
          if (fseg.length > 1) fsegs.push(fseg);
          shapes.push({ type: "polylines", segments: fsegs, color: dsColor, lineWidth: 2, dash: [8, 5] });
          const eqLabel = ds.showEquation === false
            ? dsName + " 近似"
            : dsName + " 近似: " + ds._fit.equation + "  R²=" + ds._fit.r2.toFixed(4);
          legendEntries.push({ label: eqLabel, color: dsColor, dash: [8, 5] });
        }
      }
    }

    // 特徴点（切片・極値・複数グラフ間の交点）の検出
    // ※常時表示OFF時もクリック／タップで表示できるよう常に検出しておく
    const featurePoints = detectFeaturePoints(explicitCurvesForFeatures, xMin, xMax, yMin, yMax, mapX, mapY, paramEnv, userFuncs);

    return {
      W: W,
      H: H,
      px0: px0,
      py0: py0,
      pw: pw,
      ph: ph,
      xMin: xMin,
      xMax: xMax,
      yMin: yMin,
      yMax: yMax,
      xStep: xStep,
      yStep: yStep,
      mapX: mapX,
      mapY: mapY,
      unmapX: unmapX,
      unmapY: unmapY,
      originPx: originPx,
      originPy: originPy,
      xAxisPy: xAxisPy,
      yAxisPx: yAxisPx,
      isBoxed: isBoxed,
      showOriginAxes: showOriginAxes,
      xMajorTicks: xMajorTicks,
      yMajorTicks: yMajorTicks,
      xMinorLines: xMinorLines,
      yMinorLines: yMinorLines,
      shapes: shapes,
      legendEntries: legendEntries,
      featurePoints: featurePoints,
      explicitCurves: explicitCurvesForFeatures,
      integralHandles: integralHandles,
      settings: settings,
      pal: pal,
      baseFs: baseFs,
      transparentBg: transparentBg
    };
  }

  // =========================================================================
  // 2. 各種曲線サンプリング＆漸近線不連続点分割アルゴリズム
  // =========================================================================
  function sampleExplicitY(parsed, xMin, xMax, yMin, yMax, pw, mapX, mapY, paramEnv, userFuncs) {
    const N = Math.max(900, Math.min(2400, Math.round(pw * 1.8)));
    const dx = (xMax - xMin) / N;
    const ySpan = yMax - yMin;
    const yClipMargin = ySpan * 6;

    const rawXs = new Float64Array(N + 1);
    const rawYs = new Float64Array(N + 1);
    const segments = [];
    let curr = [];

    for (let i = 0; i <= N; i++) {
      const x = xMin + i * dx;
      const y = parsed.evalY(x, paramEnv, userFuncs);
      rawXs[i] = x;
      rawYs[i] = y;

      if (!Number.isFinite(y) || Math.abs(y - (yMin + yMax) * 0.5) > yClipMargin) {
        if (curr.length > 1) segments.push(curr);
        curr = [];
        continue;
      }

      if (i > 0 && curr.length > 0) {
        const prevY = rawYs[i - 1];
        const jump = Math.abs(y - prevY);
        // 漸近線（例: tan(x), 1/x）やステップ関数（step(x), floor(x)）のジャンプ判定
        if (jump > ySpan * 0.45) {
          const midX = x - 0.5 * dx;
          const midY = parsed.evalY(midX, paramEnv, userFuncs);
          const minEnd = Math.min(prevY, y);
          const maxEnd = Math.max(prevY, y);
          // 中点が両端の間になければ極（漸近線）、または非常に急峻な段差なら分割
          if (!Number.isFinite(midY) || midY < minEnd || midY > maxEnd || jump > ySpan * 1.3) {
            if (curr.length > 1) segments.push(curr);
            curr = [];
          }
        }
      }

      curr.push([mapX(x), mapY(y)]);
    }
    if (curr.length > 1) segments.push(curr);

    return { segments: segments, rawXs: rawXs, rawYs: rawYs };
  }

  function sampleExplicitX(parsed, xMin, xMax, yMin, yMax, ph, mapX, mapY, paramEnv, userFuncs) {
    const N = Math.max(800, Math.round(ph * 1.8));
    const dy = (yMax - yMin) / N;
    const xSpan = xMax - xMin;
    const xClipMargin = xSpan * 6;
    const segments = [];
    let curr = [];
    let prevX = NaN;

    for (let i = 0; i <= N; i++) {
      const y = yMin + i * dy;
      const x = parsed.evalX(y, paramEnv, userFuncs);
      if (!Number.isFinite(x) || Math.abs(x - (xMin + xMax) * 0.5) > xClipMargin) {
        if (curr.length > 1) segments.push(curr);
        curr = [];
        prevX = NaN;
        continue;
      }
      if (curr.length > 0 && Math.abs(x - prevX) > xSpan * 0.8) {
        if (curr.length > 1) segments.push(curr);
        curr = [];
      }
      curr.push([mapX(x), mapY(y)]);
      prevX = x;
    }
    if (curr.length > 1) segments.push(curr);
    return segments;
  }

  function sampleParametric(parsed, t0, t1, xMin, xMax, yMin, yMax, mapX, mapY, paramEnv, userFuncs) {
    if (!(t1 > t0)) return [];
    const N = 1400;
    const dt = (t1 - t0) / N;
    const xSpan = xMax - xMin;
    const ySpan = yMax - yMin;
    const segments = [];
    let curr = [];
    let prev = null;

    for (let i = 0; i <= N; i++) {
      const t = t0 + i * dt;
      const xy = parsed.evalXY(t, paramEnv, userFuncs);
      const x = xy[0];
      const y = xy[1];
      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        Math.abs(x - (xMin + xMax) * 0.5) > xSpan * 8 ||
        Math.abs(y - (yMin + yMax) * 0.5) > ySpan * 8
      ) {
        if (curr.length > 1) segments.push(curr);
        curr = [];
        prev = null;
        continue;
      }
      if (prev && (Math.abs(x - prev[0]) > xSpan * 1.2 || Math.abs(y - prev[1]) > ySpan * 1.2)) {
        if (curr.length > 1) segments.push(curr);
        curr = [];
      }
      curr.push([mapX(x), mapY(y)]);
      prev = [x, y];
    }
    if (curr.length > 1) segments.push(curr);
    return segments;
  }

  function samplePolar(parsed, th0, th1, xMin, xMax, yMin, yMax, mapX, mapY, paramEnv, userFuncs) {
    if (!(th1 > th0)) return [];
    const N = 1400;
    const dth = (th1 - th0) / N;
    const xSpan = xMax - xMin;
    const ySpan = yMax - yMin;
    const segments = [];
    let curr = [];
    let prev = null;

    for (let i = 0; i <= N; i++) {
      const th = th0 + i * dth;
      const r = parsed.evalR(th, paramEnv, userFuncs);
      if (!Number.isFinite(r)) {
        if (curr.length > 1) segments.push(curr);
        curr = [];
        prev = null;
        continue;
      }
      const x = r * Math.cos(th);
      const y = r * Math.sin(th);
      if (
        Math.abs(x - (xMin + xMax) * 0.5) > xSpan * 8 ||
        Math.abs(y - (yMin + yMax) * 0.5) > ySpan * 8
      ) {
        if (curr.length > 1) segments.push(curr);
        curr = [];
        prev = null;
        continue;
      }
      if (prev && (Math.abs(x - prev[0]) > xSpan * 1.2 || Math.abs(y - prev[1]) > ySpan * 1.2)) {
        if (curr.length > 1) segments.push(curr);
        curr = [];
      }
      curr.push([mapX(x), mapY(y)]);
      prev = [x, y];
    }
    if (curr.length > 1) segments.push(curr);
    return segments;
  }

  /**
   * 陰関数 F(x,y) - G(x,y) = 0 のマーチングスクエア法等高線抽出
   */
  function sampleImplicitMarchingSquares(parsed, xMin, xMax, yMin, yMax, mapX, mapY, paramEnv, userFuncs) {
    const NX = 115;
    const NY = 115;
    const dx = (xMax - xMin) / NX;
    const dy = (yMax - yMin) / NY;
    const grid = new Float64Array((NX + 1) * (NY + 1));

    for (let j = 0; j <= NY; j++) {
      const y = yMin + j * dy;
      for (let i = 0; i <= NX; i++) {
        const x = xMin + i * dx;
        grid[j * (NX + 1) + i] = parsed.evalDiff(x, y, paramEnv, userFuncs);
      }
    }

    function interpEdge(x1, y1, v1, x2, y2, v2) {
      let t = Math.abs(v1 - v2) < 1e-15 ? 0.5 : v1 / (v1 - v2);
      t = Math.max(0, Math.min(1, t));
      let xm = x1 + t * (x2 - x1);
      let ym = y1 + t * (y2 - y1);
      // 1回セカント補正を入れて滑らかさと精度を向上
      const vm = parsed.evalDiff(xm, ym, paramEnv, userFuncs);
      if (Number.isFinite(vm)) {
        if ((v1 > 0) !== (vm > 0)) {
          const s = Math.abs(v1 - vm) < 1e-15 ? 0.5 : v1 / (v1 - vm);
          xm = x1 + Math.max(0, Math.min(1, s)) * (xm - x1);
          ym = y1 + Math.max(0, Math.min(1, s)) * (ym - y1);
        } else {
          const s = Math.abs(vm - v2) < 1e-15 ? 0.5 : vm / (vm - v2);
          xm = xm + Math.max(0, Math.min(1, s)) * (x2 - xm);
          ym = ym + Math.max(0, Math.min(1, s)) * (y2 - ym);
        }
      }
      return [mapX(xm), mapY(ym)];
    }

    const rawSegs = [];
    const shadedRects = [];
    const isIneq = parsed.kind === "inequality_xy";
    const op = parsed.ineqOp;

    for (let j = 0; j < NY; j++) {
      const y0 = yMin + j * dy;
      const y1 = y0 + dy;
      for (let i = 0; i < NX; i++) {
        const x0 = xMin + i * dx;
        const x1 = x0 + dx;

        const v00 = grid[j * (NX + 1) + i];
        const v10 = grid[j * (NX + 1) + i + 1];
        const v11 = grid[(j + 1) * (NX + 1) + i + 1];
        const v01 = grid[(j + 1) * (NX + 1) + i];

        if (!Number.isFinite(v00) || !Number.isFinite(v10) || !Number.isFinite(v11) || !Number.isFinite(v01)) {
          continue;
        }

        if (isIneq) {
          const vc = 0.25 * (v00 + v10 + v11 + v01);
          const match =
            (op === "<" && vc < 0) ||
            (op === "<=" && vc <= 0) ||
            (op === ">" && vc > 0) ||
            (op === ">=" && vc >= 0);
          if (match) {
            const pxL = mapX(x0);
            const pxR = mapX(x1);
            const pyT = mapY(y1);
            const pyB = mapY(y0);
            shadedRects.push([pxL, pyT, pxR - pxL + 0.6, pyB - pyT + 0.6]);
          }
        }

        let mask = 0;
        if (v00 > 0) mask |= 1;
        if (v10 > 0) mask |= 2;
        if (v11 > 0) mask |= 4;
        if (v01 > 0) mask |= 8;
        if (mask === 0 || mask === 15) continue;

        // 極（1/x などの符号反転）を除外するため値ジャンプが大きすぎるセルをスキップ
        const maxAbs = Math.max(Math.abs(v00), Math.abs(v10), Math.abs(v11), Math.abs(v01));
        if (maxAbs > 1e7) continue;

        const eBottom = (mask & 1) !== ((mask >> 1) & 1) ? interpEdge(x0, y0, v00, x1, y0, v10) : null;
        const eRight = ((mask >> 1) & 1) !== ((mask >> 2) & 1) ? interpEdge(x1, y0, v10, x1, y1, v11) : null;
        const eTop = ((mask >> 2) & 1) !== ((mask >> 3) & 1) ? interpEdge(x0, y1, v01, x1, y1, v11) : null;
        const eLeft = ((mask >> 3) & 1) !== (mask & 1) ? interpEdge(x0, y0, v00, x0, y1, v01) : null;

        switch (mask) {
          case 1:
          case 14:
            rawSegs.push([eLeft, eBottom]);
            break;
          case 2:
          case 13:
            rawSegs.push([eBottom, eRight]);
            break;
          case 3:
          case 12:
            rawSegs.push([eLeft, eRight]);
            break;
          case 4:
          case 11:
            rawSegs.push([eRight, eTop]);
            break;
          case 6:
          case 9:
            rawSegs.push([eBottom, eTop]);
            break;
          case 7:
          case 8:
            rawSegs.push([eLeft, eTop]);
            break;
          case 5:
          case 10: {
            const center = 0.25 * (v00 + v10 + v11 + v01);
            if ((mask === 5 && center > 0) || (mask === 10 && center <= 0)) {
              rawSegs.push([eLeft, eTop]);
              rawSegs.push([eBottom, eRight]);
            } else {
              rawSegs.push([eLeft, eBottom]);
              rawSegs.push([eRight, eTop]);
            }
            break;
          }
        }
      }
    }

    return {
      segments: chainSegments(rawSegs),
      shadedRects: shadedRects
    };
  }

  /** ばらばらの微小線分を連結されたポリラインに変換（SVG出力を軽量＆滑らかにするため） */
  function chainSegments(rawSegs) {
    if (rawSegs.length === 0) return [];
    const keyOf = function (pt) {
      return Math.round(pt[0] * 10) + "," + Math.round(pt[1] * 10);
    };
    const adj = new Map();
    const used = new Uint8Array(rawSegs.length);

    for (let i = 0; i < rawSegs.length; i++) {
      const k0 = keyOf(rawSegs[i][0]);
      const k1 = keyOf(rawSegs[i][1]);
      if (!adj.has(k0)) adj.set(k0, []);
      if (!adj.has(k1)) adj.set(k1, []);
      adj.get(k0).push({ idx: i, end: 1 });
      adj.get(k1).push({ idx: i, end: 0 });
    }

    const polylines = [];
    for (let i = 0; i < rawSegs.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      const line = [rawSegs[i][0], rawSegs[i][1]];

      // 前方へ延長
      let growing = true;
      while (growing) {
        growing = false;
        const tail = line[line.length - 1];
        const list = adj.get(keyOf(tail));
        if (!list) break;
        for (let k = 0; k < list.length; k++) {
          const cand = list[k];
          if (!used[cand.idx]) {
            used[cand.idx] = 1;
            line.push(rawSegs[cand.idx][cand.end]);
            growing = true;
            break;
          }
        }
      }
      // 後方へ延長
      growing = true;
      while (growing) {
        growing = false;
        const head = line[0];
        const list = adj.get(keyOf(head));
        if (!list) break;
        for (let k = 0; k < list.length; k++) {
          const cand = list[k];
          if (!used[cand.idx]) {
            used[cand.idx] = 1;
            line.unshift(rawSegs[cand.idx][cand.end]);
            growing = true;
            break;
          }
        }
      }
      polylines.push(line);
    }
    return polylines;
  }

  // =========================================================================
  // 3. 特徴点（零点・Y切片・極大/極小・複数グラフの交点）自動検出
  // =========================================================================
  function refineRoot(fn, a, b) {
    let fa = fn(a);
    let fb = fn(b);
    if (!Number.isFinite(fa) || !Number.isFinite(fb)) return null;
    if (Math.abs(fa) < 1e-12) return a;
    if (Math.abs(fb) < 1e-12) return b;
    if ((fa > 0) === (fb > 0)) return null;

    let lo = a;
    let hi = b;
    for (let it = 0; it < 32; it++) {
      const mid = 0.5 * (lo + hi);
      const fm = fn(mid);
      if (!Number.isFinite(fm)) return null;
      if (Math.abs(fm) < 1e-11 || hi - lo < 1e-10) {
        // 漸近線チェック（左右の差が異常に大きい極を除外）
        if (Math.abs(fn(mid + 1e-7) - fn(mid - 1e-7)) > 1.0) return null;
        return mid;
      }
      if ((fa > 0) !== (fm > 0)) {
        hi = mid;
        fb = fm;
      } else {
        lo = mid;
        fa = fm;
      }
    }
    return 0.5 * (lo + hi);
  }

  function refineExtremum(fn, a, b, isMax) {
    const gr = (Math.sqrt(5) - 1) / 2;
    let c = b - gr * (b - a);
    let d = a + gr * (b - a);
    for (let it = 0; it < 28; it++) {
      const fc = fn(c);
      const fd = fn(d);
      if (!Number.isFinite(fc) || !Number.isFinite(fd)) return null;
      if (isMax ? fc > fd : fc < fd) {
        b = d;
        d = c;
        c = b - gr * (b - a);
      } else {
        a = c;
        c = d;
        d = a + gr * (b - a);
      }
    }
    return 0.5 * (a + b);
  }

  function detectFeaturePoints(curves, xMin, xMax, yMin, yMax, mapX, mapY, paramEnv, userFuncs) {
    const pts = [];
    const maxFeatures = 80;

    function addPoint(x, y, kind, color) {
      if (pts.length >= maxFeatures) return;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      if (x < xMin || x > xMax || y < yMin || y > yMax) return;
      const px = mapX(x);
      const py = mapY(y);
      // 重複点の統合（画面上で5px以内かつ値がほぼ同一ならスキップ）
      for (let i = 0; i < pts.length; i++) {
        if (Math.hypot(pts[i].px - px, pts[i].py - py) < 5) {
          if (kind === "交点") pts[i].kind = "交点";
          return;
        }
      }
      pts.push({ x: x, y: y, px: px, py: py, kind: kind, color: color });
    }

    // 1) 各曲線の Y切片・X切片（根）・極値
    for (let c = 0; c < curves.length; c++) {
      const cv = curves[c];
      const fn = function (x) { return cv.parsed.evalY(x, paramEnv, userFuncs); };

      // Y切片 (x = 0)
      if (xMin <= 0 && xMax >= 0) {
        const y0 = fn(0);
        addPoint(0, y0, "y切片", cv.item.color);
      }

      const xs = cv.xs;
      const ys = cv.ys;
      for (let i = 0; i < xs.length - 1; i++) {
        const y1 = ys[i];
        const y2 = ys[i + 1];
        if (!Number.isFinite(y1) || !Number.isFinite(y2)) continue;

        // X切片 (y = 0)
        if ((y1 === 0) || ((y1 > 0) !== (y2 > 0) && Math.abs(y2 - y1) < (yMax - yMin) * 0.5)) {
          const rx = refineRoot(fn, xs[i], xs[i + 1]);
          if (rx !== null) addPoint(rx, 0, "x切片", cv.item.color);
        }

        // 極大・極小
        if (i > 0 && Number.isFinite(ys[i - 1])) {
          const y0 = ys[i - 1];
          if (y1 > y0 && y1 > y2 && y1 - Math.min(y0, y2) > 1e-9) {
            const ex = refineExtremum(fn, xs[i - 1], xs[i + 1], true);
            if (ex !== null) addPoint(ex, fn(ex), "極大値", cv.item.color);
          } else if (y1 < y0 && y1 < y2 && Math.max(y0, y2) - y1 > 1e-9) {
            const ex = refineExtremum(fn, xs[i - 1], xs[i + 1], false);
            if (ex !== null) addPoint(ex, fn(ex), "極小値", cv.item.color);
          }
        }
      }
    }

    // 2) 異なる2曲線間の交点
    for (let i = 0; i < curves.length; i++) {
      for (let j = i + 1; j < curves.length; j++) {
        const c1 = curves[i];
        const c2 = curves[j];
        const xs = c1.xs;
        const diffFn = function (x) {
          return c1.parsed.evalY(x, paramEnv, userFuncs) - c2.parsed.evalY(x, paramEnv, userFuncs);
        };
        for (let k = 0; k < xs.length - 1; k++) {
          const d1 = c1.ys[k] - c2.ys[k];
          const d2 = c1.ys[k + 1] - c2.ys[k + 1];
          if (!Number.isFinite(d1) || !Number.isFinite(d2)) continue;
          if (Math.abs(d1) < 1e-11 || ((d1 > 0) !== (d2 > 0) && Math.abs(d2 - d1) < (yMax - yMin) * 0.6)) {
            const ix = refineRoot(diffFn, xs[k], xs[k + 1]);
            if (ix !== null) {
              const iy = c1.parsed.evalY(ix, paramEnv, userFuncs);
              addPoint(ix, iy, "交点", c1.item.color);
            }
          }
        }
      }
    }

    return pts;
  }

  // =========================================================================
  // 4. Canvas 描画バックエンド（インタラクティブ表示 ＆ 高解像度PNG出力用）
  // =========================================================================
  function drawSceneToCanvas(ctx, scene, uiOverlay) {
    const W = scene.W;
    const H = scene.H;
    const pal = scene.pal;
    const s = scene.settings;
    const px0 = scene.px0;
    const py0 = scene.py0;
    const pw = scene.pw;
    const ph = scene.ph;
    const fs = scene.baseFs;
    const fontStack = "'Segoe UI', 'Hiragino Sans', 'Yu Gothic UI', sans-serif";
    const mathFontStack = "'KaTeX_Main', 'STIX Two Math', 'Cambria Math', 'Times New Roman', serif";
    const monoStack = "'KaTeX_Main', 'STIX Two Math', 'Cambria Math', 'Consolas', serif";

    ctx.clearRect(0, 0, W, H);
    if (!scene.transparentBg) {
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);
    }

    // タイトル・サブタイトル描画
    let headerY = 14;
    if (s.title && s.title.trim()) {
      ctx.fillStyle = pal.title;
      ctx.font = "700 " + Math.round(fs * 1.26) + "px " + fontStack;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(s.title.trim(), px0 + pw / 2, headerY);
      headerY += fs * 1.45 + 3;
    }
    if (s.subtitle && s.subtitle.trim()) {
      ctx.fillStyle = pal.subtitle;
      ctx.font = "500 " + Math.round(fs * 0.92) + "px " + fontStack;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(s.subtitle.trim(), px0 + pw / 2, headerY);
    }

    // プロット領域内のグリッド・曲線描画（クリップ）
    ctx.save();
    ctx.beginPath();
    ctx.rect(px0, py0, pw, ph);
    ctx.clip();

    // 補助グリッド
    if (s.showMinorGrid) {
      ctx.strokeStyle = pal.gridMinor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < scene.xMinorLines.length; i++) {
        const xp = scene.xMinorLines[i];
        ctx.moveTo(xp, py0);
        ctx.lineTo(xp, py0 + ph);
      }
      for (let j = 0; j < scene.yMinorLines.length; j++) {
        const yp = scene.yMinorLines[j];
        ctx.moveTo(px0, yp);
        ctx.lineTo(px0 + pw, yp);
      }
      ctx.stroke();
    }

    // 主グリッド
    if (s.showMajorGrid) {
      ctx.strokeStyle = pal.gridMajor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < scene.xMajorTicks.length; i++) {
        const xp = scene.xMajorTicks[i].px;
        ctx.moveTo(xp, py0);
        ctx.lineTo(xp, py0 + ph);
      }
      for (let j = 0; j < scene.yMajorTicks.length; j++) {
        const yp = scene.yMajorTicks[j].py;
        ctx.moveTo(px0, yp);
        ctx.lineTo(px0 + pw, yp);
      }
      ctx.stroke();
    }

    // 原点交差軸（矢印付き）
    if (scene.showOriginAxes) {
      ctx.strokeStyle = pal.axis;
      ctx.fillStyle = pal.axis;
      ctx.lineWidth = 1.6;

      if (scene.originPy >= py0 && scene.originPy <= py0 + ph) {
        ctx.beginPath();
        ctx.moveTo(px0, scene.originPy);
        ctx.lineTo(px0 + pw, scene.originPy);
        ctx.stroke();
        // 右端矢印
        if (!scene.isBoxed) {
          ctx.beginPath();
          ctx.moveTo(px0 + pw, scene.originPy);
          ctx.lineTo(px0 + pw - 8, scene.originPy - 4);
          ctx.lineTo(px0 + pw - 8, scene.originPy + 4);
          ctx.closePath();
          ctx.fill();
        }
      }
      if (scene.originPx >= px0 && scene.originPx <= px0 + pw) {
        ctx.beginPath();
        ctx.moveTo(scene.originPx, py0);
        ctx.lineTo(scene.originPx, py0 + ph);
        ctx.stroke();
        // 上端矢印
        if (!scene.isBoxed) {
          ctx.beginPath();
          ctx.moveTo(scene.originPx, py0);
          ctx.lineTo(scene.originPx - 4, py0 + 8);
          ctx.lineTo(scene.originPx + 4, py0 + 8);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // 曲線・不等式塗り・座標点
    for (let sIdx = 0; sIdx < scene.shapes.length; sIdx++) {
      const sh = scene.shapes[sIdx];
      if (sh.type === "ineq_y") {
        ctx.save();
        ctx.fillStyle = sh.color;
        ctx.globalAlpha = 0.16;
        for (let k = 0; k < sh.segments.length; k++) {
          const seg = sh.segments[k];
          if (seg.length < 2) continue;
          ctx.beginPath();
          ctx.moveTo(seg[0][0], sh.fillYEdge);
          for (let m = 0; m < seg.length; m++) ctx.lineTo(seg[m][0], seg[m][1]);
          ctx.lineTo(seg[seg.length - 1][0], sh.fillYEdge);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        drawCanvasPolylines(ctx, sh.segments, sh.color, sh.lineWidth, sh.dash);
      } else if (sh.type === "ineq_cells") {
        ctx.save();
        ctx.fillStyle = sh.color;
        ctx.globalAlpha = 0.17;
        for (let r = 0; r < sh.rects.length; r++) {
          const rc = sh.rects[r];
          ctx.fillRect(rc[0], rc[1], rc[2], rc[3]);
        }
        ctx.restore();
      } else if (sh.type === "polylines") {
        drawCanvasPolylines(ctx, sh.segments, sh.color, sh.lineWidth, sh.dash);
      } else if (sh.type === "markers") {
        drawMarkersCanvas(ctx, sh, pal.bg);
      } else if (sh.type === "points") {
        for (let k = 0; k < sh.points.length; k++) {
          const pt = sh.points[k];
          ctx.beginPath();
          ctx.fillStyle = sh.color;
          ctx.strokeStyle = pal.bg;
          ctx.lineWidth = 2;
          ctx.arc(pt.px, pt.py, sh.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (pt.showLabel) {
            const lbl = "(" + fmtCoord(pt.x) + ", " + fmtCoord(pt.y) + ")";
            drawPinBadgeCanvas(ctx, pt.px, pt.py - 10, lbl, pal, fs * 0.85, sh.color);
          }
        }
      }
    }

    // 原点交差モード時の目盛りラベル（グラフ内部の軸沿い）
    if (!scene.isBoxed && s.showTickLabels) {
      ctx.font = Math.round(fs * 0.85) + "px " + monoStack;
      // X軸目盛り
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const ty = Math.min(py0 + ph - fs * 1.15, Math.max(py0 + 4, scene.xAxisPy + 5));
      for (let i = 0; i < scene.xMajorTicks.length; i++) {
        const tk = scene.xMajorTicks[i];
        if (tk.isZero && scene.originPx >= px0 && scene.originPx <= px0 + pw) continue;
        if (tk.px < px0 + 16 || tk.px > px0 + pw - 16) continue;
        drawHaloTextCanvas(ctx, tk.label, tk.px, ty, pal.tickText, pal.tickLabelBg);
      }
      // Y軸目盛り
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const tx = Math.max(px0 + 34, Math.min(px0 + pw - 6, scene.yAxisPx - 6));
      for (let j = 0; j < scene.yMajorTicks.length; j++) {
        const tk = scene.yMajorTicks[j];
        if (tk.isZero && scene.originPy >= py0 && scene.originPy <= py0 + ph) continue;
        if (tk.py < py0 + 12 || tk.py > py0 + ph - 12) continue;
        drawHaloTextCanvas(ctx, tk.label, tx, tk.py, pal.tickText, pal.tickLabelBg);
      }
      // 原点 "0"
      if (scene.originPx >= px0 + 18 && scene.originPx <= px0 + pw - 12 && scene.originPy >= py0 + 12 && scene.originPy <= py0 + ph - 18) {
        ctx.textAlign = "right";
        ctx.textBaseline = "top";
        drawHaloTextCanvas(ctx, "0", scene.originPx - 5, scene.originPy + 4, pal.tickText, pal.tickLabelBg);
      }
    }

    // 原点交差モード時の軸端ラベル（X軸右端・Y軸上端）
    const axScale = parseFloat(s.axisLabelScale) || 1;
    if (!scene.isBoxed) {
      ctx.fillStyle = pal.axisLabel;
      if (s.xLabel && s.xLabel.trim()) {
        const xl = s.xLabel.trim();
        const isMathVar = /^[a-zA-Z]$/.test(xl);
        ctx.font = (isMathVar ? "italic " : "700 ") + Math.round(fs * (isMathVar ? 1.18 : 0.96) * axScale) + "px " + (isMathVar ? "'KaTeX_Math', " + mathFontStack : fontStack);
        ctx.textAlign = "right";
        ctx.textBaseline = scene.xAxisPy > py0 + 26 ? "bottom" : "top";
        const ly = scene.xAxisPy > py0 + 26 ? scene.xAxisPy - 7 : scene.xAxisPy + 8;
        drawHaloTextCanvas(ctx, xl, px0 + pw - 10, ly, pal.axisLabel, pal.tickLabelBg);
      }
      if (s.yLabel && s.yLabel.trim()) {
        const yl = s.yLabel.trim();
        const isMathVar = /^[a-zA-Z]$/.test(yl);
        ctx.font = (isMathVar ? "italic " : "700 ") + Math.round(fs * (isMathVar ? 1.18 : 0.96) * axScale) + "px " + (isMathVar ? "'KaTeX_Math', " + mathFontStack : fontStack);
        ctx.textAlign = scene.yAxisPx < px0 + pw - 80 ? "left" : "right";
        ctx.textBaseline = "top";
        const lx = scene.yAxisPx < px0 + pw - 80 ? scene.yAxisPx + 9 : scene.yAxisPx - 9;
        drawHaloTextCanvas(ctx, yl, lx, py0 + 6, pal.axisLabel, pal.tickLabelBg);
      }
    }

    // 特徴点ドット＆ピン留め座標バッジ
    const pinnedList = (uiOverlay && uiOverlay.pinnedPoints) || [];
    for (let i = 0; i < scene.featurePoints.length; i++) {
      const fp = scene.featurePoints[i];
      const isHovered = uiOverlay && uiOverlay.activeFeature === fp;
      // 常時表示がOFFのときは、ホバー中の特徴点のみ表示する
      if (!s.showFeatures && !isHovered) continue;
      ctx.beginPath();
      ctx.fillStyle = isHovered ? pal.featureDotActive : pal.featureDot;
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = 1.6;
      ctx.arc(fp.px, fp.py, isHovered ? 5.2 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // ピン留めされた座標ラベル（PNG/SVG出力にも反映可能）
    for (let i = 0; i < pinnedList.length; i++) {
      const pp = pinnedList[i];
      const px = scene.mapX(pp.x);
      const py = scene.mapY(pp.y);
      if (px >= px0 && px <= px0 + pw && py >= py0 && py <= py0 + ph) {
        ctx.beginPath();
        ctx.fillStyle = pp.color || pal.featureDotActive;
        ctx.strokeStyle = pal.bg;
        ctx.lineWidth = 2;
        ctx.arc(px, py, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const txt = (pp.kind ? pp.kind + " " : "") + "(" + fmtCoord(pp.x) + ", " + fmtCoord(pp.y) + ")";
        drawPinBadgeCanvas(ctx, px, py - 10, txt, pal, fs * 0.85, pp.color);
      }
    }

    // 定積分の範囲ドラッグハンドル（x = a, x = b の境界縦線＋つまみ）
    if (scene.integralHandles && scene.integralHandles.length > 0) {
      for (let ih = 0; ih < scene.integralHandles.length; ih++) {
        const hd = scene.integralHandles[ih];
        if (hd.px < px0 - 10 || hd.px > px0 + pw + 10) continue;
        ctx.save();
        ctx.strokeStyle = hd.color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(hd.px, py0);
        ctx.lineTo(hd.px, py0 + ph);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.fillStyle = pal.bg;
        ctx.strokeStyle = hd.color;
        ctx.lineWidth = 2.4;
        ctx.arc(hd.px, hd.py, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = hd.color;
        ctx.font = "700 10px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(hd.boundSide + "=" + fmtCoord(hd.val), hd.px, hd.py - 10);
        ctx.restore();
      }
    }

    // マウスホバー時の曲線追跡ドット（UI上のみ）
    if (uiOverlay && uiOverlay.curveHover) {
      const ch = uiOverlay.curveHover;
      ctx.beginPath();
      ctx.fillStyle = ch.color;
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = 2;
      ctx.arc(ch.px, ch.py, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore(); // クリップ終了

    // 外枠ボックス軸モードの枠線・外側目盛り数値・外側軸タイトル
    if (scene.isBoxed) {
      ctx.strokeStyle = pal.boxBorder;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(px0, py0, pw, ph);

      // 内向き目盛りひげ線
      ctx.beginPath();
      for (let i = 0; i < scene.xMajorTicks.length; i++) {
        const xp = scene.xMajorTicks[i].px;
        ctx.moveTo(xp, py0 + ph);
        ctx.lineTo(xp, py0 + ph - 5);
        ctx.moveTo(xp, py0);
        ctx.lineTo(xp, py0 + 5);
      }
      for (let j = 0; j < scene.yMajorTicks.length; j++) {
        const yp = scene.yMajorTicks[j].py;
        ctx.moveTo(px0, yp);
        ctx.lineTo(px0 + 5, yp);
        ctx.moveTo(px0 + pw, yp);
        ctx.lineTo(px0 + pw - 5, yp);
      }
      ctx.stroke();

      if (s.showTickLabels) {
        ctx.fillStyle = pal.tickText;
        ctx.font = Math.round(fs * 0.86) + "px " + monoStack;

        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        for (let i = 0; i < scene.xMajorTicks.length; i++) {
          const tk = scene.xMajorTicks[i];
          ctx.fillText(tk.label, tk.px, py0 + ph + 6);
        }

        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        for (let j = 0; j < scene.yMajorTicks.length; j++) {
          const tk = scene.yMajorTicks[j];
          ctx.fillText(tk.label, px0 - 7, tk.py);
        }
      }

      ctx.fillStyle = pal.axisLabel;
      ctx.font = "700 " + Math.round(fs * 0.98 * axScale) + "px " + fontStack;
      if (s.xLabel && s.xLabel.trim()) {
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(s.xLabel.trim(), px0 + pw / 2, H - 5);
      }
      if (s.yLabel && s.yLabel.trim()) {
        ctx.save();
        ctx.translate(15, py0 + ph / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(s.yLabel.trim(), 0, 0);
        ctx.restore();
      }
    }

    // 凡例（レジェンド）ボックス描画
    if (s.legendPos && s.legendPos !== "none" && scene.legendEntries.length > 0) {
      drawLegendCanvas(ctx, scene, fontStack);
    }
  }

  /** マーカー形状の幾何（Canvas / SVG 共通） */
  function markerGeometry(shape, cx, cy, r) {
    if (shape === "square") {
      return { poly: [[cx - r, cy - r], [cx + r, cy - r], [cx + r, cy + r], [cx - r, cy + r]] };
    }
    if (shape === "diamond") {
      const d = r * 1.3;
      return { poly: [[cx, cy - d], [cx + d, cy], [cx, cy + d], [cx - d, cy]] };
    }
    if (shape === "triangle") {
      return { poly: [[cx, cy - r * 1.2], [cx + r * 1.1, cy + r * 0.9], [cx - r * 1.1, cy + r * 0.9]] };
    }
    if (shape === "cross") {
      return { lines: [[cx - r, cy - r, cx + r, cy + r], [cx - r, cy + r, cx + r, cy - r]] };
    }
    if (shape === "plus") {
      return { lines: [[cx - r * 1.2, cy, cx + r * 1.2, cy], [cx, cy - r * 1.2, cx, cy + r * 1.2]] };
    }
    return { circle: true };
  }

  function drawMarkersCanvas(ctx, sh, bgColor) {
    ctx.save();
    const r = sh.size;
    for (let i = 0; i < sh.points.length; i++) {
      const cx = sh.points[i][0];
      const cy = sh.points[i][1];
      const g = markerGeometry(sh.shape, cx, cy, r);
      ctx.beginPath();
      if (g.lines) {
        ctx.strokeStyle = sh.color;
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        for (let k = 0; k < g.lines.length; k++) {
          ctx.moveTo(g.lines[k][0], g.lines[k][1]);
          ctx.lineTo(g.lines[k][2], g.lines[k][3]);
        }
        ctx.stroke();
        continue;
      }
      if (g.circle) {
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      } else {
        ctx.moveTo(g.poly[0][0], g.poly[0][1]);
        for (let k = 1; k < g.poly.length; k++) ctx.lineTo(g.poly[k][0], g.poly[k][1]);
        ctx.closePath();
      }
      if (sh.hollow) {
        ctx.fillStyle = bgColor;
        ctx.fill();
        ctx.strokeStyle = sh.color;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = sh.color;
        ctx.fill();
        ctx.strokeStyle = bgColor;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function markersToSvg(sh, bgColor) {
    const r = sh.size;
    const parts = [];
    for (let i = 0; i < sh.points.length; i++) {
      const cx = sh.points[i][0];
      const cy = sh.points[i][1];
      const g = markerGeometry(sh.shape, cx, cy, r);
      if (g.lines) {
        let d = "";
        for (let k = 0; k < g.lines.length; k++) {
          d += "M" + g.lines[k][0].toFixed(2) + " " + g.lines[k][1].toFixed(2) + "L" + g.lines[k][2].toFixed(2) + " " + g.lines[k][3].toFixed(2);
        }
        parts.push('    <path d="' + d + '" stroke="' + sh.color + '" stroke-width="2.2" stroke-linecap="round" fill="none"/>');
        continue;
      }
      const fill = sh.hollow ? bgColor : sh.color;
      const stroke = sh.hollow ? sh.color : bgColor;
      const sw = sh.hollow ? 2 : 1;
      if (g.circle) {
        parts.push('    <circle cx="' + cx.toFixed(2) + '" cy="' + cy.toFixed(2) + '" r="' + r + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '"/>');
      } else {
        const pts = g.poly.map(function (p) { return p[0].toFixed(2) + "," + p[1].toFixed(2); }).join(" ");
        parts.push('    <polygon points="' + pts + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '"/>');
      }
    }
    return parts.join("\n");
  }

  function drawCanvasPolylines(ctx, segments, color, lineWidth, dash) {
    if (!segments || segments.length === 0) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (dash && dash.length > 0) ctx.setLineDash(dash);

    ctx.beginPath();
    for (let s = 0; s < segments.length; s++) {
      const seg = segments[s];
      if (seg.length < 2) continue;
      ctx.moveTo(seg[0][0], seg[0][1]);
      for (let i = 1; i < seg.length; i++) {
        ctx.lineTo(seg[i][0], seg[i][1]);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawHaloTextCanvas(ctx, text, x, y, textCol, bgCol) {
    const m = ctx.measureText(text);
    const w = m.width + 6;
    const h = 15;
    let rx = x - 3;
    if (ctx.textAlign === "center") rx = x - w / 2;
    else if (ctx.textAlign === "right") rx = x - w + 3;

    let ry = y - 1;
    if (ctx.textBaseline === "middle") ry = y - h / 2;
    else if (ctx.textBaseline === "bottom") ry = y - h + 1;

    if (!bgCol || bgCol !== "transparent") {
      ctx.fillStyle = bgCol;
      ctx.fillRect(rx, ry, w, h);
    }
    ctx.fillStyle = textCol;
    ctx.fillText(text, x, y);
  }

  function drawPinBadgeCanvas(ctx, cx, bottomY, text, pal, fontSize, accentCol) {
    ctx.save();
    ctx.font = "600 " + Math.round(fontSize) + "px 'Consolas', 'Segoe UI', sans-serif";
    const tw = ctx.measureText(text).width;
    const bw = tw + 14;
    const bh = fontSize + 9;
    const bx = cx - bw / 2;
    const by = bottomY - bh;

    ctx.fillStyle = pal.pinBg;
    ctx.strokeStyle = accentCol || pal.pinBorder;
    ctx.lineWidth = 1.3;
    roundRectPath(ctx, bx, by, bw, bh, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.pinText;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, cx, by + bh / 2 + 0.5);
    ctx.restore();
  }

  /**
   * 凡例文字列から `^` を取り除き、通常部分と上付き指数部分のラン配列に分解する
   */
  function parseLegendMathRuns(raw) {
    let s = String(raw || "").trim();
    // int(body, a, b) -> ∫[a→b] body dx
    s = s.replace(/\bint\(([^,()]+(?:\([^()]*\))?),\s*([^,]+),\s*([^)]+)\)/g, "∫[$2→$3] $1 dx");
    s = s.replace(/\bpi\b/g, "π").replace(/\btheta\b/g, "θ").replace(/-/g, "−");

    const runs = [];
    let i = 0;
    let buf = "";
    while (i < s.length) {
      if (s[i] === "^") {
        if (buf) { runs.push({ text: buf, sup: false }); buf = ""; }
        i++;
        if (i < s.length && s[i] === "(") {
          let d = 1, j = i + 1;
          while (j < s.length && d > 0) {
            if (s[j] === "(") d++;
            else if (s[j] === ")") d--;
            j++;
          }
          const inner = d === 0 ? s.slice(i + 1, j - 1) : s.slice(i + 1);
          if (inner) runs.push({ text: inner, sup: true });
          i = j;
        } else {
          let j = i;
          if (j < s.length && (s[j] === "−" || s[j] === "+")) j++;
          while (j < s.length && /[a-zA-Z0-9.]/.test(s[j])) j++;
          const expTxt = s.slice(i, j);
          if (expTxt) runs.push({ text: expTxt, sup: true });
          i = j;
        }
      } else {
        buf += s[i];
        i++;
      }
    }
    if (buf) runs.push({ text: buf, sup: false });
    return runs;
  }

  /**
   * 凡例テキストを「通常/上付き」かつ「関数ローマン(KaTeX_Main) / 変数イタリック(KaTeX_Math)」のトークンに分解
   */
  function tokenizeLegendMathText(text, isSup) {
    const fnWords = new Set(["sin", "cos", "tan", "sec", "csc", "cot", "asin", "acos", "atan", "arcsin", "arccos", "arctan", "sinh", "cosh", "tanh", "ln", "log", "exp", "sqrt", "dx"]);
    const tokens = [];
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (/[a-zA-Z]/.test(ch)) {
        let j = i + 1;
        while (j < text.length && /[a-zA-Z]/.test(text[j])) j++;
        const word = text.slice(i, j);
        if (fnWords.has(word)) {
          tokens.push({ text: word, sup: isSup, italic: false });
        } else {
          // 変数列は1文字ずつイタリック数式フォントで描画
          for (let k = 0; k < word.length; k++) {
            tokens.push({ text: word[k], sup: isSup, italic: true });
          }
        }
        i = j;
      } else {
        let j = i + 1;
        while (j < text.length && !/[a-zA-Z]/.test(text[j])) j++;
        tokens.push({ text: text.slice(i, j), sup: isSup, italic: false });
        i = j;
      }
    }
    return tokens;
  }

  function drawLegendCanvas(ctx, scene, fontStack) {
    const entries = scene.legendEntries;
    const fs = Math.round(scene.baseFs * 0.96);
    const supFs = Math.round(fs * 0.72);
    const mainFont = "'KaTeX_Main', 'STIX Two Math', 'Cambria Math', " + fontStack;
    const mathItalicFont = "'KaTeX_Math', 'STIX Two Math', 'Cambria Math', serif";
    ctx.save();

    const parsedRunsList = entries.map(function (ent) {
      const rawRuns = parseLegendMathRuns(ent.label);
      const styled = [];
      for (let r = 0; r < rawRuns.length; r++) {
        const sub = tokenizeLegendMathText(rawRuns[r].text, rawRuns[r].sup);
        for (let s = 0; s < sub.length; s++) styled.push(sub[s]);
      }
      return styled;
    });

    function getRunFont(tok) {
      const size = tok.sup ? supFs : fs;
      return tok.italic ? "italic " + size + "px " + mathItalicFont : size + "px " + mainFont;
    }

    let maxTextW = 0;
    for (let i = 0; i < parsedRunsList.length; i++) {
      let w = 0;
      const runs = parsedRunsList[i];
      for (let r = 0; r < runs.length; r++) {
        ctx.font = getRunFont(runs[r]);
        w += ctx.measureText(runs[r].text).width;
      }
      if (w > maxTextW) maxTextW = w;
    }

    const rowH = fs + 10;
    const boxW = Math.min(scene.pw - 24, Math.max(100, maxTextW + 46));
    const boxH = entries.length * rowH + 12;
    const margin = 12;
    const pos = scene.settings.legendPos;

    const bx = pos.indexOf("left") !== -1 ? scene.px0 + margin : scene.px0 + scene.pw - boxW - margin;
    const by = pos.indexOf("bottom") !== -1 ? scene.py0 + scene.ph - boxH - margin : scene.py0 + margin;

    ctx.fillStyle = scene.pal.legendBg;
    ctx.strokeStyle = scene.pal.legendBorder;
    ctx.lineWidth = 1;
    roundRectPath(ctx, bx, by, boxW, boxH, 7);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < entries.length; i++) {
      const ent = entries[i];
      const cy = by + 7 + i * rowH + rowH / 2;

      if (ent.isPoint) {
        ctx.beginPath();
        ctx.fillStyle = ent.color;
        ctx.arc(bx + 19, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.strokeStyle = ent.color;
        ctx.lineWidth = 2.6;
        if (ent.dash && ent.dash.length) ctx.setLineDash(ent.dash);
        ctx.beginPath();
        ctx.moveTo(bx + 10, cy);
        ctx.lineTo(bx + 29, cy);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = scene.pal.legendText;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      let cx = bx + 36;
      const maxX = bx + boxW - 8;
      const runs = parsedRunsList[i];
      for (let r = 0; r < runs.length; r++) {
        const tok = runs[r];
        if (cx >= maxX) break;
        ctx.font = getRunFont(tok);
        const yOff = tok.sup ? -fs * 0.34 : 0.5;
        ctx.fillText(tok.text, cx, cy + yOff, maxX - cx);
        cx += ctx.measureText(tok.text).width;
      }
    }
    ctx.restore();
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // =========================================================================
  // 5. ベクター SVG 出力バックエンド（完全スケーラブル・論文/資料貼付対応）
  // =========================================================================
  function renderSceneToSvg(scene, pinnedPoints) {
    const W = scene.W;
    const H = scene.H;
    const pal = scene.pal;
    const s = scene.settings;
    const px0 = scene.px0;
    const py0 = scene.py0;
    const pw = scene.pw;
    const ph = scene.ph;
    const fs = scene.baseFs;
    const fontFamily = "Segoe UI, Hiragino Sans, Yu Gothic UI, sans-serif";
    const monoFamily = "KaTeX_Main, STIX Two Math, Cambria Math, Consolas, serif";

    const out = [];
    out.push(
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '">',
      "  <defs>",
      '    <clipPath id="plotClip"><rect x="' + px0.toFixed(1) + '" y="' + py0.toFixed(1) + '" width="' + pw.toFixed(1) + '" height="' + ph.toFixed(1) + '"/></clipPath>',
      "  </defs>"
    );

    if (!scene.transparentBg) {
      out.push('  <rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + pal.bg + '"/>');
    }

    // タイトル・サブタイトル
    let headerY = 14 + fs * 1.05;
    if (s.title && s.title.trim()) {
      out.push(
        '  <text x="' + (px0 + pw / 2).toFixed(1) + '" y="' + headerY.toFixed(1) +
        '" text-anchor="middle" fill="' + pal.title + '" font-family="' + fontFamily +
        '" font-size="' + Math.round(fs * 1.26) + '" font-weight="700">' + escapeXml(s.title.trim()) + "</text>"
      );
      headerY += fs * 1.35;
    }
    if (s.subtitle && s.subtitle.trim()) {
      out.push(
        '  <text x="' + (px0 + pw / 2).toFixed(1) + '" y="' + headerY.toFixed(1) +
        '" text-anchor="middle" fill="' + pal.subtitle + '" font-family="' + fontFamily +
        '" font-size="' + Math.round(fs * 0.92) + '">' + escapeXml(s.subtitle.trim()) + "</text>"
      );
    }

    // クリップされたプロット内部
    out.push('  <g clip-path="url(#plotClip)">');

    // 補助グリッド
    if (s.showMinorGrid && (scene.xMinorLines.length || scene.yMinorLines.length)) {
      const dParts = [];
      for (let i = 0; i < scene.xMinorLines.length; i++) {
        const xp = scene.xMinorLines[i].toFixed(2);
        dParts.push("M" + xp + " " + py0.toFixed(1) + "V" + (py0 + ph).toFixed(1));
      }
      for (let j = 0; j < scene.yMinorLines.length; j++) {
        const yp = scene.yMinorLines[j].toFixed(2);
        dParts.push("M" + px0.toFixed(1) + " " + yp + "H" + (px0 + pw).toFixed(1));
      }
      out.push('    <path d="' + dParts.join(" ") + '" stroke="' + pal.gridMinor + '" stroke-width="1" fill="none"/>');
    }

    // 主グリッド
    if (s.showMajorGrid && (scene.xMajorTicks.length || scene.yMajorTicks.length)) {
      const dParts = [];
      for (let i = 0; i < scene.xMajorTicks.length; i++) {
        const xp = scene.xMajorTicks[i].px.toFixed(2);
        dParts.push("M" + xp + " " + py0.toFixed(1) + "V" + (py0 + ph).toFixed(1));
      }
      for (let j = 0; j < scene.yMajorTicks.length; j++) {
        const yp = scene.yMajorTicks[j].py.toFixed(2);
        dParts.push("M" + px0.toFixed(1) + " " + yp + "H" + (px0 + pw).toFixed(1));
      }
      out.push('    <path d="' + dParts.join(" ") + '" stroke="' + pal.gridMajor + '" stroke-width="1" fill="none"/>');
    }

    // 原点交差軸
    if (scene.showOriginAxes) {
      if (scene.originPy >= py0 && scene.originPy <= py0 + ph) {
        const oy = scene.originPy.toFixed(2);
        out.push('    <line x1="' + px0 + '" y1="' + oy + '" x2="' + (px0 + pw) + '" y2="' + oy + '" stroke="' + pal.axis + '" stroke-width="1.6"/>');
        if (!scene.isBoxed) {
          out.push(
            '    <polygon points="' + (px0 + pw) + "," + oy + " " + (px0 + pw - 8) + "," + (scene.originPy - 4).toFixed(2) +
            " " + (px0 + pw - 8) + "," + (scene.originPy + 4).toFixed(2) + '" fill="' + pal.axis + '"/>'
          );
        }
      }
      if (scene.originPx >= px0 && scene.originPx <= px0 + pw) {
        const ox = scene.originPx.toFixed(2);
        out.push('    <line x1="' + ox + '" y1="' + py0 + '" x2="' + ox + '" y2="' + (py0 + ph) + '" stroke="' + pal.axis + '" stroke-width="1.6"/>');
        if (!scene.isBoxed) {
          out.push(
            '    <polygon points="' + ox + "," + py0 + " " + (scene.originPx - 4).toFixed(2) + "," + (py0 + 8) +
            " " + (scene.originPx + 4).toFixed(2) + "," + (py0 + 8) + '" fill="' + pal.axis + '"/>'
          );
        }
      }
    }

    // 曲線・領域・点
    for (let sIdx = 0; sIdx < scene.shapes.length; sIdx++) {
      const sh = scene.shapes[sIdx];
      if (sh.type === "ineq_y") {
        for (let k = 0; k < sh.segments.length; k++) {
          const seg = sh.segments[k];
          if (seg.length < 2) continue;
          const pts = ["M" + seg[0][0].toFixed(2) + " " + sh.fillYEdge.toFixed(2)];
          for (let m = 0; m < seg.length; m++) {
            pts.push("L" + seg[m][0].toFixed(2) + " " + seg[m][1].toFixed(2));
          }
          pts.push("L" + seg[seg.length - 1][0].toFixed(2) + " " + sh.fillYEdge.toFixed(2) + "Z");
          out.push('    <path d="' + pts.join(" ") + '" fill="' + sh.color + '" fill-opacity="0.16" stroke="none"/>');
        }
        const dStr = segmentsToSvgPath(sh.segments);
        if (dStr) {
          const dashAttr = sh.dash && sh.dash.length ? ' stroke-dasharray="' + sh.dash.join(",") + '"' : "";
          out.push('    <path d="' + dStr + '" stroke="' + sh.color + '" stroke-width="' + sh.lineWidth + '" fill="none" stroke-linecap="round" stroke-linejoin="round"' + dashAttr + "/>");
        }
      } else if (sh.type === "ineq_cells") {
        out.push('    <g fill="' + sh.color + '" fill-opacity="0.17">');
        for (let r = 0; r < sh.rects.length; r++) {
          const rc = sh.rects[r];
          out.push('      <rect x="' + rc[0].toFixed(1) + '" y="' + rc[1].toFixed(1) + '" width="' + rc[2].toFixed(1) + '" height="' + rc[3].toFixed(1) + '"/>');
        }
        out.push("    </g>");
      } else if (sh.type === "polylines") {
        const dStr = segmentsToSvgPath(sh.segments);
        if (dStr) {
          const dashAttr = sh.dash && sh.dash.length ? ' stroke-dasharray="' + sh.dash.join(",") + '"' : "";
          out.push(
            '    <path d="' + dStr + '" stroke="' + sh.color + '" stroke-width="' + sh.lineWidth +
            '" fill="none" stroke-linecap="round" stroke-linejoin="round"' + dashAttr + "/>"
          );
        }
      } else if (sh.type === "markers") {
        out.push(markersToSvg(sh, pal.bg));
      } else if (sh.type === "points") {
        for (let k = 0; k < sh.points.length; k++) {
          const pt = sh.points[k];
          out.push(
            '    <circle cx="' + pt.px.toFixed(2) + '" cy="' + pt.py.toFixed(2) + '" r="' + sh.radius +
            '" fill="' + sh.color + '" stroke="' + pal.bg + '" stroke-width="2"/>'
          );
          if (pt.showLabel) {
            const lbl = "(" + fmtCoord(pt.x) + ", " + fmtCoord(pt.y) + ")";
            out.push(renderPinBadgeSvg(pt.px, pt.py - 10, lbl, pal, fs * 0.85, sh.color));
          }
        }
      }
    }

    // 原点交差モード時の内部目盛り数値＆軸ラベル
    if (!scene.isBoxed && s.showTickLabels) {
      const tickFs = Math.round(fs * 0.85);
      const ty = Math.min(py0 + ph - 6, Math.max(py0 + 14, scene.xAxisPy + 15));
      for (let i = 0; i < scene.xMajorTicks.length; i++) {
        const tk = scene.xMajorTicks[i];
        if (tk.isZero && scene.originPx >= px0 && scene.originPx <= px0 + pw) continue;
        if (tk.px < px0 + 16 || tk.px > px0 + pw - 16) continue;
        out.push(
          '    <text x="' + tk.px.toFixed(1) + '" y="' + ty.toFixed(1) + '" text-anchor="middle" fill="' +
          pal.tickText + '" font-family="' + monoFamily + '" font-size="' + tickFs + '">' + escapeXml(tk.label) + "</text>"
        );
      }
      const tx = Math.max(px0 + 34, Math.min(px0 + pw - 6, scene.yAxisPx - 6));
      for (let j = 0; j < scene.yMajorTicks.length; j++) {
        const tk = scene.yMajorTicks[j];
        if (tk.isZero && scene.originPy >= py0 && scene.originPy <= py0 + ph) continue;
        if (tk.py < py0 + 12 || tk.py > py0 + ph - 12) continue;
        out.push(
          '    <text x="' + tx.toFixed(1) + '" y="' + (tk.py + tickFs * 0.35).toFixed(1) + '" text-anchor="end" fill="' +
          pal.tickText + '" font-family="' + monoFamily + '" font-size="' + tickFs + '">' + escapeXml(tk.label) + "</text>"
        );
      }
      if (scene.originPx >= px0 + 18 && scene.originPx <= px0 + pw - 12 && scene.originPy >= py0 + 12 && scene.originPy <= py0 + ph - 18) {
        out.push(
          '    <text x="' + (scene.originPx - 5).toFixed(1) + '" y="' + (scene.originPy + 15).toFixed(1) +
          '" text-anchor="end" fill="' + pal.tickText + '" font-family="' + monoFamily + '" font-size="' + tickFs + '">0</text>'
        );
      }
    }

    if (!scene.isBoxed) {
      const lblFs = Math.round(fs * 0.96);
      if (s.xLabel && s.xLabel.trim()) {
        const ly = scene.xAxisPy > py0 + 26 ? scene.xAxisPy - 8 : scene.xAxisPy + 18;
        out.push(
          '    <text x="' + (px0 + pw - 10).toFixed(1) + '" y="' + ly.toFixed(1) +
          '" text-anchor="end" fill="' + pal.axisLabel + '" font-family="' + fontFamily +
          '" font-size="' + lblFs + '" font-weight="700">' + escapeXml(s.xLabel.trim()) + "</text>"
        );
      }
      if (s.yLabel && s.yLabel.trim()) {
        const isLeft = scene.yAxisPx < px0 + pw - 80;
        const lx = isLeft ? scene.yAxisPx + 9 : scene.yAxisPx - 9;
        out.push(
          '    <text x="' + lx.toFixed(1) + '" y="' + (py0 + 18).toFixed(1) +
          '" text-anchor="' + (isLeft ? "start" : "end") + '" fill="' + pal.axisLabel +
          '" font-family="' + fontFamily + '" font-size="' + lblFs + '" font-weight="700">' + escapeXml(s.yLabel.trim()) + "</text>"
        );
      }
    }

    // ピン留めされた特徴点
    const pins = pinnedPoints || [];
    for (let i = 0; i < pins.length; i++) {
      const pp = pins[i];
      const px = scene.mapX(pp.x);
      const py = scene.mapY(pp.y);
      if (px >= px0 && px <= px0 + pw && py >= py0 && py <= py0 + ph) {
        out.push(
          '    <circle cx="' + px.toFixed(2) + '" cy="' + py.toFixed(2) + '" r="4.8" fill="' +
          (pp.color || pal.featureDotActive) + '" stroke="' + pal.bg + '" stroke-width="2"/>'
        );
        const txt = (pp.kind ? pp.kind + " " : "") + "(" + fmtCoord(pp.x) + ", " + fmtCoord(pp.y) + ")";
        out.push(renderPinBadgeSvg(px, py - 10, txt, pal, fs * 0.85, pp.color));
      }
    }

    out.push("  </g>"); // クリップ終了

    // 外枠ボックス軸・外側ラベル
    if (scene.isBoxed) {
      out.push(
        '  <rect x="' + px0.toFixed(1) + '" y="' + py0.toFixed(1) + '" width="' + pw.toFixed(1) +
        '" height="' + ph.toFixed(1) + '" fill="none" stroke="' + pal.boxBorder + '" stroke-width="1.4"/>'
      );

      const tickLines = [];
      for (let i = 0; i < scene.xMajorTicks.length; i++) {
        const xp = scene.xMajorTicks[i].px.toFixed(2);
        tickLines.push("M" + xp + " " + (py0 + ph).toFixed(1) + "v-5M" + xp + " " + py0.toFixed(1) + "v5");
      }
      for (let j = 0; j < scene.yMajorTicks.length; j++) {
        const yp = scene.yMajorTicks[j].py.toFixed(2);
        tickLines.push("M" + px0.toFixed(1) + " " + yp + "h5M" + (px0 + pw).toFixed(1) + " " + yp + "h-5");
      }
      if (tickLines.length) {
        out.push('  <path d="' + tickLines.join("") + '" stroke="' + pal.boxBorder + '" stroke-width="1.2" fill="none"/>');
      }

      if (s.showTickLabels) {
        const tickFs = Math.round(fs * 0.86);
        for (let i = 0; i < scene.xMajorTicks.length; i++) {
          const tk = scene.xMajorTicks[i];
          out.push(
            '  <text x="' + tk.px.toFixed(1) + '" y="' + (py0 + ph + 18).toFixed(1) +
            '" text-anchor="middle" fill="' + pal.tickText + '" font-family="' + monoFamily +
            '" font-size="' + tickFs + '">' + escapeXml(tk.label) + "</text>"
          );
        }
        for (let j = 0; j < scene.yMajorTicks.length; j++) {
          const tk = scene.yMajorTicks[j];
          out.push(
            '  <text x="' + (px0 - 7).toFixed(1) + '" y="' + (tk.py + tickFs * 0.35).toFixed(1) +
            '" text-anchor="end" fill="' + pal.tickText + '" font-family="' + monoFamily +
            '" font-size="' + tickFs + '">' + escapeXml(tk.label) + "</text>"
          );
        }
      }

      const axScale = parseFloat(s.axisLabelScale) || 1;
      const lblFs = Math.round(fs * 0.98 * axScale);
      if (s.xLabel && s.xLabel.trim()) {
        out.push(
          '  <text x="' + (px0 + pw / 2).toFixed(1) + '" y="' + (H - 7).toFixed(1) +
          '" text-anchor="middle" fill="' + pal.axisLabel + '" font-family="' + fontFamily +
          '" font-size="' + lblFs + '" font-weight="700">' + escapeXml(s.xLabel.trim()) + "</text>"
        );
      }
      if (s.yLabel && s.yLabel.trim()) {
        const cx = 18;
        const cy = py0 + ph / 2;
        out.push(
          '  <text x="' + cx + '" y="' + cy.toFixed(1) + '" transform="rotate(-90 ' + cx + " " + cy.toFixed(1) +
          ')" text-anchor="middle" fill="' + pal.axisLabel + '" font-family="' + fontFamily +
          '" font-size="' + lblFs + '" font-weight="700">' + escapeXml(s.yLabel.trim()) + "</text>"
        );
      }
    }

    // 凡例（SVGベクター）
    if (s.legendPos && s.legendPos !== "none" && scene.legendEntries.length > 0) {
      out.push(renderLegendSvg(scene, fontFamily));
    }

    out.push("</svg>");
    return out.join("\n");
  }

  function segmentsToSvgPath(segments) {
    const parts = [];
    for (let s = 0; s < segments.length; s++) {
      const seg = segments[s];
      if (seg.length < 2) continue;
      parts.push("M" + seg[0][0].toFixed(2) + " " + seg[0][1].toFixed(2));
      for (let i = 1; i < seg.length; i++) {
        parts.push("L" + seg[i][0].toFixed(2) + " " + seg[i][1].toFixed(2));
      }
    }
    return parts.join(" ");
  }

  function renderPinBadgeSvg(cx, bottomY, text, pal, fontSize, accentCol) {
    const fs = Math.round(fontSize);
    const approxW = text.length * fs * 0.58 + 16;
    const bh = fs + 9;
    const bx = cx - approxW / 2;
    const by = bottomY - bh;
    return (
      '    <g>' +
      '<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + approxW.toFixed(1) +
      '" height="' + bh.toFixed(1) + '" rx="5" fill="' + pal.pinBg + '" stroke="' + (accentCol || pal.pinBorder) + '" stroke-width="1.3"/>' +
      '<text x="' + cx.toFixed(1) + '" y="' + (by + bh / 2 + fs * 0.34).toFixed(1) +
      '" text-anchor="middle" fill="' + pal.pinText + '" font-family="Consolas, Segoe UI, sans-serif" font-size="' + fs + '" font-weight="600">' +
      escapeXml(text) + "</text></g>"
    );
  }

  function renderLegendSvg(scene, fontFamily) {
    const entries = scene.legendEntries;
    const fs = Math.round(scene.baseFs * 0.88);
    let maxChars = 0;
    for (let i = 0; i < entries.length; i++) {
      // 全角文字は幅約1.7倍で概算
      let wUnits = 0;
      const str = entries[i].label;
      for (let c = 0; c < str.length; c++) {
        wUnits += str.charCodeAt(c) > 255 ? 1.75 : 0.95;
      }
      if (wUnits > maxChars) maxChars = wUnits;
    }

    const rowH = fs + 8;
    const boxW = Math.min(scene.pw - 24, Math.max(110, maxChars * fs * 0.62 + 48));
    const boxH = entries.length * rowH + 12;
    const margin = 12;
    const pos = scene.settings.legendPos;

    const bx = pos.indexOf("left") !== -1 ? scene.px0 + margin : scene.px0 + scene.pw - boxW - margin;
    const by = pos.indexOf("bottom") !== -1 ? scene.py0 + scene.ph - boxH - margin : scene.py0 + margin;

    const lines = [
      '  <g>',
      '    <rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + boxW.toFixed(1) +
      '" height="' + boxH.toFixed(1) + '" rx="7" fill="' + scene.pal.legendBg + '" stroke="' + scene.pal.legendBorder + '" stroke-width="1"/>'
    ];

    for (let i = 0; i < entries.length; i++) {
      const ent = entries[i];
      const cy = by + 7 + i * rowH + rowH / 2;
      if (ent.isPoint) {
        lines.push('    <circle cx="' + (bx + 19).toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="4" fill="' + ent.color + '"/>');
      } else {
        const dashAttr = ent.dash && ent.dash.length ? ' stroke-dasharray="' + ent.dash.join(",") + '"' : "";
        lines.push(
          '    <line x1="' + (bx + 10).toFixed(1) + '" y1="' + cy.toFixed(1) + '" x2="' + (bx + 29).toFixed(1) +
          '" y2="' + cy.toFixed(1) + '" stroke="' + ent.color + '" stroke-width="2.6"' + dashAttr + "/>"
        );
      }
      const rawRuns = parseLegendMathRuns(ent.label);
      const styled = [];
      for (let r = 0; r < rawRuns.length; r++) {
        const sub = tokenizeLegendMathText(rawRuns[r].text, rawRuns[r].sup);
        for (let s = 0; s < sub.length; s++) styled.push(sub[s]);
      }
      const supFs = Math.round(fs * 0.72);
      const tspans = styled.map(function (tok) {
        const attrs = [];
        if (tok.sup) {
          attrs.push('baseline-shift="super"', 'font-size="' + supFs + '"');
        }
        if (tok.italic) {
          attrs.push('font-family="KaTeX_Math, STIX Two Math, Cambria Math, serif"', 'font-style="italic"');
        }
        return attrs.length > 0
          ? "<tspan " + attrs.join(" ") + ">" + escapeXml(tok.text) + "</tspan>"
          : escapeXml(tok.text);
      }).join("");
      lines.push(
        '    <text x="' + (bx + 36).toFixed(1) + '" y="' + (cy + fs * 0.35).toFixed(1) +
        '" fill="' + scene.pal.legendText + '" font-family="KaTeX_Main, STIX Two Math, Cambria Math, ' + fontFamily +
        '" font-size="' + fs + '">' + tspans + "</text>"
      );
    }
    lines.push("  </g>");
    return lines.join("\n");
  }

  global.GraphRenderer = {
    buildScene: buildScene,
    drawSceneToCanvas: drawSceneToCanvas,
    renderSceneToSvg: renderSceneToSvg,
    fmtCoord: fmtCoord
  };
})(window);
