/* ==========================================================================
   WaveLab Grapher — math-parser.js
   ・括弧省略関数 (sin x, cos 2x, sin ax, sin^2 x, sin^-1 x, ln x 等) 対応
   ・文字間の乗算記号省略 (sin(ax), ax^2+bx+c, xy=4, 2pix 等) 対応
   ・非TeX直感入力 → 自動LaTeX変換＆高速評価エンジン
   ========================================================================== */
(function (global) {
  "use strict";

  function factorial(n) {
    if (!Number.isFinite(n) || n < 0) return NaN;
    if (Math.abs(n - Math.round(n)) > 1e-9) return gammaLanczos(n + 1);
    const k = Math.round(n);
    if (k > 170) return Infinity;
    let r = 1;
    for (let i = 2; i <= k; i++) r *= i;
    return r;
  }

  function gammaLanczos(z) {
    if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gammaLanczos(1 - z));
    z -= 1;
    const p = [
      676.5203681218851, -1259.1392167224028, 771.32342877765313,
      -176.61502916214059, 12.507343278686905, -0.13857109526572012,
      9.9843695780195716e-6, 1.5056327351493116e-7
    ];
    let x = 0.99999999999980993;
    for (let i = 0; i < p.length; i++) x += p[i] / (z + i + 1);
    const t = z + p.length - 0.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }

  const BUILTIN_FUNCS = {
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    sec: function (x) { return 1 / Math.cos(x); },
    csc: function (x) { return 1 / Math.sin(x); },
    cot: function (x) { return 1 / Math.tan(x); },
    asin: Math.asin,
    acos: Math.acos,
    atan: Math.atan,
    arcsin: Math.asin,
    arccos: Math.acos,
    arctan: Math.atan,
    atan2: Math.atan2,
    sinh: Math.sinh,
    cosh: Math.cosh,
    tanh: Math.tanh,
    exp: Math.exp,
    ln: Math.log,
    log: Math.log10,
    log10: Math.log10,
    log2: Math.log2,
    sqrt: Math.sqrt,
    cbrt: Math.cbrt,
    nthroot: function (x, n) {
      if (!Number.isFinite(n) || n === 0) return NaN;
      if (x < 0 && Math.abs(n % 2) === 1) return -Math.pow(-x, 1 / n);
      return Math.pow(x, 1 / n);
    },
    root: function (n, x) {
      if (!Number.isFinite(n) || n === 0) return NaN;
      if (x < 0 && Math.abs(n % 2) === 1) return -Math.pow(-x, 1 / n);
      return Math.pow(x, 1 / n);
    },
    abs: Math.abs,
    sign: Math.sign,
    sgn: Math.sign,
    floor: Math.floor,
    ceil: Math.ceil,
    round: Math.round,
    mod: function (a, b) { return ((a % b) + b) % b; },
    min: Math.min,
    max: Math.max,
    clamp: function (x, lo, hi) { return Math.min(Math.max(x, lo), hi); },
    step: function (x) { return x >= 0 ? 1 : 0; },
    u: function (x) { return x >= 0 ? 1 : 0; },
    rect: function (x) { return Math.abs(x) <= 0.5 ? 1 : 0; },
    sinc: function (x) { return Math.abs(x) < 1e-8 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x); },
    sinc_rad: function (x) { return Math.abs(x) < 1e-8 ? 1 : Math.sin(x) / x; },
    square: function (x) { return Math.sin(x) >= 0 ? 1 : -1; },
    saw: function (x) {
      const p = x / (2 * Math.PI);
      return 2 * (p - Math.floor(p + 0.5));
    },
    tri: function (x) {
      return (2 / Math.PI) * Math.asin(Math.sin(x));
    },
    fact: factorial,
    gamma: gammaLanczos,
    nCr: function (n, r) {
      if (r < 0 || r > n) return 0;
      return factorial(n) / (factorial(r) * factorial(n - r));
    },
    nPr: function (n, r) {
      if (r < 0 || r > n) return 0;
      return factorial(n) / factorial(n - r);
    },
    ifelse: function (cond, a, b) {
      return cond ? a : b;
    }
  };

  // 括弧を省略して `sin x`, `cos 2x`, `sin ax`, `ln x` のように書ける1変数前置関数群
  const PREFIX_UNARY_FUNCS = new Set([
    "sin", "cos", "tan", "sec", "csc", "cot",
    "asin", "acos", "atan", "arcsin", "arccos", "arctan",
    "sinh", "cosh", "tanh",
    "exp", "ln", "log", "log10", "log2",
    "sqrt", "cbrt", "abs", "sign", "sgn",
    "sinc", "step", "rect", "square", "saw", "tri"
  ]);

  // sin^(-1) x -> arcsin(x) 変換マップ
  const INVERSE_TRIG_MAP = {
    sin: "arcsin",
    cos: "arccos",
    tan: "arctan",
    sinh: "asinh",
    cosh: "acosh",
    tanh: "atanh"
  };

  const BUILTIN_CONSTS = {
    pi: Math.PI,
    PI: Math.PI,
    e: Math.E,
    E: Math.E
  };

  const GREEK_WORDS = [
    "epsilon", "lambda", "theta", "omega", "alpha", "gamma", "delta", "sigma",
    "Omega", "Delta", "beta", "zeta", "tau", "phi", "psi", "eta", "pi", "PI", "mu"
  ];

  const GREEK_LATEX = {
    pi: "\\pi",
    PI: "\\pi",
    theta: "\\theta",
    omega: "\\omega",
    alpha: "\\alpha",
    beta: "\\beta",
    gamma: "\\gamma",
    delta: "\\delta",
    epsilon: "\\varepsilon",
    zeta: "\\zeta",
    eta: "\\eta",
    lambda: "\\lambda",
    mu: "\\mu",
    sigma: "\\sigma",
    tau: "\\tau",
    phi: "\\phi",
    psi: "\\psi",
    Omega: "\\Omega",
    Delta: "\\Delta"
  };

  const RESERVED_COORDS = new Set(["x", "y", "t", "theta", "r"]);

  // 複数文字キーワード一覧（長い順ソート：トークナイザで最長一致させるため）
  const MULTI_CHAR_KEYWORDS = Array.from(
    new Set(
      Object.keys(BUILTIN_FUNCS)
        .concat(["diff", "deriv", "int", "integral"])
        .concat(GREEK_WORDS)
    )
  )
    .filter(function (w) { return w.length >= 2; })
    .sort(function (a, b) { return b.length - a.length; });

  const GREEK_SET = new Set(GREEK_WORDS);

  // =========================================================================
  // 1. 全角・日本語記号・Unicode数学記号の自動正規化
  // =========================================================================
  function normalizeInput(raw) {
    if (!raw) return "";
    let s = String(raw);

    s = s.replace(/[！-～]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xfee0);
    });
    s = s.replace(/　/g, " ");

    s = s
      .replace(/×|⋅|・/g, "*")
      .replace(/÷/g, "/")
      .replace(/−|ー|–|—/g, "-")
      .replace(/≦|≤/g, "<=")
      .replace(/≧|≥/g, ">=")
      .replace(/≠/g, "!=")
      .replace(/π/g, " pi ")
      .replace(/θ/g, " theta ")
      .replace(/ω/g, " omega ")
      .replace(/α/g, " alpha ")
      .replace(/β/g, " beta ")
      .replace(/γ/g, " gamma ")
      .replace(/ζ/g, " zeta ")
      .replace(/τ/g, " tau ")
      .replace(/φ/g, " phi ")
      .replace(/μ/g, " mu ")
      .replace(/⁰/g, "^(0)")
      .replace(/¹/g, "^(1)")
      .replace(/²/g, "^(2)")
      .replace(/³/g, "^(3)")
      .replace(/⁴/g, "^(4)")
      .replace(/⁵/g, "^(5)")
      .replace(/⁶/g, "^(6)")
      .replace(/⁷/g, "^(7)")
      .replace(/⁸/g, "^(8)")
      .replace(/⁹/g, "^(9)");

    // √(x) -> sqrt(x), √2x -> sqrt(2) etc.
    s = s.replace(/√\s*\(/g, "sqrt(");
    s = s.replace(/√\s*([0-9]+\.?[0-9]*|[a-zA-Z_])/g, "sqrt($1)");

    return s.trim();
  }

  // =========================================================================
  // 2. スマート・トークナイザ
  //    `sin(ax)` -> `sin`, `(`, `a`, `x`, `)`
  //    `ax^2 + bx + c` -> `a`, `x`, `^`, `2`, `+`, `b`, `x`, `+`, `c`
  //    `2pix` -> `2`, `pi`, `x`
  //    `xsinx` -> `x`, `sin`, `x`
  //    `w1 x + tau_2` -> `w1`, `x`, `+`, `tau_2`
  // =========================================================================
  function tokenize(expr, lexOptions) {
    const opts = lexOptions || {};
    const knownUserSymbols = opts.knownUserSymbols || new Set();
    const definedParams = opts.definedParams || new Set();

    // ユーザー定義の複数文字シンボルも含めたキーワードリスト（長い順）
    const userMulti = Array.from(knownUserSymbols).filter(function (w) { return w.length >= 2; });
    const allKeywords = userMulti.length > 0
      ? userMulti.concat(MULTI_CHAR_KEYWORDS).sort(function (a, b) { return b.length - a.length; })
      : MULTI_CHAR_KEYWORDS;

    const tokens = [];
    let i = 0;
    const n = expr.length;

    while (i < n) {
      const ch = expr[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      // 数値リテラル（例: 3.14, .5, 1e-3 — ただし 2e^x の e はネイピア数なので指数表記と誤認しないよう保護！）
      if (/[0-9]/.test(ch) || (ch === "." && i + 1 < n && /[0-9]/.test(expr[i + 1]))) {
        const start = i;
        while (i < n && /[0-9]/.test(expr[i])) i++;
        if (i < n && expr[i] === ".") {
          i++;
          while (i < n && /[0-9]/.test(expr[i])) i++;
        }
        // 科学記法 1e-3, 2.5e4: 直後が e^... の場合はネイピア数 e なので除外
        if (i < n && (expr[i] === "e" || expr[i] === "E") && expr[i + 1] !== "^") {
          const nextCh = expr[i + 1];
          const nextNext = expr[i + 2];
          if (/[0-9]/.test(nextCh) || ((nextCh === "+" || nextCh === "-") && /[0-9]/.test(nextNext))) {
            i++;
            if (expr[i] === "+" || expr[i] === "-") i++;
            while (i < n && /[0-9]/.test(expr[i])) i++;
          }
        }
        tokens.push({ type: "NUM", value: parseFloat(expr.slice(start, i)), raw: expr.slice(start, i) });
        continue;
      }

      // 英字・アンダースコア列のスマート分割
      if (/[a-zA-Z_]/.test(ch)) {
        // 1) まず現在位置から複数文字キーワード（関数名・ギリシャ文字・ユーザー定義名）に一致するか調べる
        let matchedKw = null;
        for (let k = 0; k < allKeywords.length; k++) {
          const kw = allKeywords[k];
          if (expr.startsWith(kw, i)) {
            // もし `a` が既に定数スライダーとして定義されている場合、`acos` / `asin` / `atan` は `a * cos` として分割する！
            // （逆三角関数は arccos / arcsin / arctan または cos^(-1) が常に使える）
            if ((kw === "acos" || kw === "asin" || kw === "atan") && definedParams.has("a")) {
              continue;
            }
            // 例: `sin_1` のように直後にアンダースコアや数字が続く場合、ギリシャ文字/ユーザー変数なら添字として結合
            matchedKw = kw;
            break;
          }
        }

        if (matchedKw) {
          i += matchedKw.length;
          // ギリシャ文字（tau, omega 等）やユーザー変数の直後に `1` や `_0` が付いていれば添字付き変数にする
          const isFuncKw =
            Object.prototype.hasOwnProperty.call(BUILTIN_FUNCS, matchedKw) ||
            matchedKw === "diff" ||
            matchedKw === "deriv";
          if (!isFuncKw && i < n) {
            const subMatch = /^(?:_[a-zA-Z0-9]+|[0-9]+)/.exec(expr.slice(i));
            if (subMatch) {
              matchedKw += subMatch[0];
              i += subMatch[0].length;
            }
          }
          tokens.push({ type: "ID", value: matchedKw });
          continue;
        }

        // 2) キーワードに一致しない場合は「1文字変数（＋任意の添字 `_0` や `1`）」として切り出す
        //    これにより `ax` -> `a`, `x` ／ `xy` -> `x`, `y` ／ `xsinx` -> `x`, `sin`, `x` に自動分解される！
        let singleVar = expr[i];
        i++;
        if (i < n) {
          const subMatch = /^(?:_[a-zA-Z0-9]+|[0-9]+)/.exec(expr.slice(i));
          if (subMatch) {
            singleVar += subMatch[0];
            i += subMatch[0].length;
          }
        }
        tokens.push({ type: "ID", value: singleVar });
        continue;
      }

      // 2文字演算子
      const two = expr.slice(i, i + 2);
      if (two === "**") {
        tokens.push({ type: "OP", value: "^" });
        i += 2;
        continue;
      }
      if (two === "<=" || two === ">=" || two === "==" || two === "!=") {
        tokens.push({ type: "CMP", value: two });
        i += 2;
        continue;
      }

      // 単文字演算子・括弧
      if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "^") {
        tokens.push({ type: "OP", value: ch });
        i++;
        continue;
      }
      if (ch === "<" || ch === ">" || ch === "=") {
        tokens.push({ type: "CMP", value: ch });
        i++;
        continue;
      }
      if (ch === "(" || ch === ")" || ch === "{" || ch === "}" || ch === "," || ch === ":" || ch === "|" || ch === "!") {
        tokens.push({ type: ch, value: ch });
        i++;
        continue;
      }

      throw new Error("解釈できない記号があります: '" + ch + "'");
    }

    return tokens;
  }

  // =========================================================================
  // 3. 再帰下降ASTパーサ（括弧省略関数 `sin x`, `sin ax`, `sin^2 x`, `sin^-1 x` 対応）
  // =========================================================================
  function parseExpressionTokens(tokens, knownFuncsSet) {
    let pos = 0;
    let absDepth = 0;

    function peek(offset) {
      return tokens[pos + (offset || 0)] || null;
    }

    function consume(expectedType) {
      const t = tokens[pos];
      if (!t) throw new Error("式の途中で終了しています。");
      if (expectedType && t.type !== expectedType) {
        throw new Error("'" + expectedType + "' が必要ですが '" + t.value + "' が見つかりました。");
      }
      pos++;
      return t;
    }

    function isKnownCallable(name) {
      return (
        Object.prototype.hasOwnProperty.call(BUILTIN_FUNCS, name) ||
        name === "diff" ||
        name === "deriv" ||
        name === "int" ||
        name === "integral" ||
        (knownFuncsSet && knownFuncsSet.has(name))
      );
    }

    function isPrefixUnaryFunc(name) {
      return PREFIX_UNARY_FUNCS.has(name);
    }

    function isClosingBar() {
      if (absDepth <= 0) return false;
      const prev = tokens[pos - 1];
      if (!prev) return false;
      if (
        prev.type === "OP" ||
        prev.type === "CMP" ||
        prev.type === "(" ||
        prev.type === "{" ||
        prev.type === "," ||
        prev.type === ":" ||
        (prev.type === "ID" && isPrefixUnaryFunc(prev.value))
      ) {
        return false;
      }
      return true;
    }

    // 一般の暗黙の乗算が開始できるか（例: 2x, 2 sin x, (x+1)(x-1), sin x cos x）
    function canStartImplicitFactor() {
      const t = peek();
      if (!t) return false;
      if (t.type === "NUM" || t.type === "ID" || t.type === "(") return true;
      if (t.type === "|" && !isClosingBar()) return true;
      return false;
    }

    // 括弧省略関数の引数単項式の中で暗黙乗算を続けてよいか
    // 例: `sin 2x` -> `2*x` まで引数に含めるが、`sin x cos x` では `cos` の手前で止める！
    function canContinuePrefixFuncArgFactor() {
      const t = peek();
      if (!t) return false;
      if (t.type === "NUM") return true;
      if (t.type === "ID") {
        // 次のトークンが別の関数（cos, sin, ln 等）ならそこで引数を終了する
        if (isKnownCallable(t.value)) return false;
        return true;
      }
      if (t.type === "|" && !isClosingBar()) return true;
      // 注意: `sin x (x + 1)` の `(` は `(sin x) * (x + 1)` と解釈するのが自然なため含めない
      return false;
    }

    function parseConditionOrExpr() {
      const first = parseAddSub();
      const t = peek();
      if (t && t.type === "CMP") {
        const ops = [];
        const operands = [first];
        while (peek() && peek().type === "CMP") {
          ops.push(consume().value);
          operands.push(parseAddSub());
        }
        return { kind: "cmp_chain", ops: ops, operands: operands };
      }
      return first;
    }

    function parseAddSub() {
      let node = parseMulDiv();
      while (peek() && peek().type === "OP" && (peek().value === "+" || peek().value === "-")) {
        const op = consume().value;
        const right = parseMulDiv();
        node = { kind: "bin", op: op, left: node, right: right };
      }
      return node;
    }

    function parseMulDiv() {
      let node = parseUnary();
      while (true) {
        const t = peek();
        if (t && t.type === "OP" && (t.value === "*" || t.value === "/")) {
          const op = consume().value;
          const right = parseUnary();
          node = { kind: "bin", op: op, left: node, right: right };
        } else if (canStartImplicitFactor()) {
          const right = parsePower();
          node = { kind: "bin", op: "*", implicit: true, left: node, right: right };
        } else {
          break;
        }
      }
      return node;
    }

    function parseUnary() {
      const t = peek();
      if (t && t.type === "OP" && (t.value === "+" || t.value === "-")) {
        const op = consume().value;
        const arg = parseUnary();
        if (op === "+") return arg;
        return { kind: "unary", op: "-", arg: arg };
      }
      return parsePower();
    }

    function parsePower() {
      const base = parsePostfix();
      const t = peek();
      if (t && t.type === "OP" && t.value === "^") {
        consume();
        if (!peek()) {
          throw new Error("指数を入力してください。");
        }
        const exp = parseUnary();
        return { kind: "bin", op: "^", left: base, right: exp };
      }
      return base;
    }

    function parsePostfix() {
      let node = parsePrimary();
      while (peek() && peek().type === "!") {
        consume("!");
        node = { kind: "call", name: "fact", args: [node], isFactorial: true };
      }
      return node;
    }

    /**
     * 括弧を省略した関数呼び出しの引数（例: `sin x`, `sin 2ax`, `sin -x`, `sin x^2`, `sin sin x`）をパース
     */
    function parseUnparenthesizedFuncArg(fnName) {
      const t = peek();
      if (!t) {
        throw new Error("関数 '" + fnName + "' の引数（例: " + fnName + " x）を入力してください。");
      }
      // 先頭の単項マイナス `sin -x` / `exp -ax`
      if (t.type === "OP" && (t.value === "+" || t.value === "-")) {
        const op = consume().value;
        const inner = parseUnparenthesizedFuncArg(fnName);
        return op === "-" ? { kind: "unary", op: "-", arg: inner } : inner;
      }
      // `sin cos x` のように直後がまた前置関数の場合: sin(cos(x))
      if (t.type === "ID" && isPrefixUnaryFunc(t.value)) {
        return parsePrimary();
      }
      // 単項積（例: `2x`, `ax`, `2pi x`, `x^2`）を貪欲に束ねる
      let node = parsePower();
      while (canContinuePrefixFuncArgFactor()) {
        const nextFactor = parsePower();
        node = { kind: "bin", op: "*", implicit: true, left: node, right: nextFactor };
      }
      return node;
    }

    /** ASTノードが数値リテラル -1 か判定（sin^-1 x -> arcsin(x) 用） */
    function isMinusOneNode(node) {
      const n = node && node.kind === "paren" ? node.expr : node;
      return (
        n &&
        ((n.kind === "unary" && n.op === "-" && n.arg.kind === "num" && n.arg.value === 1) ||
          (n.kind === "num" && n.value === -1))
      );
    }

    // 括弧を省略して `sin x`, `cos 2x` のように書ける1変数前置関数群
    // （parseUnparenthesizedFuncArg で `d/dx sin x` の引数解析にも利用）
    function parseDifferentialIfPresent() {
      // `d/dx`, `(d)/(dx)`, `(d/dx)`, `df/dx`, `(df)/(dx)` すべてを統一して認識
      const save = pos;

      function tryConsumeDiffWord(expectedChar) {
        const hadP = peek() && peek().type === "(";
        if (hadP) consume("(");
        if (peek() && peek().type === "ID" && peek().value === expectedChar) {
          consume();
          if (hadP) {
            if (peek() && peek().type === ")") consume(")");
            else return false;
          }
          return true;
        }
        return false;
      }

      // 1) 外側が `( d/dx )` の形かチェック
      let hasOuterParen = false;
      if (peek() && peek().type === "(" && peek(1) && peek(1).type === "ID" && peek(1).value === "d" && peek(2) && peek(2).type === "OP" && peek(2).value === "/") {
        hasOuterParen = true;
        consume("(");
      }

      // 2) `d/dx` または `(d)/(dx)` または `(d/dx)`
      const markA = pos;
      if (tryConsumeDiffWord("d") && peek() && peek().type === "OP" && peek().value === "/") {
        consume(); // /
        const hadDenP = peek() && peek().type === "(";
        if (hadDenP) consume("(");
        if (
          peek(0) && peek(0).type === "ID" && peek(0).value === "d" &&
          peek(1) && peek(1).type === "ID"
        ) {
          consume(); // d
          const diffVar = consume().value;
          if (!hadDenP || (peek() && peek().type === ")")) {
            if (hadDenP) consume(")");
            if (hasOuterParen) {
              if (peek() && peek().type === ")") consume(")");
              else { pos = save; return null; }
            }
            let targetAst;
            if (peek() && peek().type === "(") {
              consume("(");
              targetAst = parseConditionOrExpr();
              consume(")");
            } else if (peek() && peek().type !== ")" && peek().type !== "," && peek().type !== "}") {
              targetAst = parseUnparenthesizedFuncArg("d/d" + diffVar);
            } else {
              throw new Error("d/d" + diffVar + " の後ろに微分する式を入力してください（例: d/dx sin x）");
            }
            return { kind: "diff", expr: targetAst, diffVar: diffVar };
          }
        }
      }

      // 3) `df/dx` または `(df)/(dx)`
      pos = markA;
      hasOuterParen = false;
      const hadNumP = peek() && peek().type === "(";
      if (hadNumP) consume("(");
      if (
        peek(0) && peek(0).type === "ID" && peek(0).value === "d" &&
        peek(1) && peek(1).type === "ID" && isKnownCallable(peek(1).value)
      ) {
        consume(); // d
        const fnName = consume().value;
        if (!hadNumP || (peek() && peek().type === ")")) {
          if (hadNumP) consume(")");
          if (peek() && peek().type === "OP" && peek().value === "/") {
            consume(); // /
            const hadDenP = peek() && peek().type === "(";
            if (hadDenP) consume("(");
            if (
              peek(0) && peek(0).type === "ID" && peek(0).value === "d" &&
              peek(1) && peek(1).type === "ID"
            ) {
              consume(); // d
              const diffVar = consume().value;
              if (!hadDenP || (peek() && peek().type === ")")) {
                if (hadDenP) consume(")");
                return {
                  kind: "diff",
                  expr: { kind: "call", name: fnName, args: [{ kind: "var", name: diffVar }] },
                  diffVar: diffVar,
                  fnDisplayName: fnName
                };
              }
            }
          }
        }
      }

      pos = save;
      return null;
    }

    function parsePrimary() {
      // `d/dx ...`, `(d/dx)(...)`, `df/dx` を最優先で微分演算子として解釈
      const diffNode = parseDifferentialIfPresent();
      if (diffNode) return diffNode;

      const t = peek();
      if (!t) {
        throw new Error("式が不完全です。");
      }

      if (t.type === "NUM") {
        consume();
        return { kind: "num", value: t.value, raw: t.raw };
      }

      if (t.type === "(") {
        consume("(");
        if (peek() && peek().type === ")") {
          throw new Error("空の括弧 '()' があります。中身を入力してください。");
        }
        const inner = parseConditionOrExpr();
        consume(")");
        return { kind: "paren", expr: inner };
      }

      if (t.type === "|") {
        consume("|");
        absDepth++;
        const inner = parseConditionOrExpr();
        if (!peek() || peek().type !== "|") {
          throw new Error("絶対値 '|' が閉じられていません。");
        }
        consume("|");
        absDepth--;
        return { kind: "abs", expr: inner };
      }

      if (t.type === "{") {
        consume("{");
        const branches = [];
        let defaultExpr = null;

        while (peek() && peek().type !== "}") {
          const firstPart = parseConditionOrExpr();
          if (peek() && peek().type === ":") {
            consume(":");
            const valPart = parseConditionOrExpr();
            branches.push({ cond: firstPart, val: valPart });
          } else {
            if (branches.length === 0 && (!peek() || peek().type === "}")) {
              branches.push({ cond: firstPart, val: { kind: "num", value: 1, raw: "1" } });
            } else {
              defaultExpr = firstPart;
            }
          }
          if (peek() && peek().type === ",") {
            consume(",");
          } else {
            break;
          }
        }
        consume("}");
        return { kind: "piecewise", branches: branches, defaultExpr: defaultExpr };
      }

      if (t.type === "ID") {
        const name = consume().value;

        // 1) 標準の括弧付き関数呼び出し: f(x), sin(ax), diff(f(x), x)
        if (peek() && peek().type === "(" && isKnownCallable(name)) {
          consume("(");
          const args = [];
          if (peek() && peek().type !== ")") {
            args.push(parseConditionOrExpr());
            while (peek() && peek().type === ",") {
              consume(",");
              args.push(parseConditionOrExpr());
            }
          }
          consume(")");
          if (name === "diff" || name === "deriv") {
            if (args.length < 1 || args.length > 2) {
              throw new Error("diff(式) または diff(式, x) の形式で入力してください。");
            }
            const varNode = args[1];
            const diffVar = varNode && varNode.kind === "var" ? varNode.name : "x";
            return { kind: "diff", expr: args[0], diffVar: diffVar };
          }
          if (name === "int" || name === "integral") {
            if (args.length !== 3) {
              throw new Error("int(式, 下端a, 上端b) の形式で入力してください（例: int(sin x, 0, pi)）。");
            }
            return { kind: "integral", expr: args[0], aAst: args[1], bAst: args[2], intVar: "x" };
          }
          return { kind: "call", name: name, args: args, omittedParens: false };
        }

        // 2) 関数名に指数が付く記法: sin^2 x, sin^2(x), sin^(2) x, sin^(-1) x
        if (isPrefixUnaryFunc(name) && peek() && peek().type === "OP" && peek().value === "^") {
          consume(); // ^
          if (!peek()) throw new Error("指数を入力してください。");
          // 指数部分は `(2)` や `(-1)` や `2`
          const powNode = peek().type === "(" ? parsePrimary() : parseUnary();
          let argNode;
          let omitted = false;
          if (peek() && peek().type === "(") {
            consume("(");
            argNode = parseConditionOrExpr();
            consume(")");
          } else {
            omitted = true;
            argNode = parseUnparenthesizedFuncArg(name);
          }

          if (isMinusOneNode(powNode) && Object.prototype.hasOwnProperty.call(INVERSE_TRIG_MAP, name)) {
            return { kind: "call", name: INVERSE_TRIG_MAP[name], args: [argNode], omittedParens: omitted };
          }
          return {
            kind: "bin",
            op: "^",
            trigPower: true,
            left: { kind: "call", name: name, args: [argNode], omittedParens: omitted },
            right: powNode
          };
        }

        // 3) 括弧を省略した前置関数呼び出し: sin x, cos 2x, sin ax, ln x, sqrt x
        if (isPrefixUnaryFunc(name)) {
          const argNode = parseUnparenthesizedFuncArg(name);
          return { kind: "call", name: name, args: [argNode], omittedParens: true };
        }

        // 4) 組み込み定数 (pi, e)
        if (Object.prototype.hasOwnProperty.call(BUILTIN_CONSTS, name)) {
          return { kind: "const", name: name, value: BUILTIN_CONSTS[name] };
        }

        // 5) 変数・パラメータ
        return { kind: "var", name: name };
      }

      throw new Error("予期しない記号です: '" + t.value + "'");
    }

    const root = parseConditionOrExpr();

    let domainAst = null;
    if (pos < tokens.length && peek().type === "{") {
      domainAst = parsePrimary();
    }

    if (pos < tokens.length) {
      throw new Error("式の後ろに余分な記号があります: '" + tokens[pos].value + "'");
    }

    if (domainAst) {
      return { kind: "restricted", expr: root, domain: domainAst };
    }
    return root;
  }

  // =========================================================================
  // 4. AST評価器 ＆ 自由変数抽出
  // =========================================================================
  function collectFreeVars(node, boundSet, outSet) {
    if (!node) return;
    switch (node.kind) {
      case "num":
      case "const":
        return;
      case "var":
        if (!boundSet.has(node.name)) outSet.add(node.name);
        return;
      case "paren":
      case "abs":
        collectFreeVars(node.expr, boundSet, outSet);
        return;
      case "unary":
        collectFreeVars(node.arg, boundSet, outSet);
        return;
      case "bin":
        collectFreeVars(node.left, boundSet, outSet);
        collectFreeVars(node.right, boundSet, outSet);
        return;
      case "cmp_chain":
        for (let i = 0; i < node.operands.length; i++) {
          collectFreeVars(node.operands[i], boundSet, outSet);
        }
        return;
      case "call":
        for (let i = 0; i < node.args.length; i++) {
          collectFreeVars(node.args[i], boundSet, outSet);
        }
        return;
      case "diff":
        collectFreeVars(node.expr, boundSet, outSet);
        return;
      case "integral":
        collectFreeVars(node.expr, new Set([node.intVar || "x"]), outSet);
        collectFreeVars(node.aAst, boundSet, outSet);
        collectFreeVars(node.bAst, boundSet, outSet);
        return;
      case "piecewise":
        for (let i = 0; i < node.branches.length; i++) {
          collectFreeVars(node.branches[i].cond, boundSet, outSet);
          collectFreeVars(node.branches[i].val, boundSet, outSet);
        }
        if (node.defaultExpr) collectFreeVars(node.defaultExpr, boundSet, outSet);
        return;
      case "restricted":
        collectFreeVars(node.expr, boundSet, outSet);
        collectFreeVars(node.domain, boundSet, outSet);
        return;
    }
  }

  function evalAst(node, vars, userFuncs, depth) {
    if ((depth || 0) > 16) return NaN;
    switch (node.kind) {
      case "num":
        return node.value;
      case "const":
        return node.value;
      case "var":
        return Object.prototype.hasOwnProperty.call(vars, node.name) ? vars[node.name] : NaN;
      case "paren":
        return evalAst(node.expr, vars, userFuncs, depth);
      case "abs":
        return Math.abs(evalAst(node.expr, vars, userFuncs, depth));
      case "unary":
        return -evalAst(node.arg, vars, userFuncs, depth);
      case "bin": {
        const l = evalAst(node.left, vars, userFuncs, depth);
        const r = evalAst(node.right, vars, userFuncs, depth);
        if (node.op === "+") return l + r;
        if (node.op === "-") return l - r;
        if (node.op === "*") return l * r;
        if (node.op === "/") return r === 0 ? NaN : l / r;
        if (node.op === "^") return Math.pow(l, r);
        return NaN;
      }
      case "cmp_chain": {
        for (let i = 0; i < node.ops.length; i++) {
          const a = evalAst(node.operands[i], vars, userFuncs, depth);
          const b = evalAst(node.operands[i + 1], vars, userFuncs, depth);
          if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
          const op = node.ops[i];
          let ok = false;
          if (op === "<") ok = a < b;
          else if (op === "<=") ok = a <= b;
          else if (op === ">") ok = a > b;
          else if (op === ">=") ok = a >= b;
          else if (op === "=" || op === "==") ok = Math.abs(a - b) < 1e-9;
          else if (op === "!=") ok = Math.abs(a - b) >= 1e-9;
          if (!ok) return 0;
        }
        return 1;
      }
      case "call": {
        const argVals = new Array(node.args.length);
        for (let i = 0; i < node.args.length; i++) {
          argVals[i] = evalAst(node.args[i], vars, userFuncs, depth);
        }
        if (Object.prototype.hasOwnProperty.call(BUILTIN_FUNCS, node.name)) {
          return BUILTIN_FUNCS[node.name].apply(null, argVals);
        }
        if (userFuncs && Object.prototype.hasOwnProperty.call(userFuncs, node.name)) {
          return userFuncs[node.name](argVals[0], (depth || 0) + 1);
        }
        return NaN;
      }
      case "diff": {
        const h = 1e-5;
        const vName = node.diffVar || "x";
        const orig = vars[vName];
        const vPlus = Object.assign({}, vars);
        const vMinus = Object.assign({}, vars);
        vPlus[vName] = orig + h;
        vMinus[vName] = orig - h;
        const fp = evalAst(node.expr, vPlus, userFuncs, (depth || 0) + 1);
        const fm = evalAst(node.expr, vMinus, userFuncs, (depth || 0) + 1);
        return (fp - fm) / (2 * h);
      }
      case "integral": {
        const a = evalAst(node.aAst, vars, userFuncs, depth);
        const b = evalAst(node.bAst, vars, userFuncs, depth);
        if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
        if (Math.abs(b - a) < 1e-12) return 0;
        const N = 120; // 合成シンプソン則 (偶数分割)
        const h = (b - a) / N;
        const vName = node.intVar || "x";
        const env = Object.assign({}, vars);
        let sum = 0;
        for (let i = 0; i <= N; i++) {
          env[vName] = a + i * h;
          const fx = evalAst(node.expr, env, userFuncs, (depth || 0) + 1);
          if (!Number.isFinite(fx)) return NaN;
          const w = i === 0 || i === N ? 1 : i % 2 === 1 ? 4 : 2;
          sum += w * fx;
        }
        return (h / 3) * sum;
      }
      case "piecewise": {
        for (let i = 0; i < node.branches.length; i++) {
          const c = evalAst(node.branches[i].cond, vars, userFuncs, depth);
          if (c) return evalAst(node.branches[i].val, vars, userFuncs, depth);
        }
        if (node.defaultExpr) {
          return evalAst(node.defaultExpr, vars, userFuncs, depth);
        }
        return NaN;
      }
      case "restricted": {
        const dVal = evalAst(node.domain, vars, userFuncs, depth);
        if (!Number.isFinite(dVal) || dVal === 0) return NaN;
        return evalAst(node.expr, vars, userFuncs, depth);
      }
    }
    return NaN;
  }

  // =========================================================================
  // 5. AST → LaTeX 自動変換
  // =========================================================================
  function formatVarLatex(name) {
    if (Object.prototype.hasOwnProperty.call(GREEK_LATEX, name)) {
      return GREEK_LATEX[name];
    }
    const subMatch = /^([a-zA-Z]+)_?([0-9]+|[a-zA-Z0-9]+)$/.exec(name);
    if (subMatch && (name.indexOf("_") !== -1 || /[0-9]/.test(subMatch[2]))) {
      const base = Object.prototype.hasOwnProperty.call(GREEK_LATEX, subMatch[1])
        ? GREEK_LATEX[subMatch[1]]
        : subMatch[1];
      return base + "_{" + subMatch[2].replace(/^_/, "") + "}";
    }
    return name;
  }

  function unwrapParen(node) {
    return node && node.kind === "paren" ? node.expr : node;
  }

  function astToLatex(node) {
    if (!node) return "";
    switch (node.kind) {
      case "num":
        return node.raw || String(node.value);
      case "const":
        return formatVarLatex(node.name);
      case "var":
        return formatVarLatex(node.name);
      case "paren":
        return "\\left(" + astToLatex(node.expr) + "\\right)";
      case "abs":
        return "\\left|" + astToLatex(node.expr) + "\\right|";
      case "unary": {
        const inner = unwrapParen(node.arg);
        const needP = inner.kind === "bin" && (inner.op === "+" || inner.op === "-");
        return "-" + (needP ? "\\left(" + astToLatex(inner) + "\\right)" : astToLatex(node.arg));
      }
      case "bin": {
        if (node.op === "/") {
          return "\\frac{" + astToLatex(unwrapParen(node.left)) + "}{" + astToLatex(unwrapParen(node.right)) + "}";
        }
        if (node.op === "^") {
          // sin^2 x のような三角関数べき乗は \sin^{2} x と美しく表記
          if (node.trigPower && node.left.kind === "call") {
            const fnName = node.left.name;
            const stdTrig = ["sin", "cos", "tan", "sec", "csc", "cot", "sinh", "cosh", "tanh"];
            const fnTex = stdTrig.indexOf(fnName) !== -1 ? "\\" + fnName : "\\mathrm{" + fnName + "}";
            const argTex = node.left.omittedParens
              ? " " + astToLatex(node.left.args[0])
              : "\\left(" + astToLatex(node.left.args[0]) + "\\right)";
            return fnTex + "^{" + astToLatex(unwrapParen(node.right)) + "}" + argTex;
          }
          const leftUnwrapped = node.left;
          const needBaseParen =
            leftUnwrapped.kind === "bin" ||
            leftUnwrapped.kind === "unary" ||
            (leftUnwrapped.kind === "call" && !leftUnwrapped.isFactorial);
          const baseTex = needBaseParen
            ? "\\left(" + astToLatex(unwrapParen(leftUnwrapped)) + "\\right)"
            : astToLatex(leftUnwrapped);
          return baseTex + "^{" + astToLatex(unwrapParen(node.right)) + "}";
        }
        if (node.op === "*") {
          const lTex = astToLatex(node.left);
          const rTex = astToLatex(node.right);
          if (node.implicit) {
            // 2 * 3 のように両方数値のときだけドットを入れる
            if (node.left.kind === "num" && node.right.kind === "num") {
              return lTex + " \\cdot " + rTex;
            }
            return lTex + "\\," + rTex;
          }
          return lTex + " \\cdot " + rTex;
        }
        return astToLatex(node.left) + " " + node.op + " " + astToLatex(node.right);
      }
      case "cmp_chain": {
        const parts = [astToLatex(node.operands[0])];
        for (let i = 0; i < node.ops.length; i++) {
          const opMap = { "<=": "\\le", ">=": "\\ge", "!=": "\\ne", "==": "=", "=": "=", "<": "<", ">": ">" };
          parts.push(opMap[node.ops[i]] || node.ops[i]);
          parts.push(astToLatex(node.operands[i + 1]));
        }
        return parts.join(" ");
      }
      case "call": {
        if (node.isFactorial) {
          return astToLatex(node.args[0]) + "!";
        }
        if (node.name === "sqrt" && node.args.length === 1) {
          return "\\sqrt{" + astToLatex(unwrapParen(node.args[0])) + "}";
        }
        if (node.name === "cbrt" && node.args.length === 1) {
          return "\\sqrt[3]{" + astToLatex(unwrapParen(node.args[0])) + "}";
        }
        if (node.name === "nthroot" && node.args.length === 2) {
          return "\\sqrt[" + astToLatex(unwrapParen(node.args[1])) + "]{" + astToLatex(unwrapParen(node.args[0])) + "}";
        }
        if (node.name === "abs" && node.args.length === 1) {
          return "\\left|" + astToLatex(unwrapParen(node.args[0])) + "\\right|";
        }
        if (node.name === "exp" && node.args.length === 1) {
          return "e^{" + astToLatex(unwrapParen(node.args[0])) + "}";
        }
        if (node.name === "log10") {
          return "\\log_{10}\\left(" + node.args.map(astToLatex).join(", ") + "\\right)";
        }
        if (node.name === "log2") {
          return "\\log_{2}\\left(" + node.args.map(astToLatex).join(", ") + "\\right)";
        }
        const stdLatexFuncs = [
          "sin", "cos", "tan", "sec", "csc", "cot",
          "arcsin", "arccos", "arctan",
          "sinh", "cosh", "tanh", "ln", "log", "min", "max"
        ];
        const invAlias = { asin: "\\arcsin", acos: "\\arccos", atan: "\\arctan" };
        const fnTex = invAlias[node.name]
          ? invAlias[node.name]
          : stdLatexFuncs.indexOf(node.name) !== -1
          ? "\\" + node.name
          : "\\mathrm{" + node.name + "}";

        if (node.omittedParens && node.args.length === 1) {
          return fnTex + " " + astToLatex(node.args[0]);
        }
        return fnTex + "\\left(" + node.args.map(astToLatex).join(", ") + "\\right)";
      }
      case "diff":
        if (node.fnDisplayName) {
          return "\\frac{d" + formatVarLatex(node.fnDisplayName) + "}{d" + formatVarLatex(node.diffVar) + "}";
        }
        return "\\frac{d}{d" + formatVarLatex(node.diffVar) + "}\\left(" + astToLatex(unwrapParen(node.expr)) + "\\right)";
      case "integral":
        return "\\int_{" + astToLatex(node.aAst) + "}^{" + astToLatex(node.bAst) + "} " + astToLatex(node.expr) + "\\,dx";
      case "piecewise": {
        const items = node.branches.map(function (b) {
          if (b.val.kind === "num" && b.val.value === 1 && node.branches.length === 1 && !node.defaultExpr) {
            return astToLatex(b.cond);
          }
          return astToLatex(b.val) + " & (" + astToLatex(b.cond) + ")";
        });
        if (items.length === 1 && node.branches[0].val.kind === "num" && node.branches[0].val.value === 1 && !node.defaultExpr) {
          return "\\left\\{" + items[0] + "\\right\\}";
        }
        if (node.defaultExpr) {
          items.push(astToLatex(node.defaultExpr) + " & (\\text{他})");
        }
        return "\\begin{cases}" + items.join(" \\\\ ") + "\\end{cases}";
      }
      case "restricted":
        return astToLatex(node.expr) + " \\quad " + astToLatex(node.domain);
    }
    return "";
  }

  // =========================================================================
  // 6. トップレベル数式行の自動分類＆コンパイル
  // =========================================================================
  function splitTopLevelCommas(str) {
    const parts = [];
    let depthP = 0;
    let depthB = 0;
    let last = 0;
    for (let i = 0; i < str.length; i++) {
      const c = str[i];
      if (c === "(") depthP++;
      else if (c === ")") depthP--;
      else if (c === "{") depthB++;
      else if (c === "}") depthB--;
      else if (c === "," && depthP === 0 && depthB === 0) {
        parts.push(str.slice(last, i).trim());
        last = i + 1;
      }
    }
    parts.push(str.slice(last).trim());
    return parts;
  }

  function findTopLevelRelation(str) {
    let depthP = 0;
    let depthB = 0;
    for (let i = 0; i < str.length; i++) {
      const c = str[i];
      if (c === "(") depthP++;
      else if (c === ")") depthP--;
      else if (c === "{") depthB++;
      else if (c === "}") depthB--;
      else if (depthP === 0 && depthB === 0) {
        const two = str.slice(i, i + 2);
        if (two === "<=" || two === ">=") {
          return { op: two, index: i, length: 2 };
        }
        if (c === "=" || c === "<" || c === ">") {
          return { op: c, index: i, length: 1 };
        }
      }
    }
    return null;
  }

  function parseStatement(rawInput, parseContext) {
    const ctx = parseContext instanceof Set
      ? { knownFuncs: parseContext, knownUserSymbols: parseContext, definedParams: new Set() }
      : (parseContext || {});
    const knownFuncsSet = ctx.knownFuncs || new Set();
    const lexOpts = {
      knownUserSymbols: ctx.knownUserSymbols || knownFuncsSet,
      definedParams: ctx.definedParams || new Set()
    };

    const norm = normalizeInput(rawInput);
    if (!norm) {
      return { kind: "empty", latex: "", freeParams: [] };
    }

    // 1) タプル: 座標点 または 媒介変数曲線 "(exprX, exprY)"
    if (norm.startsWith("(")) {
      const topParts = splitTopLevelCommas(norm);
      const tupleMatch = /^\(\s*(.+)\s*\)\s*(\{.*\})?$/.exec(norm);
      if (tupleMatch && topParts.length === 1) {
        const innerParts = splitTopLevelCommas(tupleMatch[1]);
        if (innerParts.length === 2) {
          const domSuffix = tupleMatch[2] ? " " + tupleMatch[2] : "";
          const astX = parseExpressionTokens(tokenize(innerParts[0] + domSuffix, lexOpts), knownFuncsSet);
          const astY = parseExpressionTokens(tokenize(innerParts[1] + domSuffix, lexOpts), knownFuncsSet);
          const varsX = new Set();
          const varsY = new Set();
          collectFreeVars(astX, new Set(), varsX);
          collectFreeVars(astY, new Set(), varsY);

          const hasT = varsX.has("t") || varsY.has("t");
          const freeParams = new Set();
          varsX.forEach(function (v) { if (!RESERVED_COORDS.has(v)) freeParams.add(v); });
          varsY.forEach(function (v) { if (!RESERVED_COORDS.has(v)) freeParams.add(v); });

          if (hasT) {
            return {
              kind: "parametric",
              typeLabel: "媒介変数",
              astX: astX,
              astY: astY,
              latex: "\\left(" + astToLatex(astX) + ",\\; " + astToLatex(astY) + "\\right)",
              freeParams: Array.from(freeParams),
              evalXY: function (tVal, paramEnv, userFuncs) {
                const env = Object.assign({}, paramEnv, { t: tVal });
                return [evalAst(astX, env, userFuncs, 0), evalAst(astY, env, userFuncs, 0)];
              }
            };
          } else {
            return {
              kind: "points",
              typeLabel: "座標点",
              pointAsts: [{ astX: astX, astY: astY }],
              latex: "\\left(" + astToLatex(astX) + ",\\; " + astToLatex(astY) + "\\right)",
              freeParams: Array.from(freeParams),
              evalPoints: function (paramEnv, userFuncs) {
                return [[evalAst(astX, paramEnv, userFuncs, 0), evalAst(astY, paramEnv, userFuncs, 0)]];
              }
            };
          }
        }
      }

      // 複数点 "(1, 2), (3, 4)"
      if (topParts.length >= 2 && topParts.every(function (p) { return p.startsWith("(") && p.endsWith(")"); })) {
        const pointAsts = [];
        const freeParams = new Set();
        const texParts = [];
        for (let i = 0; i < topParts.length; i++) {
          const inner = topParts[i].slice(1, -1);
          const xy = splitTopLevelCommas(inner);
          if (xy.length !== 2) break;
          const ax = parseExpressionTokens(tokenize(xy[0], lexOpts), knownFuncsSet);
          const ay = parseExpressionTokens(tokenize(xy[1], lexOpts), knownFuncsSet);
          collectFreeVars(ax, RESERVED_COORDS, freeParams);
          collectFreeVars(ay, RESERVED_COORDS, freeParams);
          pointAsts.push({ astX: ax, astY: ay });
          texParts.push("\\left(" + astToLatex(ax) + ", " + astToLatex(ay) + "\\right)");
        }
        if (pointAsts.length === topParts.length) {
          return {
            kind: "points",
            typeLabel: "点群 (" + pointAsts.length + "点)",
            pointAsts: pointAsts,
            latex: texParts.join(",\\; "),
            freeParams: Array.from(freeParams),
            evalPoints: function (paramEnv, userFuncs) {
              return pointAsts.map(function (pt) {
                return [evalAst(pt.astX, paramEnv, userFuncs, 0), evalAst(pt.astY, paramEnv, userFuncs, 0)];
              });
            }
          };
        }
      }
    }

    // 2) 等号・不等号を含む式
    const rel = findTopLevelRelation(norm);
    if (rel) {
      const lhsStr = norm.slice(0, rel.index).trim();
      const rhsStr = norm.slice(rel.index + rel.length).trim();
      if (!lhsStr || !rhsStr) {
        throw new Error("'" + rel.op + "' の左右に式を入力してください。");
      }

      // 2a) 関数定義 f(x) = ...
      const fnDefMatch = /^([a-zA-Z_][a-zA-Z0-9_]*)\s*\(\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\)$/.exec(lhsStr);
      if (rel.op === "=" && fnDefMatch) {
        const fnName = fnDefMatch[1];
        const argName = fnDefMatch[2];
        if (Object.prototype.hasOwnProperty.call(BUILTIN_FUNCS, fnName)) {
          throw new Error("'" + fnName + "' は組み込み関数名のため再定義できません。");
        }
        const rhsLexOpts = {
          knownUserSymbols: new Set(Array.from(lexOpts.knownUserSymbols).concat([argName])),
          definedParams: lexOpts.definedParams
        };
        const rhsAst = parseExpressionTokens(tokenize(rhsStr, rhsLexOpts), knownFuncsSet);
        const allVars = new Set();
        collectFreeVars(rhsAst, new Set([argName]), allVars);
        const freeParams = Array.from(allVars).filter(function (v) { return !RESERVED_COORDS.has(v); });

        return {
          kind: "func_def",
          typeLabel: "関数定義",
          fnName: fnName,
          argName: argName,
          ast: rhsAst,
          latex: formatVarLatex(fnName) + "\\left(" + formatVarLatex(argName) + "\\right) = " + astToLatex(rhsAst),
          freeParams: freeParams,
          evalY: function (xVal, paramEnv, userFuncs) {
            const env = Object.assign({}, paramEnv);
            env[argName] = xVal;
            env.x = xVal;
            return evalAst(rhsAst, env, userFuncs, 0);
          },
          makeCallable: function (paramEnv, getUserFuncs) {
            return function (val, depth) {
              const env = Object.assign({}, paramEnv);
              env[argName] = val;
              return evalAst(rhsAst, env, getUserFuncs(), depth);
            };
          }
        };
      }

      // 2b) 極座標 r = f(theta)
      if (rel.op === "=" && lhsStr === "r") {
        const rhsAst = parseExpressionTokens(tokenize(rhsStr, lexOpts), knownFuncsSet);
        const vars = new Set();
        collectFreeVars(rhsAst, new Set(), vars);
        const freeParams = Array.from(vars).filter(function (v) { return !RESERVED_COORDS.has(v); });
        return {
          kind: "polar",
          typeLabel: "極座標 r(θ)",
          ast: rhsAst,
          latex: "r = " + astToLatex(rhsAst),
          freeParams: freeParams,
          evalR: function (thetaVal, paramEnv, userFuncs) {
            const env = Object.assign({}, paramEnv, { theta: thetaVal });
            return evalAst(rhsAst, env, userFuncs, 0);
          }
        };
      }

      // 2c) 単一変数への代入 (a = 2.5 など)
      // 注意: `xy = 4` は左辺が2変数積なので陰関数へ回す！
      // 左辺が「単一の識別子トークン」になる場合のみ定数定義とみなす
      if (rel.op === "=" && /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(lhsStr) && !RESERVED_COORDS.has(lhsStr)) {
        const lhsTokens = tokenize(lhsStr, lexOpts);
        if (lhsTokens.length === 1 && lhsTokens[0].type === "ID" && !PREFIX_UNARY_FUNCS.has(lhsTokens[0].value)) {
          const rhsAst = parseExpressionTokens(tokenize(rhsStr, lexOpts), knownFuncsSet);
          const vars = new Set();
          collectFreeVars(rhsAst, new Set(), vars);
          const usesCoord = Array.from(vars).some(function (v) { return RESERVED_COORDS.has(v); });
          if (!usesCoord) {
            return {
              kind: "param_def",
              typeLabel: "定数・スライダー",
              paramName: lhsStr,
              ast: rhsAst,
              latex: formatVarLatex(lhsStr) + " = " + astToLatex(rhsAst),
              freeParams: Array.from(vars),
              evalConst: function (paramEnv, userFuncs) {
                return evalAst(rhsAst, paramEnv, userFuncs, 0);
              }
            };
          } else {
            const freeParams = Array.from(vars).filter(function (v) { return !RESERVED_COORDS.has(v); });
            return {
              kind: "explicit_y",
              typeLabel: "関数",
              ast: rhsAst,
              latex: formatVarLatex(lhsStr) + " = " + astToLatex(rhsAst),
              freeParams: freeParams,
              evalY: function (xVal, paramEnv, userFuncs) {
                const env = Object.assign({}, paramEnv, { x: xVal, t: xVal });
                return evalAst(rhsAst, env, userFuncs, 0);
              }
            };
          }
        }
      }

      // 2d) 陽関数 y = f(x) または 不等式 y <= f(x)
      if (lhsStr === "y") {
        const rhsAst = parseExpressionTokens(tokenize(rhsStr, lexOpts), knownFuncsSet);
        const vars = new Set();
        collectFreeVars(rhsAst, new Set(), vars);
        if (!vars.has("y")) {
          const freeParams = Array.from(vars).filter(function (v) { return !RESERVED_COORDS.has(v); });
          const opLatexMap = { "=": "=", "<": "<", ">": ">", "<=": "\\le", ">=": "\\ge" };
          if (rel.op === "=") {
            return {
              kind: "explicit_y",
              typeLabel: "陽関数 y(x)",
              ast: rhsAst,
              latex: "y = " + astToLatex(rhsAst),
              freeParams: freeParams,
              evalY: function (xVal, paramEnv, userFuncs) {
                const env = Object.assign({}, paramEnv, { x: xVal, t: xVal });
                return evalAst(rhsAst, env, userFuncs, 0);
              }
            };
          } else {
            return {
              kind: "inequality_y",
              typeLabel: "不等式領域",
              ineqOp: rel.op,
              ast: rhsAst,
              latex: "y " + opLatexMap[rel.op] + " " + astToLatex(rhsAst),
              freeParams: freeParams,
              evalY: function (xVal, paramEnv, userFuncs) {
                const env = Object.assign({}, paramEnv, { x: xVal, t: xVal });
                return evalAst(rhsAst, env, userFuncs, 0);
              }
            };
          }
        }
      }

      // 2e) X陽関数 x = g(y)
      if (rel.op === "=" && lhsStr === "x") {
        const rhsAst = parseExpressionTokens(tokenize(rhsStr, lexOpts), knownFuncsSet);
        const vars = new Set();
        collectFreeVars(rhsAst, new Set(), vars);
        if (!vars.has("x")) {
          const freeParams = Array.from(vars).filter(function (v) { return !RESERVED_COORDS.has(v); });
          return {
            kind: "explicit_x",
            typeLabel: "関数 x(y)",
            ast: rhsAst,
            latex: "x = " + astToLatex(rhsAst),
            freeParams: freeParams,
            evalX: function (yVal, paramEnv, userFuncs) {
              const env = Object.assign({}, paramEnv, { y: yVal });
              return evalAst(rhsAst, env, userFuncs, 0);
            }
          };
        }
      }

      // 2f) 一般の陰関数 F(x, y) = G(x, y) （例: `xy = 4`, `x^2 + y^2 = 9`）または 2変数不等式
      const lhsAst = parseExpressionTokens(tokenize(lhsStr, lexOpts), knownFuncsSet);
      const rhsAst = parseExpressionTokens(tokenize(rhsStr, lexOpts), knownFuncsSet);
      const vars = new Set();
      collectFreeVars(lhsAst, new Set(), vars);
      collectFreeVars(rhsAst, new Set(), vars);
      const freeParams = Array.from(vars).filter(function (v) { return !RESERVED_COORDS.has(v); });
      const opLatexMap = { "=": "=", "<": "<", ">": ">", "<=": "\\le", ">=": "\\ge" };

      return {
        kind: rel.op === "=" ? "implicit" : "inequality_xy",
        typeLabel: rel.op === "=" ? "陰関数 F(x,y)" : "2変数不等式",
        ineqOp: rel.op,
        lhsAst: lhsAst,
        rhsAst: rhsAst,
        latex: astToLatex(lhsAst) + " " + opLatexMap[rel.op] + " " + astToLatex(rhsAst),
        freeParams: freeParams,
        evalDiff: function (xVal, yVal, paramEnv, userFuncs) {
          const env = Object.assign({}, paramEnv, { x: xVal, y: yVal });
          return evalAst(lhsAst, env, userFuncs, 0) - evalAst(rhsAst, env, userFuncs, 0);
        }
      };
    }

    // 3) 等号なしの単体数式（例: `sin x`, `sin(ax)`, `e^(-ax) cos wx`, `2+3*5`, `int(sin x, 0, pi)`）
    const ast = parseExpressionTokens(tokenize(norm, lexOpts), knownFuncsSet);
    const vars = new Set();
    collectFreeVars(ast, new Set(), vars);
    const usesCoord = Array.from(vars).some(function (v) { return RESERVED_COORDS.has(v); });
    const freeParams = Array.from(vars).filter(function (v) { return !RESERVED_COORDS.has(v); });

    // 単体で `int(式, a, b)` の形なら、グラフ上で区間 [a, b] の面積塗りつぶし可視化を行う
    if (ast.kind === "integral") {
      return {
        kind: "integral_area",
        typeLabel: "定積分 (面積)",
        isConstExpr: true,
        ast: ast,
        latex: astToLatex(ast),
        freeParams: freeParams,
        evalBounds: function (paramEnv, userFuncs) {
          return [
            evalAst(ast.aAst, paramEnv, userFuncs, 0),
            evalAst(ast.bAst, paramEnv, userFuncs, 0)
          ];
        },
        evalIntegrand: function (xVal, paramEnv, userFuncs) {
          const env = Object.assign({}, paramEnv, { x: xVal, t: xVal });
          return evalAst(ast.expr, env, userFuncs, 0);
        },
        evalConst: function (paramEnv, userFuncs) {
          return evalAst(ast, paramEnv, userFuncs, 0);
        }
      };
    }

    return {
      kind: "explicit_y",
      typeLabel: usesCoord ? "関数 y(x)" : "計算式",
      isConstExpr: !usesCoord,
      ast: ast,
      latex: astToLatex(ast),
      freeParams: freeParams,
      evalY: function (xVal, paramEnv, userFuncs) {
        const env = Object.assign({}, paramEnv, { x: xVal, t: xVal });
        return evalAst(ast, env, userFuncs, 0);
      },
      evalConst: function (paramEnv, userFuncs) {
        return evalAst(ast, paramEnv, userFuncs, 0);
      }
    };
  }

  function parseNumericSetting(str) {
    const norm = normalizeInput(str);
    if (!norm) return null;
    try {
      const ast = parseExpressionTokens(tokenize(norm, {}), new Set());
      const val = evalAst(ast, {}, {}, 0);
      return Number.isFinite(val) ? val : null;
    } catch (_) {
      return null;
    }
  }

  function createTickFormatter(stepValue, rawStepStr) {
    const norm = (rawStepStr || "").toLowerCase();
    const mentionsPi = norm.indexOf("pi") !== -1 || norm.indexOf("π") !== -1;

    if (mentionsPi && stepValue > 0) {
      const ratio = stepValue / Math.PI;
      let bestQ = 0;
      let bestP = 0;
      for (let q = 1; q <= 12; q++) {
        const p = Math.round(ratio * q);
        if (p > 0 && Math.abs(ratio - p / q) < 1e-6) {
          bestQ = q;
          bestP = p;
          break;
        }
      }
      if (bestQ > 0) {
        return function (val) {
          if (Math.abs(val) < stepValue * 1e-6) return "0";
          const k = Math.round(val / stepValue);
          if (Math.abs(val - k * stepValue) > stepValue * 1e-4) {
            return formatPlainTick(val);
          }
          let num = k * bestP;
          let den = bestQ;
          const g = gcd(Math.abs(num), den);
          num /= g;
          den /= g;

          const sign = num < 0 ? "−" : "";
          const absN = Math.abs(num);
          const piPart = absN === 1 ? "π" : absN + "π";
          return den === 1 ? sign + piPart : sign + piPart + "/" + den;
        };
      }
    }

    return formatPlainTick;
  }

  function gcd(a, b) {
    while (b !== 0) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a || 1;
  }

  function formatPlainTick(v) {
    if (Math.abs(v) < 1e-11) return "0";
    const sign = v < 0 ? "−" : "";
    const av = Math.abs(v);
    if (av >= 1e5 || av < 1e-4) {
      return (v < 0 ? "−" : "") + av.toExponential(2);
    }
    const str = Number(av.toPrecision(7)).toString();
    return sign + str;
  }

  global.MathParser = {
    normalizeInput: normalizeInput,
    tokenize: tokenize,
    parseStatement: parseStatement,
    parseNumericSetting: parseNumericSetting,
    createTickFormatter: createTickFormatter,
    formatPlainTick: formatPlainTick,
    BUILTIN_FUNCS: BUILTIN_FUNCS,
    PREFIX_UNARY_FUNCS: PREFIX_UNARY_FUNCS,
    GREEK_SET: GREEK_SET
  };
})(window);
