/* ==========================================================================
   WaveLab Grapher — math-input.js
   Desmos風 リッチ数式入力フィールド
   ・`^` 非表示・肩付き指数入力モード対応
   ・`/` 非表示・縦積み分数入力モード（分子／分母）対応
   ========================================================================== */
(function (global) {
  "use strict";

  // イタリックにせず立体（ローマン体）で表示する関数名一覧
  const UPRIGHT_WORDS = new Set([
    "sin", "cos", "tan", "sec", "csc", "cot",
    "asin", "acos", "atan", "arcsin", "arccos", "arctan",
    "sinh", "cosh", "tanh",
    "exp", "ln", "log", "log10", "log2",
    "sqrt", "cbrt", "nthroot", "root",
    "abs", "sign", "sgn", "floor", "ceil", "round",
    "mod", "min", "max", "clamp",
    "step", "rect", "sinc", "square", "saw", "tri",
    "diff", "deriv", "fact", "gamma", "nCr", "nPr", "ifelse",
    "pi"
  ]);

  function createBlock(parentNode, parentSlot) {
    return {
      items: [], // { type: "char", ch } | { type: "sup", body, parentBlock } | { type: "frac", num, den, parentBlock }
      parentNode: parentNode || null,
      parentSlot: parentSlot || null // "sup" | "num" | "den" | null
    };
  }

  function reparentItems(items, newParentBlock) {
    for (let i = 0; i < items.length; i++) {
      const t = items[i].type;
      if (t === "sup" || t === "frac" || t === "integral" || t === "root") {
        items[i].parentBlock = newParentBlock;
      }
    }
  }

  function splitTopLevelArgs3(str) {
    const parts = [];
    let dP = 0, dB = 0, last = 0;
    for (let i = 0; i < str.length; i++) {
      const c = str[i];
      if (c === "(") dP++;
      else if (c === ")") dP--;
      else if (c === "{") dB++;
      else if (c === "}") dB--;
      else if (c === "," && dP === 0 && dB === 0) {
        parts.push(str.slice(last, i).trim());
        last = i + 1;
      }
    }
    parts.push(str.slice(last).trim());
    return parts;
  }

  function isBreakCharForFrac(ch) {
    return "+-*=<>:,({[| \t".indexOf(ch) !== -1;
  }

  /**
   * ブロック内の `endOffset` の直前にある「分数分子に吸い上げるべき項」の開始インデックスを返す
   */
  function findNumeratorStart(items, endOffset) {
    if (endOffset <= 0) return 0;
    const prev = items[endOffset - 1];
    if (prev.type === "char" && isBreakCharForFrac(prev.ch)) {
      return endOffset;
    }

    let i = endOffset;
    while (i > 0) {
      const it = items[i - 1];
      if (it.type === "sup" || it.type === "frac") {
        i--;
        continue;
      }
      const ch = it.ch;
      if (ch === ")") {
        // 対応する '(' まで戻る
        let depth = 1;
        i -= 2;
        while (i >= 0 && depth > 0) {
          if (items[i].type === "char") {
            if (items[i].ch === ")") depth++;
            else if (items[i].ch === "(") depth--;
          }
          if (depth > 0) i--;
        }
        if (i < 0) { i = 0; break; }
        // '(' の直前に `sin` 等の関数名がある場合はそこも含める
        let fnStart = i;
        while (fnStart > 0 && items[fnStart - 1].type === "char" && /[a-zA-Z0-9_]/.test(items[fnStart - 1].ch)) {
          fnStart--;
        }
        if (fnStart < i) {
          let word = "";
          for (let k = fnStart; k < i; k++) word += items[k].ch;
          if (UPRIGHT_WORDS.has(word)) {
            i = fnStart;
          }
        }
        break;
      }
      if (isBreakCharForFrac(ch)) {
        break;
      }
      i--;
    }
    return i;
  }

  /**
   * プレーン文字列（例: "e^(-ax) cos wx" や "(x+1)/(x-1)" や "1/2"）を
   * 指数ノード `sup`・分数ノード `frac` を含むリッチ Block ツリーに変換する
   */
  function parseStringToBlock(str, parentNode, parentSlot) {
    const block = createBlock(parentNode || null, parentSlot || null);
    if (!str) return block;

    let i = 0;
    const n = str.length;

    while (i < n) {
      const ch = str[i];

      // `sqrt(...)`, `cbrt(...)`, `nthroot(body, n)`, `root(n, body)` を根号ブロックに変換
      const rootMatch = /^(sqrt|cbrt|nthroot|root)\(/.exec(str.slice(i));
      if (rootMatch && (i === 0 || !/[a-zA-Z0-9_]/.test(str[i - 1]))) {
        const fnName = rootMatch[1];
        let depth = 1;
        let j = i + fnName.length + 1;
        while (j < n && depth > 0) {
          if (str[j] === "(") depth++;
          else if (str[j] === ")") depth--;
          j++;
        }
        if (depth === 0) {
          const inner = str.slice(i + fnName.length + 1, j - 1);
          const args = splitTopLevelArgs3(inner);
          const rootNode = { type: "root", index: null, body: null, parentBlock: block };
          if (fnName === "sqrt" && args.length === 1) {
            rootNode.body = parseStringToBlock(args[0], rootNode, "root-body");
            block.items.push(rootNode);
            i = j;
            continue;
          } else if (fnName === "cbrt" && args.length === 1) {
            rootNode.index = parseStringToBlock("3", rootNode, "root-index");
            rootNode.body = parseStringToBlock(args[0], rootNode, "root-body");
            block.items.push(rootNode);
            i = j;
            continue;
          } else if ((fnName === "nthroot" || fnName === "root") && args.length === 2) {
            const bodyStr = fnName === "nthroot" ? args[0] : args[1];
            const idxStr = fnName === "nthroot" ? args[1] : args[0];
            rootNode.index = parseStringToBlock(idxStr, rootNode, "root-index");
            rootNode.body = parseStringToBlock(bodyStr, rootNode, "root-body");
            block.items.push(rootNode);
            i = j;
            continue;
          }
        }
      }

      // `int(body, a, b)` をインテグラル記号付きブロックに変換
      if (str.startsWith("int(", i) && (i === 0 || !/[a-zA-Z0-9_]/.test(str[i - 1]))) {
        let depth = 1;
        let j = i + 4;
        while (j < n && depth > 0) {
          if (str[j] === "(") depth++;
          else if (str[j] === ")") depth--;
          j++;
        }
        if (depth === 0) {
          const inner = str.slice(i + 4, j - 1);
          const args = splitTopLevelArgs3(inner);
          if (args.length === 3) {
            const intNode = { type: "integral", body: null, lower: null, upper: null, parentBlock: block };
            intNode.body = parseStringToBlock(args[0], intNode, "int-body");
            intNode.lower = parseStringToBlock(args[1], intNode, "int-lower");
            intNode.upper = parseStringToBlock(args[2], intNode, "int-upper");
            block.items.push(intNode);
            i = j;
            continue;
          }
        }
      }

      if (ch === "^") {
        i++;
        const supNode = { type: "sup", body: null, parentBlock: block };
        if (i >= n) {
          supNode.body = createBlock(supNode, "sup");
          block.items.push(supNode);
          break;
        }

        if (str[i] === "(") {
          let depth = 1;
          let j = i + 1;
          while (j < n && depth > 0) {
            if (str[j] === "(") depth++;
            else if (str[j] === ")") depth--;
            j++;
          }
          const inner = depth === 0 ? str.slice(i + 1, j - 1) : str.slice(i + 1);
          supNode.body = parseStringToBlock(inner, supNode, "sup");
          i = j;
        } else {
          let j = i;
          if (str[j] === "-" || str[j] === "+") j++;
          if (j < n && /[0-9.]/.test(str[j])) {
            while (j < n && /[0-9.]/.test(str[j])) j++;
          } else if (j < n && /[a-zA-Z_]/.test(str[j])) {
            j++;
            while (j < n && /[0-9]/.test(str[j])) j++;
          }
          if (j < n && str[j] === "^") {
            let k = j + 1;
            if (k < n && str[k] === "(") {
              let d = 1;
              k++;
              while (k < n && d > 0) {
                if (str[k] === "(") d++;
                else if (str[k] === ")") d--;
                k++;
              }
              j = k;
            } else {
              if (k < n && (str[k] === "-" || str[k] === "+")) k++;
              while (k < n && /[a-zA-Z0-9.]/.test(str[k])) k++;
              j = k;
            }
          }
          const expPart = str.slice(i, j);
          supNode.body = parseStringToBlock(expPart, supNode, "sup");
          i = j;
        }
        block.items.push(supNode);
        continue;
      }

      if (ch === "/") {
        // 直前がスペースだった場合、パース時はスペースを飛ばして直前の項を分子にする
        let trimmedEnd = block.items.length;
        while (
          trimmedEnd > 0 &&
          block.items[trimmedEnd - 1].type === "char" &&
          block.items[trimmedEnd - 1].ch === " "
        ) {
          trimmedEnd--;
        }
        const hadTrailingSpaces = block.items.length - trimmedEnd;
        const numStart = findNumeratorStart(block.items, trimmedEnd);
        let numItems = block.items.slice(numStart, trimmedEnd);
        block.items.splice(numStart, trimmedEnd - numStart + hadTrailingSpaces);

        // もし分子が外側括弧 `( ... )` だけで包まれているなら外側の括弧を剥がす
        if (isWrappedInSingleParens(numItems)) {
          numItems = numItems.slice(1, -1);
        }

        const fracNode = { type: "frac", num: null, den: null, parentBlock: block };
        const numBlock = createBlock(fracNode, "num");
        reparentItems(numItems, numBlock);
        numBlock.items = numItems;
        fracNode.num = numBlock;

        // 分母側をスキャン
        i++;
        while (i < n && str[i] === " ") i++;

        if (i >= n) {
          fracNode.den = createBlock(fracNode, "den");
          block.items.push(fracNode);
          break;
        }

        if (str[i] === "(") {
          let depth = 1;
          let j = i + 1;
          while (j < n && depth > 0) {
            if (str[j] === "(") depth++;
            else if (str[j] === ")") depth--;
            j++;
          }
          const inner = depth === 0 ? str.slice(i + 1, j - 1) : str.slice(i + 1);
          fracNode.den = parseStringToBlock(inner, fracNode, "den");
          i = j;
        } else {
          // 微分記法 `d/dx(...)` や `df/dx` のとき、分母は `dx` の2文字だけにして直後の `(` を分母に含めない
          const isDiffNumerator =
            numItems.length >= 1 &&
            numItems[0].type === "char" &&
            numItems[0].ch === "d" &&
            numItems.length <= 2;
          const diffDenMatch = isDiffNumerator ? /^(d[a-zA-Z])(?![a-zA-Z0-9_])/.exec(str.slice(i)) : null;

          if (diffDenMatch) {
            fracNode.den = parseStringToBlock(diffDenMatch[1], fracNode, "den");
            i += diffDenMatch[1].length;
          } else {
            // 次の区切り演算子または空白の手前までを分母とする
            let j = i;
            while (j < n) {
              const c = str[j];
              if (c === "(") {
                let depth = 1;
                j++;
                while (j < n && depth > 0) {
                  if (str[j] === "(") depth++;
                  else if (str[j] === ")") depth--;
                  j++;
                }
                continue;
              }
              if ("+-*/=<>:,}) \t".indexOf(c) !== -1) {
                break;
              }
              j++;
            }
            const denPart = str.slice(i, j);
            fracNode.den = parseStringToBlock(denPart, fracNode, "den");
            i = j;
          }
        }

        block.items.push(fracNode);
        continue;
      }

      block.items.push({ type: "char", ch: ch });
      i++;
    }

    return block;
  }

  function isWrappedInSingleParens(items) {
    if (items.length < 2) return false;
    const first = items[0];
    const last = items[items.length - 1];
    if (first.type !== "char" || first.ch !== "(") return false;
    if (last.type !== "char" || last.ch !== ")") return false;
    let depth = 0;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type === "char") {
        if (items[i].ch === "(") depth++;
        else if (items[i].ch === ")") depth--;
        if (depth === 0 && i < items.length - 1) return false;
      }
    }
    return depth === 0;
  }

  /**
   * ブロックを計算・クリップボード用のプレーン文字列にシリアライズ
   */
  function serializeBlock(block, forClipboard) {
    const out = [];
    for (let i = 0; i < block.items.length; i++) {
      const it = block.items[i];
      if (it.type === "char") {
        out.push(it.ch);
      } else if (it.type === "sup") {
        const inner = serializeBlock(it.body, forClipboard);
        if (!inner) {
          out.push("^");
        } else if (/^(?:[0-9]+|[a-zA-Z])$/.test(inner)) {
          out.push("^" + inner);
        } else {
          out.push("^(" + inner + ")");
        }
      } else if (it.type === "frac") {
        const nStr = serializeBlock(it.num, forClipboard);
        const dStr = serializeBlock(it.den, forClipboard);
        const nFmt = !nStr ? "" : /^[a-zA-Z0-9.]+$/.test(nStr) ? nStr : "(" + nStr + ")";
        const dFmt = !dStr ? "" : /^[a-zA-Z0-9.]+$/.test(dStr) ? dStr : "(" + dStr + ")";
        out.push(nFmt + "/" + dFmt);
      } else if (it.type === "integral") {
        const bStr = serializeBlock(it.body, forClipboard);
        const lStr = serializeBlock(it.lower, forClipboard);
        const uStr = serializeBlock(it.upper, forClipboard);
        out.push("int(" + bStr + ", " + lStr + ", " + uStr + ")");
      } else if (it.type === "root") {
        const bStr = serializeBlock(it.body, forClipboard);
        if (!it.index) {
          out.push("sqrt(" + bStr + ")");
        } else {
          const iStr = serializeBlock(it.index, forClipboard);
          if (iStr === "3") out.push("cbrt(" + bStr + ")");
          else out.push("nthroot(" + bStr + ", " + iStr + ")");
        }
      }
    }
    return out.join("");
  }

  /**
   * 連続する英字列が関数名（立体）か変数（斜体）か判定
   */
  function classifyCharStyles(items) {
    const classes = new Array(items.length).fill("m-char");
    let i = 0;
    while (i < items.length) {
      const it = items[i];
      if (it.type !== "char") {
        i++;
        continue;
      }
      const ch = it.ch;
      if (/[a-zA-Z]/.test(ch)) {
        const start = i;
        let word = "";
        while (i < items.length && items[i].type === "char" && /[a-zA-Z0-9_]/.test(items[i].ch)) {
          word += items[i].ch;
          i++;
        }
        let wPos = 0;
        while (wPos < word.length) {
          let matchedFn = null;
          UPRIGHT_WORDS.forEach(function (fn) {
            if (word.startsWith(fn, wPos) && (!matchedFn || fn.length > matchedFn.length)) {
              matchedFn = fn;
            }
          });
          if (matchedFn) {
            for (let k = 0; k < matchedFn.length; k++) {
              classes[start + wPos + k] = "m-char m-fn";
            }
            wPos += matchedFn.length;
          } else {
            const c = word[wPos];
            classes[start + wPos] = /[0-9]/.test(c) ? "m-char m-num" : "m-char m-var";
            wPos++;
          }
        }
        continue;
      }
      if (/[0-9.]/.test(ch)) {
        classes[i] = "m-char m-num";
      } else if ("+-*=<>".indexOf(ch) !== -1) {
        classes[i] = "m-char m-op";
      }
      i++;
    }
    return classes;
  }

  /**
   * リッチ数式入力インスタンスを生成
   */
  function createMathInput(options) {
    const opts = options || {};
    const rootEl = document.createElement("div");
    rootEl.className = "math-editor";
    rootEl.setAttribute("role", "textbox");
    rootEl.setAttribute("aria-label", opts.ariaLabel || "数式入力欄");

    const displayEl = document.createElement("div");
    displayEl.className = "math-display";

    const placeholderEl = document.createElement("div");
    placeholderEl.className = "math-placeholder";
    placeholderEl.textContent = opts.placeholder || "数式を入力 (例: sin x, sin(ax), e^x, 1/x)";

    const proxyInput = document.createElement("textarea");
    proxyInput.className = "math-proxy-input";
    proxyInput.setAttribute("rows", "1");
    proxyInput.setAttribute("inputmode", "none");
    proxyInput.setAttribute("spellcheck", "false");
    proxyInput.setAttribute("autocomplete", "off");
    proxyInput.setAttribute("autocapitalize", "off");

    rootEl.appendChild(placeholderEl);
    rootEl.appendChild(displayEl);
    rootEl.appendChild(proxyInput);

    let rootBlock = parseStringToBlock(opts.value || "", null, null);
    let cursor = { block: rootBlock, offset: rootBlock.items.length };
    let selection = null; // { block, anchor, focus } (範囲選択)
    let isFocused = false;
    let allSelected = false;
    let isComposing = false;
    let isPointerSelecting = false;

    function getSelectionRange(blk) {
      if (!selection || selection.block !== blk || selection.anchor === selection.focus) return null;
      return [Math.min(selection.anchor, selection.focus), Math.max(selection.anchor, selection.focus)];
    }

    function deleteSelectionIfAny() {
      if (allSelected) {
        rootBlock = createBlock(null, null);
        cursor = { block: rootBlock, offset: 0 };
        allSelected = false;
        selection = null;
        return true;
      }
      if (selection && selection.anchor !== selection.focus) {
        const lo = Math.min(selection.anchor, selection.focus);
        const hi = Math.max(selection.anchor, selection.focus);
        selection.block.items.splice(lo, hi - lo);
        cursor = { block: selection.block, offset: lo };
        selection = null;
        return true;
      }
      return false;
    }

    function getActiveMode() {
      if (!cursor.block.parentNode) return null;
      if (cursor.block.parentSlot === "sup") return "sup";
      if (cursor.block.parentSlot === "num") return "frac-num";
      if (cursor.block.parentSlot === "den") return "frac-den";
      if (cursor.block.parentSlot === "int-lower") return "int-lower";
      if (cursor.block.parentSlot === "int-upper") return "int-upper";
      if (cursor.block.parentSlot === "int-body") return "int-body";
      if (cursor.block.parentSlot === "root-index") return "root-index";
      if (cursor.block.parentSlot === "root-body") return "root-body";
      return null;
    }

    function isEmpty() {
      return rootBlock.items.length === 0;
    }

    function notifyChange() {
      render();
      if (typeof opts.onInput === "function") {
        opts.onInput(serializeBlock(rootBlock, false), getActiveMode());
      }
      if (typeof opts.onModeChange === "function") {
        opts.onModeChange(getActiveMode());
      }
    }

    function notifyCursorMove() {
      render();
      if (typeof opts.onModeChange === "function") {
        opts.onModeChange(getActiveMode());
      }
    }

    function clearIfAllSelected() {
      return deleteSelectionIfAny();
    }

    /** 指数モード開始（`^` キーまたはパレットの xⁿ） */
    function enterSuperscript() {
      clearIfAllSelected();
      const supNode = { type: "sup", body: null, parentBlock: cursor.block };
      supNode.body = createBlock(supNode, "sup");
      cursor.block.items.splice(cursor.offset, 0, supNode);
      cursor = { block: supNode.body, offset: 0 };
      notifyChange();
    }

    /** 分数入力モード開始（`/` キーまたはパレットの「分数 a/b」） */
    function enterFraction(forceEmpty) {
      clearIfAllSelected();
      const fracNode = { type: "frac", num: null, den: null, parentBlock: cursor.block };
      const numBlock = createBlock(fracNode, "num");
      const denBlock = createBlock(fracNode, "den");
      fracNode.num = numBlock;
      fracNode.den = denBlock;

      if (forceEmpty) {
        cursor.block.items.splice(cursor.offset, 0, fracNode);
        cursor = { block: numBlock, offset: 0 };
        notifyChange();
        return;
      }

      const numStart = findNumeratorStart(cursor.block.items, cursor.offset);
      let numItems = cursor.block.items.slice(numStart, cursor.offset);
      cursor.block.items.splice(numStart, cursor.offset - numStart);

      if (isWrappedInSingleParens(numItems)) {
        numItems = numItems.slice(1, -1);
      }

      reparentItems(numItems, numBlock);
      numBlock.items = numItems;

      cursor.block.items.splice(numStart, 0, fracNode);
      // 直前の項を吸い上げた場合は分母へ、空だった場合は分子へカーソルを置く
      if (numItems.length > 0) {
        cursor = { block: denBlock, offset: 0 };
      } else {
        cursor = { block: numBlock, offset: 0 };
      }
      notifyChange();
    }

    /** 現在のサブブロック（指数・分子・分母）から1段外（右隣）のベースラインへ抜ける */
    function exitCurrentSubBlock() {
      if (!cursor.block.parentNode) return false;
      const node = cursor.block.parentNode;
      const parentBlock = node.parentBlock;
      const idx = parentBlock.items.indexOf(node);
      cursor = { block: parentBlock, offset: idx + 1 };
      notifyCursorMove();
      return true;
    }

    function exitAllSubBlocks() {
      while (cursor.block.parentNode) {
        const node = cursor.block.parentNode;
        const parentBlock = node.parentBlock;
        const idx = parentBlock.items.indexOf(node);
        cursor = { block: parentBlock, offset: idx + 1 };
      }
    }

    function insertRawText(rawStr, cursorBack) {
      if (!rawStr) return;
      clearIfAllSelected();

      let str = String(rawStr).replace(/[！-～]/g, function (c) {
        return String.fromCharCode(c.charCodeAt(0) - 0xfee0);
      });
      str = str.replace(/　/g, " ");

      if (str === "^()") {
        enterSuperscript();
        return;
      }
      if (str === "()/()" || str === "__FRAC__") {
        enterFraction(true);
        return;
      }
      if (str === "/") {
        enterFraction(false);
        return;
      }

      if (cursorBack && cursorBack > 0 && str.indexOf("^") === -1 && str.indexOf("/") === -1) {
        for (let i = 0; i < str.length; i++) {
          cursor.block.items.splice(cursor.offset, 0, { type: "char", ch: str[i] });
          cursor.offset++;
        }
        cursor.offset = Math.max(0, cursor.offset - cursorBack);
        notifyChange();
        return;
      }

      if (str.length === 1) {
        const ch = str[0];
        if (ch === "^") {
          enterSuperscript();
          return;
        }
        if (ch === "/") {
          enterFraction(false);
          return;
        }
        if (ch === "=" && cursor.block.parentNode) {
          exitAllSubBlocks();
        }
        // `sqrt` または `cbrt` と入力したら自動で根号ブロック（√□ / ∛□）に変換
        if (ch === "t" && cursor.offset >= 3) {
          const prev3 = cursor.block.items.slice(cursor.offset - 3, cursor.offset);
          const prev4 = cursor.offset >= 4 ? cursor.block.items[cursor.offset - 4] : null;
          const prev4IsAlpha = prev4 && prev4.type === "char" && /[a-zA-Z]/.test(prev4.ch);
          if (!prev4IsAlpha && prev3.every(function (it) { return it.type === "char"; })) {
            const w3 = prev3.map(function (it) { return it.ch; }).join("");
            if (w3 === "sqr" || w3 === "cbr") {
              const rootNode = {
                type: "root",
                index: w3 === "cbr" ? parseStringToBlock("3", null, "root-index") : null,
                body: null,
                parentBlock: cursor.block
              };
              if (rootNode.index) rootNode.index.parentNode = rootNode;
              rootNode.body = createBlock(rootNode, "root-body");
              cursor.block.items.splice(cursor.offset - 3, 3, rootNode);
              cursor = { block: rootNode.body, offset: 0 };
              notifyChange();
              return;
            }
          }
        }
        // `pi` と入力したら自動で `π` に変換（直前が `p` で、その前が英字でない場合）
        if (ch === "i" && cursor.offset >= 1) {
          const prevIt = cursor.block.items[cursor.offset - 1];
          const prevPrev = cursor.offset >= 2 ? cursor.block.items[cursor.offset - 2] : null;
          const prevPrevIsAlpha = prevPrev && prevPrev.type === "char" && /[a-zA-Z]/.test(prevPrev.ch);
          if (prevIt && prevIt.type === "char" && prevIt.ch === "p" && !prevPrevIsAlpha) {
            cursor.block.items.splice(cursor.offset - 1, 1, { type: "char", ch: "π" });
            notifyChange();
            return;
          }
        }
        if (ch === "(" || ch === "{") {
          const closeCh = ch === "(" ? ")" : "}";
          cursor.block.items.splice(cursor.offset, 0, { type: "char", ch: ch }, { type: "char", ch: closeCh });
          cursor.offset++;
          notifyChange();
          return;
        }
        if (ch === ")" || ch === "}") {
          const nextIt = cursor.block.items[cursor.offset];
          if (nextIt && nextIt.type === "char" && nextIt.ch === ch) {
            cursor.offset++;
            notifyCursorMove();
            return;
          }
        }
        cursor.block.items.splice(cursor.offset, 0, { type: "char", ch: ch });
        cursor.offset++;
        notifyChange();
        return;
      }

      // 複数文字ペースト・パレット挿入（`e^` や `x^2` や `1/x` を構造化挿入）
      const parsedFrag = parseStringToBlock(str, cursor.block.parentNode, cursor.block.parentSlot);
      let lastInserted = null;
      for (let i = 0; i < parsedFrag.items.length; i++) {
        const item = parsedFrag.items[i];
        if (item.type === "sup" || item.type === "frac" || item.type === "integral" || item.type === "root") item.parentBlock = cursor.block;
        cursor.block.items.splice(cursor.offset, 0, item);
        cursor.offset++;
        lastInserted = item;
      }
      if (lastInserted && lastInserted.type === "sup" && lastInserted.body.items.length === 0) {
        cursor = { block: lastInserted.body, offset: 0 };
      } else if (lastInserted && lastInserted.type === "frac" && lastInserted.den.items.length === 0) {
        cursor = { block: lastInserted.den, offset: 0 };
      } else if (lastInserted && lastInserted.type === "integral" && lastInserted.body.items.length === 0) {
        cursor = { block: lastInserted.body, offset: 0 };
      } else if (lastInserted && lastInserted.type === "root" && lastInserted.body.items.length === 0) {
        cursor = { block: lastInserted.body, offset: 0 };
      } else if (cursorBack && cursorBack > 0) {
        cursor.offset = Math.max(0, cursor.offset - cursorBack);
      }
      notifyChange();
    }

    function moveLeft() {
      if (allSelected) {
        allSelected = false;
        cursor = { block: rootBlock, offset: 0 };
        notifyCursorMove();
        return;
      }
      if (cursor.offset > 0) {
        const prev = cursor.block.items[cursor.offset - 1];
        if (prev.type === "sup") {
          cursor = { block: prev.body, offset: prev.body.items.length };
        } else if (prev.type === "frac") {
          cursor = { block: prev.den, offset: prev.den.items.length };
        } else if (prev.type === "integral") {
          cursor = { block: prev.body, offset: prev.body.items.length };
        } else {
          cursor.offset--;
        }
        notifyCursorMove();
      } else if (cursor.block.parentNode) {
        const node = cursor.block.parentNode;
        if (node.type === "frac" && cursor.block.parentSlot === "den") {
          cursor = { block: node.num, offset: node.num.items.length };
        } else if (node.type === "integral" && cursor.block.parentSlot === "int-body") {
          cursor = { block: node.upper, offset: node.upper.items.length };
        } else if (node.type === "integral" && cursor.block.parentSlot === "int-upper") {
          cursor = { block: node.lower, offset: node.lower.items.length };
        } else {
          const parentBlock = node.parentBlock;
          const idx = parentBlock.items.indexOf(node);
          cursor = { block: parentBlock, offset: idx };
        }
        notifyCursorMove();
      }
    }

    function moveRight() {
      if (allSelected) {
        allSelected = false;
        cursor = { block: rootBlock, offset: rootBlock.items.length };
        notifyCursorMove();
        return;
      }
      if (cursor.offset < cursor.block.items.length) {
        const next = cursor.block.items[cursor.offset];
        if (next.type === "sup") {
          cursor = { block: next.body, offset: 0 };
        } else if (next.type === "frac") {
          cursor = { block: next.num, offset: 0 };
        } else if (next.type === "integral") {
          cursor = { block: next.lower, offset: 0 };
        } else {
          cursor.offset++;
        }
        notifyCursorMove();
      } else if (cursor.block.parentNode) {
        const node = cursor.block.parentNode;
        if (node.type === "frac" && cursor.block.parentSlot === "num") {
          cursor = { block: node.den, offset: 0 };
          notifyCursorMove();
        } else if (node.type === "integral" && cursor.block.parentSlot === "int-lower") {
          cursor = { block: node.upper, offset: 0 };
          notifyCursorMove();
        } else if (node.type === "integral" && cursor.block.parentSlot === "int-upper") {
          cursor = { block: node.body, offset: 0 };
          notifyCursorMove();
        } else {
          exitCurrentSubBlock();
        }
      }
    }

    function handleBackspace() {
      if (clearIfAllSelected()) {
        notifyChange();
        return;
      }

      if (cursor.block === rootBlock && rootBlock.items.length === 0) {
        if (typeof opts.onEmptyBackspace === "function") opts.onEmptyBackspace();
        return;
      }

      if (cursor.offset > 0) {
        const prev = cursor.block.items[cursor.offset - 1];
        if (prev.type === "char") {
          const next = cursor.block.items[cursor.offset];
          if (next && next.type === "char" && ((prev.ch === "(" && next.ch === ")") || (prev.ch === "{" && next.ch === "}"))) {
            cursor.block.items.splice(cursor.offset - 1, 2);
            cursor.offset--;
            notifyChange();
            return;
          }
          cursor.block.items.splice(cursor.offset - 1, 1);
          cursor.offset--;
          notifyChange();
        } else if (prev.type === "sup") {
          if (prev.body.items.length === 0) {
            cursor.block.items.splice(cursor.offset - 1, 1);
            cursor.offset--;
            notifyChange();
          } else {
            cursor = { block: prev.body, offset: prev.body.items.length };
            notifyCursorMove();
          }
        } else if (prev.type === "frac") {
          if (prev.num.items.length === 0 && prev.den.items.length === 0) {
            cursor.block.items.splice(cursor.offset - 1, 1);
            cursor.offset--;
            notifyChange();
          } else {
            cursor = { block: prev.den, offset: prev.den.items.length };
            notifyCursorMove();
          }
        }
      } else if (cursor.block.parentNode) {
        const node = cursor.block.parentNode;
        const parentBlock = node.parentBlock;
        const idx = parentBlock.items.indexOf(node);

        if (node.type === "sup") {
          const remaining = cursor.block.items.slice();
          reparentItems(remaining, parentBlock);
          parentBlock.items.splice.apply(parentBlock.items, [idx, 1].concat(remaining));
          cursor = { block: parentBlock, offset: idx };
          notifyChange();
        } else if (node.type === "frac") {
          if (cursor.block.parentSlot === "den") {
            // 分母の先頭で Backspace: 分数を解除して分子をベースラインに展開（分母の中身も後ろに保持）
            const numItems = node.num.items.slice();
            const denItems = node.den.items.slice();
            reparentItems(numItems, parentBlock);
            reparentItems(denItems, parentBlock);
            const combined = numItems.concat(denItems);
            parentBlock.items.splice.apply(parentBlock.items, [idx, 1].concat(combined));
            cursor = { block: parentBlock, offset: idx + numItems.length };
            notifyChange();
          } else {
            // 分子の先頭で Backspace: 分数を解除して残りの分子＋分母をベースラインへ展開
            const numItems = node.num.items.slice();
            const denItems = node.den.items.slice();
            reparentItems(numItems, parentBlock);
            reparentItems(denItems, parentBlock);
            const combined = numItems.concat(denItems);
            parentBlock.items.splice.apply(parentBlock.items, [idx, 1].concat(combined));
            cursor = { block: parentBlock, offset: idx };
            notifyChange();
          }
        }
      }
    }

    function handleDelete() {
      if (clearIfAllSelected()) {
        notifyChange();
        return;
      }
      if (cursor.offset < cursor.block.items.length) {
        cursor.block.items.splice(cursor.offset, 1);
        notifyChange();
      }
    }

    // =======================================================================
    // DOM レンダリング（肩付き指数 ＆ 縦積み分数 ＆ 点滅カーソル）
    // =======================================================================
    function isBlockAncestorOf(targetBlock, currentBlock) {
      let b = currentBlock;
      while (b) {
        if (b === targetBlock) return true;
        b = b.parentNode ? b.parentNode.parentBlock : null;
      }
      return false;
    }

    function renderSlotContent(slotBlock, emptyClassName) {
      if (slotBlock.items.length === 0) {
        const emptyBox = document.createElement("span");
        emptyBox.className = emptyClassName;
        if (isFocused && !allSelected && cursor.block === slotBlock && cursor.offset === 0) {
          const caret = document.createElement("span");
          caret.className = "m-caret";
          emptyBox.appendChild(caret);
        }
        emptyBox.addEventListener("mousedown", function (e) {
          e.preventDefault();
          e.stopPropagation();
          allSelected = false;
          cursor = { block: slotBlock, offset: 0 };
          focusEditor();
          notifyCursorMove();
        });
        return emptyBox;
      }
      return renderBlockDom(slotBlock);
    }

    function renderBlockDom(block) {
      const span = document.createElement("span");
      span.className = "m-block";

      const styles = classifyCharStyles(block.items);
      const selRange = getSelectionRange(block);

      for (let i = 0; i <= block.items.length; i++) {
        if (isFocused && !allSelected && !selRange && cursor.block === block && cursor.offset === i) {
          const caret = document.createElement("span");
          caret.className = "m-caret";
          span.appendChild(caret);
        }

        if (i === block.items.length) break;

        const it = block.items[i];
        const isSel = selRange && i >= selRange[0] && i < selRange[1];
        if (it.type === "char") {
          const chEl = document.createElement("span");
          chEl.className = styles[i] + (isSel ? " m-selected" : "");
          chEl.dataset.idx = String(i);
          chEl.textContent = it.ch === "-" ? "−" : it.ch;
          (function (targetBlock, idx, el) {
            el.addEventListener("mousedown", function (e) {
              e.preventDefault();
              e.stopPropagation();
              allSelected = false;
              const rect = el.getBoundingClientRect();
              const isRightHalf = e.clientX > rect.left + rect.width / 2;
              const pos = isRightHalf ? idx + 1 : idx;
              cursor = { block: targetBlock, offset: pos };
              selection = { block: targetBlock, anchor: pos, focus: pos };
              isPointerSelecting = true;
              focusEditor();
              notifyCursorMove();
            });
            el.addEventListener("mousemove", function (e) {
              if (!isPointerSelecting || !selection || selection.block !== targetBlock) return;
              const rect = el.getBoundingClientRect();
              const isRightHalf = e.clientX > rect.left + rect.width / 2;
              const pos = isRightHalf ? idx + 1 : idx;
              if (selection.focus !== pos) {
                selection.focus = pos;
                cursor = { block: targetBlock, offset: pos };
                render();
              }
            });
          })(block, i, chEl);
          span.appendChild(chEl);
        } else if (it.type === "sup") {
          const supEl = document.createElement("span");
          const isCursorInside = isBlockAncestorOf(it.body, cursor.block);
          supEl.className = "m-sup" + (isFocused && isCursorInside ? " active-sup" : "");
          supEl.appendChild(renderSlotContent(it.body, "m-sup-placeholder"));

          (function (supBody) {
            supEl.addEventListener("mousedown", function (e) {
              e.preventDefault();
              e.stopPropagation();
              allSelected = false;
              cursor = { block: supBody, offset: supBody.items.length };
              focusEditor();
              notifyCursorMove();
            });
          })(it.body);

          span.appendChild(supEl);
        } else if (it.type === "frac") {
          const fracEl = document.createElement("span");
          fracEl.className = "m-frac";

          const numEl = document.createElement("span");
          numEl.className = "m-frac-num" + (isFocused && isBlockAncestorOf(it.num, cursor.block) ? " active-slot" : "");
          numEl.appendChild(renderSlotContent(it.num, "m-slot-placeholder"));
          (function (numBlk) {
            numEl.addEventListener("mousedown", function (e) {
              e.preventDefault();
              e.stopPropagation();
              allSelected = false;
              cursor = { block: numBlk, offset: numBlk.items.length };
              focusEditor();
              notifyCursorMove();
            });
          })(it.num);

          const barEl = document.createElement("span");
          barEl.className = "m-frac-bar";

          const denEl = document.createElement("span");
          denEl.className = "m-frac-den" + (isFocused && isBlockAncestorOf(it.den, cursor.block) ? " active-slot" : "");
          denEl.appendChild(renderSlotContent(it.den, "m-slot-placeholder"));
          (function (denBlk) {
            denEl.addEventListener("mousedown", function (e) {
              e.preventDefault();
              e.stopPropagation();
              allSelected = false;
              cursor = { block: denBlk, offset: denBlk.items.length };
              focusEditor();
              notifyCursorMove();
            });
          })(it.den);

          fracEl.appendChild(numEl);
          fracEl.appendChild(barEl);
          fracEl.appendChild(denEl);
          span.appendChild(fracEl);
        } else if (it.type === "integral") {
          const intEl = document.createElement("span");
          intEl.className = "m-int";

          const symCol = document.createElement("span");
          symCol.className = "m-int-symcol";

          const upperEl = document.createElement("span");
          upperEl.className = "m-int-bound" + (isFocused && isBlockAncestorOf(it.upper, cursor.block) ? " active-slot" : "");
          upperEl.appendChild(renderSlotContent(it.upper, "m-slot-placeholder"));
          (function (ub) {
            upperEl.addEventListener("mousedown", function (e) {
              e.preventDefault();
              e.stopPropagation();
              allSelected = false;
              cursor = { block: ub, offset: ub.items.length };
              focusEditor();
              notifyCursorMove();
            });
          })(it.upper);

          const symEl = document.createElement("span");
          symEl.className = "m-int-sign";
          symEl.textContent = "∫";

          const lowerEl = document.createElement("span");
          lowerEl.className = "m-int-bound" + (isFocused && isBlockAncestorOf(it.lower, cursor.block) ? " active-slot" : "");
          lowerEl.appendChild(renderSlotContent(it.lower, "m-slot-placeholder"));
          (function (lb) {
            lowerEl.addEventListener("mousedown", function (e) {
              e.preventDefault();
              e.stopPropagation();
              allSelected = false;
              cursor = { block: lb, offset: lb.items.length };
              focusEditor();
              notifyCursorMove();
            });
          })(it.lower);

          symCol.appendChild(upperEl);
          symCol.appendChild(symEl);
          symCol.appendChild(lowerEl);

          const bodyEl = document.createElement("span");
          bodyEl.className = "m-int-body" + (isFocused && isBlockAncestorOf(it.body, cursor.block) ? " active-slot" : "");
          bodyEl.appendChild(renderSlotContent(it.body, "m-slot-placeholder"));
          (function (bb) {
            bodyEl.addEventListener("mousedown", function (e) {
              e.preventDefault();
              e.stopPropagation();
              allSelected = false;
              cursor = { block: bb, offset: bb.items.length };
              focusEditor();
              notifyCursorMove();
            });
          })(it.body);

          const dxEl = document.createElement("span");
          dxEl.className = "m-int-dx";
          dxEl.innerHTML = '<span class="m-char m-var">d</span><span class="m-char m-var">x</span>';

          intEl.appendChild(symCol);
          intEl.appendChild(bodyEl);
          intEl.appendChild(dxEl);
          span.appendChild(intEl);
        } else if (it.type === "root") {
          const rootWrap = document.createElement("span");
          rootWrap.className = "m-root" + (isSel ? " m-selected" : "");

          if (it.index) {
            const idxEl = document.createElement("span");
            idxEl.className = "m-root-index" + (isFocused && isBlockAncestorOf(it.index, cursor.block) ? " active-slot" : "");
            idxEl.appendChild(renderSlotContent(it.index, "m-slot-placeholder"));
            (function (ib) {
              idxEl.addEventListener("mousedown", function (e) {
                e.preventDefault();
                e.stopPropagation();
                allSelected = false;
                selection = null;
                cursor = { block: ib, offset: ib.items.length };
                focusEditor();
                notifyCursorMove();
              });
            })(it.index);
            rootWrap.appendChild(idxEl);
          }

          const radEl = document.createElement("span");
          radEl.className = "m-root-rad";
          radEl.textContent = "√";

          const bodyEl = document.createElement("span");
          bodyEl.className = "m-root-body" + (isFocused && isBlockAncestorOf(it.body, cursor.block) ? " active-slot" : "");
          bodyEl.appendChild(renderSlotContent(it.body, "m-slot-placeholder"));
          (function (rb) {
            bodyEl.addEventListener("mousedown", function (e) {
              e.preventDefault();
              e.stopPropagation();
              allSelected = false;
              selection = null;
              cursor = { block: rb, offset: rb.items.length };
              focusEditor();
              notifyCursorMove();
            });
          })(it.body);

          rootWrap.appendChild(radEl);
          rootWrap.appendChild(bodyEl);
          span.appendChild(rootWrap);
        }
      }

      return span;
    }

    function render() {
      placeholderEl.classList.toggle("hidden", !isEmpty());
      rootEl.classList.toggle("is-focused", isFocused);
      rootEl.classList.toggle("is-all-selected", allSelected);

      displayEl.innerHTML = "";
      displayEl.appendChild(renderBlockDom(rootBlock));
    }

    function focusEditor() {
      proxyInput.focus({ preventScroll: true });
      if (!isFocused) {
        isFocused = true;
        render();
        if (typeof opts.onFocus === "function") opts.onFocus();
      }
    }

    // =======================================================================
    // イベントハンドリング
    // =======================================================================
    rootEl.addEventListener("mousedown", function (e) {
      e.preventDefault();
      allSelected = false;
      const rect = displayEl.getBoundingClientRect();
      const firstChild = displayEl.firstChild;
      const contentWidth = firstChild ? firstChild.getBoundingClientRect().width : 0;
      if (e.clientX < rect.left + 4) {
        cursor = { block: rootBlock, offset: 0 };
      } else if (e.clientX >= rect.left + contentWidth - 2) {
        cursor = { block: rootBlock, offset: rootBlock.items.length };
      }
      focusEditor();
      notifyCursorMove();
    });

    window.addEventListener("mouseup", function () {
      isPointerSelecting = false;
    });

    proxyInput.addEventListener("focus", function () {
      isFocused = true;
      render();
      if (typeof opts.onFocus === "function") opts.onFocus();
      if (typeof opts.onModeChange === "function") opts.onModeChange(getActiveMode());
    });

    proxyInput.addEventListener("blur", function () {
      isFocused = false;
      allSelected = false;
      render();
      if (typeof opts.onModeChange === "function") opts.onModeChange(null);
    });

    proxyInput.addEventListener("compositionstart", function () { isComposing = true; });
    proxyInput.addEventListener("compositionend", function () {
      isComposing = false;
      const val = proxyInput.value;
      proxyInput.value = "";
      if (val) insertRawText(val, 0);
    });

    proxyInput.addEventListener("input", function () {
      if (isComposing) return;
      const val = proxyInput.value;
      proxyInput.value = "";
      if (val) insertRawText(val, 0);
    });

    proxyInput.addEventListener("keydown", function (e) {
      if (isComposing) return;

      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase();
        if (k === "a") {
          e.preventDefault();
          allSelected = true;
          render();
          return;
        }
        if (k === "c") {
          e.preventDefault();
          const txt = serializeBlock(rootBlock, true);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).catch(function () {});
          }
          return;
        }
        if (k === "x") {
          e.preventDefault();
          const txt = serializeBlock(rootBlock, true);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).catch(function () {});
          }
          rootBlock = createBlock(null, null);
          cursor = { block: rootBlock, offset: 0 };
          allSelected = false;
          notifyChange();
          return;
        }
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        moveLeft();
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        moveRight();
        return;
      }
      if (e.key === "ArrowUp") {
        if (cursor.block.parentNode && cursor.block.parentNode.type === "frac" && cursor.block.parentSlot === "den") {
          e.preventDefault();
          const fracNode = cursor.block.parentNode;
          cursor = { block: fracNode.num, offset: fracNode.num.items.length };
          notifyCursorMove();
        } else if (cursor.offset > 0 && cursor.block.items[cursor.offset - 1].type === "sup") {
          e.preventDefault();
          const prevSup = cursor.block.items[cursor.offset - 1];
          cursor = { block: prevSup.body, offset: prevSup.body.items.length };
          notifyCursorMove();
        }
        return;
      }
      if (e.key === "ArrowDown") {
        if (cursor.block.parentNode && cursor.block.parentNode.type === "frac" && cursor.block.parentSlot === "num") {
          e.preventDefault();
          const fracNode = cursor.block.parentNode;
          cursor = { block: fracNode.den, offset: 0 };
          notifyCursorMove();
        } else if (cursor.block.parentNode) {
          e.preventDefault();
          exitCurrentSubBlock();
        }
        return;
      }
      if (e.key === "Escape") {
        if (cursor.block.parentNode) {
          e.preventDefault();
          exitCurrentSubBlock();
        }
        return;
      }
      if (e.key === " ") {
        if (cursor.block.parentNode) {
          e.preventDefault();
          if (cursor.block.parentNode.type === "frac" && cursor.block.parentSlot === "num") {
            const fracNode = cursor.block.parentNode;
            cursor = { block: fracNode.den, offset: 0 };
            notifyCursorMove();
          } else {
            exitCurrentSubBlock();
          }
          return;
        }
      }
      if (e.key === "Home") {
        e.preventDefault();
        allSelected = false;
        cursor = { block: rootBlock, offset: 0 };
        notifyCursorMove();
        return;
      }
      if (e.key === "End") {
        e.preventDefault();
        allSelected = false;
        cursor = { block: rootBlock, offset: rootBlock.items.length };
        notifyCursorMove();
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
        return;
      }
      if (e.key === "Delete") {
        e.preventDefault();
        handleDelete();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (typeof opts.onEnter === "function") opts.onEnter();
        return;
      }
    });

    proxyInput.addEventListener("paste", function (e) {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData("text");
      if (text) insertRawText(text.replace(/[\r\n]+/g, " "), 0);
    });

    render();

    return {
      el: rootEl,
      focus: focusEditor,
      getValue: function () {
        return serializeBlock(rootBlock, false);
      },
      setValue: function (newStr) {
        rootBlock = parseStringToBlock(newStr || "", null, null);
        cursor = { block: rootBlock, offset: rootBlock.items.length };
        allSelected = false;
        render();
      },
      insertSnippet: function (snippet, cursorBack) {
        focusEditor();
        insertRawText(snippet, cursorBack || 0);
      },
      enterSuperscript: function () {
        focusEditor();
        enterSuperscript();
      },
      enterFraction: function (forceEmpty) {
        focusEditor();
        enterFraction(!!forceEmpty);
      },
      exitSubBlock: function () {
        focusEditor();
        exitCurrentSubBlock();
      },
      moveLeft: function () {
        focusEditor();
        moveLeft();
      },
      moveRight: function () {
        focusEditor();
        moveRight();
      },
      backspace: function () {
        focusEditor();
        handleBackspace();
      },
      triggerEnter: function () {
        if (typeof opts.onEnter === "function") opts.onEnter();
      },
      pressSpace: function () {
        focusEditor();
        if (cursor.block.parentNode) {
          if (cursor.block.parentNode.type === "frac" && cursor.block.parentSlot === "num") {
            const fracNode = cursor.block.parentNode;
            cursor = { block: fracNode.den, offset: 0 };
            notifyCursorMove();
          } else {
            exitCurrentSubBlock();
          }
        } else {
          insertRawText(" ", 0);
        }
      },
      getActiveMode: getActiveMode
    };
  }

  global.MathInput = {
    createMathInput: createMathInput,
    parseStringToBlock: parseStringToBlock,
    serializeBlock: serializeBlock
  };
})(window);
