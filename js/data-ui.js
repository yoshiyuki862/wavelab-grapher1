/* ==========================================================================
   WaveLab Grapher — data-ui.js
   実験データ読込ダイアログ（CSV読込・表の貼り付け・散布図／平滑線マーカー／直線マーカー・近似曲線）
   ========================================================================== */
(function () {
  "use strict";

  const DT = window.DataTools;
  const COLORS = ["#ef4444", "#0ea5e9", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#14b8a6", "#f97316"];
  const DEMO_CSV =
    "電圧 V [V],電流 I [mA]\n0,0.1\n1,2.3\n2,3.8\n3,6.4\n4,7.9\n5,10.3\n6,12.2\n7,13.8\n8,16.1\n9,18.3\n10,19.9";

  let parsed = null;
  let colorCursor = 0;
  let idCounter = 1;

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  const TREND_OPTIONS =
    '<option value="none">なし</option>' +
    '<option value="linear">直線 (1次)</option>' +
    '<option value="poly2">2次多項式</option>' +
    '<option value="poly3">3次多項式</option>' +
    '<option value="exp">指数 y=ae^(bx)</option>' +
    '<option value="power">べき乗 y=ax^b</option>' +
    '<option value="log">対数 y=a+b ln x</option>';

  const SHAPE_OPTIONS =
    '<option value="circle">● 円</option>' +
    '<option value="square">■ 四角</option>' +
    '<option value="diamond">◆ ひし形</option>' +
    '<option value="triangle">▲ 三角</option>' +
    '<option value="cross">× バツ</option>' +
    '<option value="plus">＋ プラス</option>';

  const TYPE_OPTIONS =
    '<option value="markers">散布図（マーカーのみ）</option>' +
    '<option value="smooth">平滑線とマーカー</option>' +
    '<option value="line">直線とマーカー</option>';

  // ---------------------------------------------------------------------
  // モーダルDOM構築
  // ---------------------------------------------------------------------
  const backdrop = document.createElement("div");
  backdrop.className = "data-modal-backdrop hidden";
  backdrop.innerHTML =
    '<div class="data-modal" role="dialog" aria-label="実験データの読み込み">' +
    '  <div class="data-modal-header"><h2>実験データから散布図を作成</h2>' +
    '    <button type="button" class="dm-close" id="dmClose" aria-label="閉じる">✕</button></div>' +
    '  <div class="data-modal-body">' +
    '    <section class="dm-section">' +
    '      <h3>① データを読み込む</h3>' +
    '      <div class="dm-drop" id="dmDrop">CSV / TSV / テキストファイルをここにドロップ、または' +
    '        <label class="btn btn-secondary btn-sm dm-file-label">ファイルを選択' +
    '        <input type="file" id="dmFile" accept=".csv,.tsv,.txt,text/csv,text/plain" hidden /></label></div>' +
    '      <textarea id="dmPaste" class="dm-textarea" rows="4" spellcheck="false" ' +
    '        placeholder="Excel・表計算ソフトからコピーした表をここに貼り付け（1行目は見出しでもOK／カンマ・タブ・空白区切りに対応）"></textarea>' +
    '      <div class="dm-row">' +
    '        <button type="button" class="btn btn-primary btn-sm" id="dmParse">貼り付けデータを解析</button>' +
    '        <button type="button" class="btn btn-ghost btn-sm" id="dmDemo">サンプルデータを入れる</button>' +
    '      </div>' +
    '      <div id="dmError" class="error-banner hidden"></div>' +
    '    </section>' +
    '    <section class="dm-section hidden" id="dmStep2">' +
    '      <h3>② 列と表示形式を選ぶ</h3>' +
    '      <div class="dm-preview" id="dmPreview"></div>' +
    '      <div class="dm-grid">' +
    '        <label class="dm-field">X軸にする列<select id="dmXCol" class="select-input"></select></label>' +
    '        <div class="dm-field">Y軸にする列（複数選択可）<div id="dmYCols" class="dm-ycols"></div></div>' +
    '        <label class="dm-field">グラフの種類<select id="dmType" class="select-input">' + TYPE_OPTIONS + '</select></label>' +
    '        <label class="dm-field">マーカーの形<select id="dmShape" class="select-input">' + SHAPE_OPTIONS + '</select></label>' +
    '        <label class="dm-field">マーカーの大きさ<input type="number" id="dmSize" class="text-input" min="2" max="14" step="1" value="5" /></label>' +
    '        <label class="dm-field">近似曲線<select id="dmTrend" class="select-input">' + TREND_OPTIONS + '</select></label>' +
    '      </div>' +
    '      <div class="dm-checks">' +
    '        <label class="check-item"><input type="checkbox" id="dmHollow" /><span>中抜きマーカー</span></label>' +
    '        <label class="check-item"><input type="checkbox" id="dmShowEq" checked /><span>近似式とR²を凡例に表示</span></label>' +
    '        <label class="check-item"><input type="checkbox" id="dmSetLabels" checked /><span>見出しを軸ラベルに設定</span></label>' +
    '        <label class="check-item"><input type="checkbox" id="dmFit" checked /><span>追加後にデータへ表示範囲を合わせる</span></label>' +
    '      </div>' +
    '      <button type="button" class="btn btn-primary" id="dmAdd">グラフに追加</button>' +
    '    </section>' +
    '    <section class="dm-section">' +
    '      <h3>③ 追加済みデータ</h3>' +
    '      <div id="dmSeriesList" class="dm-series-list"></div>' +
    '      <div class="dm-row">' +
    '        <button type="button" class="btn btn-secondary btn-sm" id="dmFitView">データに合わせて表示</button>' +
    '        <button type="button" class="btn btn-ghost btn-sm" id="dmClearAll">すべて削除</button>' +
    '      </div>' +
    '    </section>' +
    '  </div>' +
    '</div>';
  document.body.appendChild(backdrop);

  const $ = function (id) { return backdrop.querySelector("#" + id); };
  const els = {
    drop: $("dmDrop"), file: $("dmFile"), paste: $("dmPaste"), parse: $("dmParse"), demo: $("dmDemo"),
    error: $("dmError"), step2: $("dmStep2"), preview: $("dmPreview"), xCol: $("dmXCol"), yCols: $("dmYCols"),
    type: $("dmType"), shape: $("dmShape"), size: $("dmSize"), trend: $("dmTrend"), hollow: $("dmHollow"),
    showEq: $("dmShowEq"), setLabels: $("dmSetLabels"), fit: $("dmFit"), add: $("dmAdd"),
    list: $("dmSeriesList"), fitView: $("dmFitView"), clearAll: $("dmClearAll")
  };

  function openModal() {
    backdrop.classList.remove("hidden");
    renderSeriesList();
  }
  function closeModal() {
    backdrop.classList.add("hidden");
  }

  function showError(msg) {
    els.error.textContent = msg || "";
    els.error.classList.toggle("hidden", !msg);
  }

  // ---------------------------------------------------------------------
  // 解析 → 列選択UI
  // ---------------------------------------------------------------------
  function applyParsedText(text) {
    showError("");
    const res = DT.parseDataText(text);
    if (!res.ok) {
      parsed = null;
      els.step2.classList.add("hidden");
      showError(res.error);
      return;
    }
    const numericIdx = [];
    res.numericCols.forEach(function (ok, i) { if (ok) numericIdx.push(i); });
    if (numericIdx.length < 2) {
      parsed = null;
      els.step2.classList.add("hidden");
      showError("数値の列が2列以上必要です（X列とY列）。区切り文字や見出し行を確認してください。");
      return;
    }
    parsed = res;
    renderPreview();

    els.xCol.innerHTML = "";
    numericIdx.forEach(function (i) {
      const o = document.createElement("option");
      o.value = String(i);
      o.textContent = res.headers[i];
      els.xCol.appendChild(o);
    });
    els.xCol.value = String(numericIdx[0]);

    function rebuildYCols() {
      const xi = parseInt(els.xCol.value, 10);
      els.yCols.innerHTML = "";
      let first = true;
      numericIdx.forEach(function (i) {
        if (i === xi) return;
        const lbl = document.createElement("label");
        lbl.className = "check-item";
        lbl.innerHTML = '<input type="checkbox" value="' + i + '"' + (first ? " checked" : "") + " /><span>" + esc(res.headers[i]) + "</span>";
        first = false;
        els.yCols.appendChild(lbl);
      });
    }
    els.xCol.onchange = rebuildYCols;
    rebuildYCols();
    els.step2.classList.remove("hidden");
  }

  function renderPreview() {
    const p = parsed;
    const maxRows = Math.min(p.nRows, 6);
    let html = "<table><thead><tr>";
    for (let c = 0; c < p.headers.length; c++) html += "<th>" + esc(p.headers[c]) + "</th>";
    html += "</tr></thead><tbody>";
    for (let r = 0; r < maxRows; r++) {
      html += "<tr>";
      for (let c = 0; c < p.headers.length; c++) {
        const v = p.columns[c][r];
        html += "<td>" + (Number.isFinite(v) ? v : "—") + "</td>";
      }
      html += "</tr>";
    }
    html += "</tbody></table>";
    html += '<div class="dm-preview-note">全 ' + p.nRows + " 行 × " + p.headers.length + " 列を検出（先頭 " + maxRows + " 行を表示）</div>";
    els.preview.innerHTML = html;
  }

  // ---------------------------------------------------------------------
  // 系列の追加
  // ---------------------------------------------------------------------
  function addSeriesFromSelection() {
    if (!parsed) return;
    const xi = parseInt(els.xCol.value, 10);
    const yIdx = Array.prototype.slice
      .call(els.yCols.querySelectorAll("input:checked"))
      .map(function (cb) { return parseInt(cb.value, 10); });
    if (yIdx.length === 0) {
      showError("Y軸にする列を1つ以上選んでください。");
      return;
    }
    showError("");
    const App = window.WaveLabApp;
    yIdx.forEach(function (yi) {
      App.addDataSeries({
        id: idCounter++,
        name: parsed.headers[yi],
        xs: parsed.columns[xi].slice(),
        ys: parsed.columns[yi].slice(),
        color: COLORS[colorCursor++ % COLORS.length],
        visible: true,
        plotType: els.type.value,
        showMarkers: true,
        markerShape: els.shape.value,
        markerSize: Math.max(2, Math.min(14, parseInt(els.size.value, 10) || 5)),
        hollow: els.hollow.checked,
        trend: els.trend.value,
        showEquation: els.showEq.checked,
        lineWidth: 2
      });
    });
    if (els.setLabels.checked) {
      App.setAxisLabels(parsed.headers[xi], yIdx.length === 1 ? parsed.headers[yIdx[0]] : "値");
    }
    if (els.fit.checked) App.fitViewToData();
    App.redraw();
    renderSeriesList();
  }

  // ---------------------------------------------------------------------
  // 追加済み系列の編集カード
  // ---------------------------------------------------------------------
  function fitInfoText(ds) {
    if (!ds.trend || ds.trend === "none") return "近似曲線なし";
    const f = DT.fitModel(ds.trend, ds.xs, ds.ys);
    if (!f.ok) return f.error;
    return f.equation + "　（R² = " + f.r2.toFixed(4) + "）";
  }

  function renderSeriesList() {
    const App = window.WaveLabApp;
    const list = App.getDataSeries();
    els.list.innerHTML = "";
    if (list.length === 0) {
      els.list.innerHTML = '<div class="dm-empty">まだデータは追加されていません。</div>';
      return;
    }
    list.forEach(function (ds) {
      const card = document.createElement("div");
      card.className = "dm-series-card";
      card.innerHTML =
        '<div class="dm-series-head">' +
        '  <input type="checkbox" class="dm-vis" title="表示/非表示" />' +
        '  <input type="color" class="dm-color" title="色" />' +
        '  <input type="text" class="text-input dm-name" />' +
        '  <button type="button" class="icon-action-btn delete dm-del" title="削除">×</button>' +
        '</div>' +
        '<div class="dm-series-opts">' +
        '  <select class="select-input dm-type">' + TYPE_OPTIONS + '</select>' +
        '  <select class="select-input dm-shape">' + SHAPE_OPTIONS + '</select>' +
        '  <input type="number" class="text-input dm-size" min="2" max="14" step="1" title="マーカーサイズ" />' +
        '  <select class="select-input dm-trend">' + TREND_OPTIONS + '</select>' +
        '</div>' +
        '<div class="dm-series-checks">' +
        '  <label class="check-item"><input type="checkbox" class="dm-markers" /><span>マーカー</span></label>' +
        '  <label class="check-item"><input type="checkbox" class="dm-hollow" /><span>中抜き</span></label>' +
        '  <label class="check-item"><input type="checkbox" class="dm-eq" /><span>式とR²を凡例に</span></label>' +
        '  <label class="check-item"><input type="checkbox" class="dm-ext" /><span>近似線を延長</span></label>' +
        '</div>' +
        '<div class="dm-fit-info"></div>';

      const q = function (s) { return card.querySelector(s); };
      q(".dm-vis").checked = ds.visible;
      q(".dm-color").value = ds.color;
      q(".dm-name").value = ds.name;
      q(".dm-type").value = ds.plotType;
      q(".dm-shape").value = ds.markerShape;
      q(".dm-size").value = ds.markerSize;
      q(".dm-trend").value = ds.trend || "none";
      q(".dm-markers").checked = ds.showMarkers !== false;
      q(".dm-hollow").checked = !!ds.hollow;
      q(".dm-eq").checked = ds.showEquation !== false;
      q(".dm-ext").checked = !!ds.trendExtend;
      q(".dm-fit-info").textContent = fitInfoText(ds);

      function update() {
        ds.visible = q(".dm-vis").checked;
        ds.color = q(".dm-color").value;
        ds.name = q(".dm-name").value;
        ds.plotType = q(".dm-type").value;
        ds.markerShape = q(".dm-shape").value;
        ds.markerSize = Math.max(2, Math.min(14, parseInt(q(".dm-size").value, 10) || 5));
        ds.trend = q(".dm-trend").value;
        ds.showMarkers = q(".dm-markers").checked;
        ds.hollow = q(".dm-hollow").checked;
        ds.showEquation = q(".dm-eq").checked;
        ds.trendExtend = q(".dm-ext").checked;
        q(".dm-fit-info").textContent = fitInfoText(ds);
        App.redraw();
      }
      card.querySelectorAll("input,select").forEach(function (c) {
        c.addEventListener("input", update);
        c.addEventListener("change", update);
      });
      q(".dm-del").addEventListener("click", function () {
        App.removeDataSeries(ds.id);
        renderSeriesList();
      });
      els.list.appendChild(card);
    });
  }

  // ---------------------------------------------------------------------
  // ファイル読込
  // ---------------------------------------------------------------------
  function readFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      const text = DT.decodeBuffer(reader.result);
      els.paste.value = text;
      applyParsedText(text);
    };
    reader.onerror = function () { showError("ファイルを読み込めませんでした。"); };
    reader.readAsArrayBuffer(file);
  }

  els.file.addEventListener("change", function () {
    readFile(els.file.files[0]);
    els.file.value = "";
  });
  ["dragenter", "dragover"].forEach(function (ev) {
    els.drop.addEventListener(ev, function (e) { e.preventDefault(); els.drop.classList.add("dragging"); });
  });
  ["dragleave", "drop"].forEach(function (ev) {
    els.drop.addEventListener(ev, function (e) { e.preventDefault(); els.drop.classList.remove("dragging"); });
  });
  els.drop.addEventListener("drop", function (e) {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) readFile(e.dataTransfer.files[0]);
  });

  els.parse.addEventListener("click", function () { applyParsedText(els.paste.value); });
  els.demo.addEventListener("click", function () {
    els.paste.value = DEMO_CSV;
    applyParsedText(DEMO_CSV);
  });
  els.add.addEventListener("click", addSeriesFromSelection);
  els.fitView.addEventListener("click", function () { window.WaveLabApp.fitViewToData(); });
  els.clearAll.addEventListener("click", function () {
    window.WaveLabApp.clearDataSeries();
    renderSeriesList();
  });
  $("dmClose").addEventListener("click", closeModal);
  backdrop.addEventListener("mousedown", function (e) {
    if (e.target === backdrop) closeModal();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !backdrop.classList.contains("hidden")) closeModal();
  });

  const openBtn = document.getElementById("btnOpenData");
  if (openBtn) openBtn.addEventListener("click", openModal);
})();
