/* ==========================================================================
   WaveLab Grapher — data-tools.js
   実験データ用の純粋関数群：CSV/表貼り付けの解析・近似曲線(R²)・平滑スプライン
   ========================================================================== */
(function (global) {
  "use strict";

  // ---------------------------------------------------------------------
  // 1. ファイル読込（UTF-8 / Shift_JIS 自動判定）
  // ---------------------------------------------------------------------
  function decodeBuffer(buf) {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(buf);
    } catch (_) {
      try {
        return new TextDecoder("shift_jis").decode(buf);
      } catch (_) {
        return new TextDecoder("utf-8").decode(buf);
      }
    }
  }

  // ---------------------------------------------------------------------
  // 2. 表データの解析（CSV / TSV / セミコロン / 空白区切り、Excelの貼り付け対応）
  // ---------------------------------------------------------------------
  function splitLine(line, delim) {
    if (delim === "ws") {
      return line.trim().split(/\s+/);
    }
    const out = [];
    let cur = "";
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inQ) {
        if (c === '"') {
          if (line[i + 1] === '"') { cur += '"'; i++; }
          else inQ = false;
        } else cur += c;
      } else if (c === '"') {
        inQ = true;
      } else if (c === delim) {
        out.push(cur);
        cur = "";
      } else {
        cur += c;
      }
    }
    out.push(cur);
    return out;
  }

  function detectDelimiter(lines) {
    const sample = lines.slice(0, 8).join("\n");
    const cnt = function (ch) { return (sample.match(new RegExp(ch === "\t" ? "\\t" : "\\" + ch, "g")) || []).length; };
    if (cnt("\t") > 0) return "\t";
    if (cnt(",") > 0) return ",";
    if (cnt(";") > 0) return ";";
    return "ws";
  }

  function toNumber(s) {
    if (s === undefined || s === null) return NaN;
    let t = String(s).trim().replace(/^\uFEFF/, "").replace(/[，]/g, ",");
    if (t === "") return NaN;
    t = t.replace(/[０-９．－]/g, function (c) {
      return c === "．" ? "." : c === "－" ? "-" : String.fromCharCode(c.charCodeAt(0) - 0xfee0);
    });
    if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) return NaN;
    return parseFloat(t);
  }

  /**
   * テキストを解析して { headers, columns(Float64 配列の配列), nRows } を返す
   */
  function parseDataText(text) {
    const lines = String(text || "")
      .replace(/^\uFEFF/, "")
      .split(/\r\n|\n|\r/)
      .filter(function (l) { return l.trim() !== "" && !/^\s*#/.test(l); });
    if (lines.length === 0) return { ok: false, error: "データが空です。" };

    const delim = detectDelimiter(lines);
    const rows = lines.map(function (l) { return splitLine(l, delim); });
    const ncols = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    if (ncols < 1) return { ok: false, error: "列を検出できませんでした。" };

    // ヘッダ判定：先頭行に数値でない（かつ空でない）セルがあればヘッダとみなす
    const first = rows[0];
    const hasText = first.some(function (c) { return c.trim() !== "" && isNaN(toNumber(c)); });
    const headers = [];
    let start = 0;
    if (hasText) {
      for (let c = 0; c < ncols; c++) headers.push((first[c] || "").trim() || "列" + (c + 1));
      start = 1;
    } else {
      for (let c = 0; c < ncols; c++) headers.push("列" + (c + 1));
    }

    const columns = [];
    for (let c = 0; c < ncols; c++) columns.push([]);
    for (let r = start; r < rows.length; r++) {
      for (let c = 0; c < ncols; c++) columns[c].push(toNumber(rows[r][c]));
    }
    const nRows = rows.length - start;
    if (nRows < 1) return { ok: false, error: "数値データの行がありません。" };

    // 数値列かどうか
    const numericCols = columns.map(function (col) {
      let valid = 0;
      for (let i = 0; i < col.length; i++) if (Number.isFinite(col[i])) valid++;
      return valid >= Math.max(1, Math.ceil(col.length * 0.5));
    });

    return { ok: true, headers: headers, columns: columns, nRows: nRows, numericCols: numericCols, delimiter: delim, hasHeader: hasText };
  }

  // ---------------------------------------------------------------------
  // 3. 近似曲線（最小二乗法）と決定係数 R²
  // ---------------------------------------------------------------------
  function solveLinearSystem(A, b) {
    const n = b.length;
    const M = A.map(function (row, i) { return row.concat([b[i]]); });
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      if (Math.abs(M[piv][col]) < 1e-14) return null;
      const tmp = M[col]; M[col] = M[piv]; M[piv] = tmp;
      for (let r = col + 1; r < n; r++) {
        const f = M[r][col] / M[col][col];
        for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
      }
    }
    const x = new Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let s = M[i][n];
      for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
      x[i] = s / M[i][i];
    }
    return x;
  }

  function polyFitCoeffs(xs, ys, deg) {
    const m = deg + 1;
    const A = [];
    const b = [];
    for (let i = 0; i < m; i++) {
      const row = [];
      for (let j = 0; j < m; j++) {
        let s = 0;
        for (let k = 0; k < xs.length; k++) s += Math.pow(xs[k], i + j);
        row.push(s);
      }
      A.push(row);
      let sb = 0;
      for (let k = 0; k < xs.length; k++) sb += ys[k] * Math.pow(xs[k], i);
      b.push(sb);
    }
    return solveLinearSystem(A, b); // [c0, c1, ..., cdeg]
  }

  function sig(v) {
    if (!Number.isFinite(v)) return "NaN";
    if (v === 0) return "0";
    const a = Math.abs(v);
    if (a >= 1e5 || a < 1e-3) return Number(v.toPrecision(3)).toExponential().replace("e+", "e");
    return Number(v.toPrecision(4)).toString();
  }

  function termSign(v, body) {
    const s = sig(Math.abs(v));
    return (v < 0 ? " - " : " + ") + s + body;
  }

  function computeR2(xs, ys, predict) {
    let mean = 0;
    for (let i = 0; i < ys.length; i++) mean += ys[i];
    mean /= ys.length;
    let ssRes = 0;
    let ssTot = 0;
    for (let i = 0; i < ys.length; i++) {
      const p = predict(xs[i]);
      ssRes += (ys[i] - p) * (ys[i] - p);
      ssTot += (ys[i] - mean) * (ys[i] - mean);
    }
    return ssTot < 1e-300 ? 1 : 1 - ssRes / ssTot;
  }

  /**
   * type: "linear" | "poly2" | "poly3" | "exp" | "power" | "log"
   * 戻り値: { ok, predict, equation, r2, error }
   */
  function fitModel(type, xsIn, ysIn) {
    const xs = [];
    const ys = [];
    for (let i = 0; i < xsIn.length; i++) {
      if (Number.isFinite(xsIn[i]) && Number.isFinite(ysIn[i])) {
        xs.push(xsIn[i]);
        ys.push(ysIn[i]);
      }
    }
    const n = xs.length;
    const need = { linear: 2, poly2: 3, poly3: 4, exp: 2, power: 2, log: 2 }[type];
    if (!need) return { ok: false, error: "未対応の近似タイプです。" };
    if (n < need) return { ok: false, error: "近似には少なくとも " + need + " 点のデータが必要です。" };

    let predict;
    let equation;

    if (type === "linear" || type === "poly2" || type === "poly3") {
      const deg = type === "linear" ? 1 : type === "poly2" ? 2 : 3;
      const c = polyFitCoeffs(xs, ys, deg);
      if (!c) return { ok: false, error: "近似を計算できません（データが同じ値に偏っている可能性）。" };
      predict = function (x) {
        let s = 0;
        for (let k = c.length - 1; k >= 0; k--) s = s * x + c[k];
        return s;
      };
      if (deg === 1) {
        equation = "y = " + sig(c[1]) + "x" + termSign(c[0], "");
      } else if (deg === 2) {
        equation = "y = " + sig(c[2]) + "x^2" + termSign(c[1], "x") + termSign(c[0], "");
      } else {
        equation = "y = " + sig(c[3]) + "x^3" + termSign(c[2], "x^2") + termSign(c[1], "x") + termSign(c[0], "");
      }
    } else if (type === "exp") {
      const px = [];
      const ly = [];
      for (let i = 0; i < n; i++) if (ys[i] > 0) { px.push(xs[i]); ly.push(Math.log(ys[i])); }
      if (px.length < 2) return { ok: false, error: "指数近似には y > 0 のデータが必要です。" };
      const c = polyFitCoeffs(px, ly, 1);
      if (!c) return { ok: false, error: "近似を計算できません。" };
      const a = Math.exp(c[0]);
      const b = c[1];
      predict = function (x) { return a * Math.exp(b * x); };
      equation = "y = " + sig(a) + "e^(" + sig(b) + "x)";
    } else if (type === "power") {
      const lx = [];
      const ly = [];
      for (let i = 0; i < n; i++) if (xs[i] > 0 && ys[i] > 0) { lx.push(Math.log(xs[i])); ly.push(Math.log(ys[i])); }
      if (lx.length < 2) return { ok: false, error: "べき乗近似には x > 0 かつ y > 0 のデータが必要です。" };
      const c = polyFitCoeffs(lx, ly, 1);
      if (!c) return { ok: false, error: "近似を計算できません。" };
      const a = Math.exp(c[0]);
      const b = c[1];
      predict = function (x) { return x > 0 ? a * Math.pow(x, b) : NaN; };
      equation = "y = " + sig(a) + "x^(" + sig(b) + ")";
    } else {
      const lx = [];
      const yy = [];
      for (let i = 0; i < n; i++) if (xs[i] > 0) { lx.push(Math.log(xs[i])); yy.push(ys[i]); }
      if (lx.length < 2) return { ok: false, error: "対数近似には x > 0 のデータが必要です。" };
      const c = polyFitCoeffs(lx, yy, 1);
      if (!c) return { ok: false, error: "近似を計算できません。" };
      predict = function (x) { return x > 0 ? c[0] + c[1] * Math.log(x) : NaN; };
      equation = "y = " + sig(c[0]) + termSign(c[1], "ln(x)");
    }

    const r2 = computeR2(xs, ys, predict);
    return { ok: true, predict: predict, equation: equation, r2: r2 };
  }

  // ---------------------------------------------------------------------
  // 4. 平滑線（centripetal Catmull-Rom スプライン）
  // ---------------------------------------------------------------------
  function smoothCurve(xs, ys, samplesPerSeg) {
    const n = xs.length;
    if (n < 3) return { xs: xs.slice(), ys: ys.slice() };
    const sp = samplesPerSeg || 16;

    let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
    for (let i = 0; i < n; i++) {
      if (xs[i] < xMin) xMin = xs[i];
      if (xs[i] > xMax) xMax = xs[i];
      if (ys[i] < yMin) yMin = ys[i];
      if (ys[i] > yMax) yMax = ys[i];
    }
    const sx = xMax - xMin || 1;
    const sy = yMax - yMin || 1;
    const P = [];
    for (let i = 0; i < n; i++) P.push([(xs[i] - xMin) / sx, (ys[i] - yMin) / sy]);

    const ext = [];
    ext.push([2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]]);
    for (let i = 0; i < n; i++) ext.push(P[i]);
    ext.push([2 * P[n - 1][0] - P[n - 2][0], 2 * P[n - 1][1] - P[n - 2][1]]);

    function dt(a, b) {
      return Math.max(Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5), 1e-4);
    }
    function lerp(a, b, wa, wb) {
      return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb];
    }

    const outX = [];
    const outY = [];
    for (let i = 1; i < ext.length - 2; i++) {
      const p0 = ext[i - 1], p1 = ext[i], p2 = ext[i + 1], p3 = ext[i + 2];
      const t0 = 0;
      const t1 = t0 + dt(p0, p1);
      const t2 = t1 + dt(p1, p2);
      const t3 = t2 + dt(p2, p3);
      for (let s = 0; s < sp; s++) {
        const t = t1 + ((t2 - t1) * s) / sp;
        const A1 = lerp(p0, p1, (t1 - t) / (t1 - t0), (t - t0) / (t1 - t0));
        const A2 = lerp(p1, p2, (t2 - t) / (t2 - t1), (t - t1) / (t2 - t1));
        const A3 = lerp(p2, p3, (t3 - t) / (t3 - t2), (t - t2) / (t3 - t2));
        const B1 = lerp(A1, A2, (t2 - t) / (t2 - t0), (t - t0) / (t2 - t0));
        const B2 = lerp(A2, A3, (t3 - t) / (t3 - t1), (t - t1) / (t3 - t1));
        const C = lerp(B1, B2, (t2 - t) / (t2 - t1), (t - t1) / (t2 - t1));
        outX.push(C[0] * sx + xMin);
        outY.push(C[1] * sy + yMin);
      }
    }
    outX.push(xs[n - 1]);
    outY.push(ys[n - 1]);
    return { xs: outX, ys: outY };
  }

  global.DataTools = {
    decodeBuffer: decodeBuffer,
    parseDataText: parseDataText,
    fitModel: fitModel,
    smoothCurve: smoothCurve,
    toNumber: toNumber
  };
})(window);
