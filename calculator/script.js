/* ============================================================
   script.js — Scientific Calculator Logic
   Handles: input, evaluation, display, keyboard, animations
============================================================ */

/* ── State ── */
var expr      = '';      // expression string being built e.g. "2*4"
var angleMode = 'DEG';   // 'DEG' or 'RAD' for trig functions
var afterEval = false;   // true right after pressing =

/* ── DOM references ── */
var elResult = document.getElementById('result');
var elExpr   = document.getElementById('expr');

/* ============================================================
   SHOW — update the big result display
============================================================ */
function show(val) {
  elResult.textContent = (val === '' || val === undefined) ? '0' : String(val);
}

/* ============================================================
   INP — append a token to the expression
   Called by every button onclick
============================================================ */
function inp(token) {
  var operators = ['+', '-', '*', '/', '%', '^'];

  if (afterEval) {
    /*
      After pressing =:
        - If user types a number/function → start a brand new expression
        - If user types an operator       → chain onto the previous result
    */
    if (operators.indexOf(token) === -1) {
      expr = '';
    }
    afterEval = false;
  }

  expr += token;
  show(expr);
}

/* ============================================================
   CLR — clear everything (C button)
============================================================ */
function clr() {
  expr      = '';
  afterEval = false;
  show('0');
  elExpr.textContent = '';
}

/* ============================================================
   DEL — remove last character or token (⌫ button)
============================================================ */
function del() {
  /* If we just evaluated, C behaves like full clear */
  if (afterEval) {
    clr();
    return;
  }

  /*
    Multi-character tokens like sin( cos( sqrt( should be
    removed all at once, not one character at a time
  */
  var multiTokens = ['sin(', 'cos(', 'tan(', 'log(', 'sqrt('];
  for (var i = 0; i < multiTokens.length; i++) {
    var token = multiTokens[i];
    if (expr.slice(-token.length) === token) {
      expr = expr.slice(0, -token.length);
      show(expr || '0');
      return;
    }
  }

  /* Otherwise just remove the last character */
  expr = expr.slice(0, -1);
  show(expr || '0');
}

/* ============================================================
   SET ANGLE — switch between DEG and RAD mode
============================================================ */
function setAngle(mode) {
  angleMode = mode;
  document.getElementById('btnDeg').classList.toggle('on', mode === 'DEG');
  document.getElementById('btnRad').classList.toggle('on', mode === 'RAD');
  document.getElementById('modeLabel').textContent = mode;
}

/* ============================================================
   CALC — triggered by the = button
   Evaluates the current expression and shows the result
============================================================ */
function calc() {
  if (!expr) return;

  var original = expr; /* save to show in the small expression line */

  try {
    var answer = evaluate(expr);

    /* Guard against NaN / Infinity (e.g. divide by zero) */
    if (typeof answer !== 'number' || isNaN(answer) || !isFinite(answer)) {
      throw new Error('Invalid result');
    }

    /*
      Remove floating-point noise:
      e.g.  0.1 + 0.2  →  0.30000000004  becomes  0.3
    */
    answer = Math.round(answer * 1e10) / 1e10;

    /* Update display */
    elExpr.textContent = original + ' =';
    expr               = String(answer);
    afterEval          = true;

    show(answer);
    flashResult(); /* teal flash animation */

  } catch (e) {
    elExpr.textContent = original;
    showError();   /* red + shake animation */
    expr      = '';
    afterEval = false;
  }
}

/* ============================================================
   EVALUATE — converts our expression string to valid JS
   and safely runs it with Math functions available

   Transformations applied:
     π         →  3.14159...
     sin(x)    →  Math.sin(x * Math.PI/180)   [in DEG mode]
     cos(x)    →  Math.cos(x * Math.PI/180)
     tan(x)    →  Math.tan(x * Math.PI/180)
     log(x)    →  Math.log10(x)
     sqrt(x)   →  Math.sqrt(x)
     x^y       →  x**y
     50%       →  50/100
============================================================ */
function evaluate(raw) {
  var s = raw;

  /* 1. Replace π with its numeric value */
  s = s.split('π').join(String(Math.PI));

  /* 2. Trig functions */
  if (angleMode === 'DEG') {
    /*
      In DEG mode, wrap each argument with degree→radian conversion:
        sin(30)  →  Math.sin((30)*Math.PI/180)
      applyTrigDeg() finds the matching closing paren and wraps correctly
    */
    s = applyTrigDeg(s, 'sin', 'Math.sin');
    s = applyTrigDeg(s, 'cos', 'Math.cos');
    s = applyTrigDeg(s, 'tan', 'Math.tan');
  } else {
    /* RAD mode: just map to Math functions directly */
    s = s.split('sin(').join('Math.sin(');
    s = s.split('cos(').join('Math.cos(');
    s = s.split('tan(').join('Math.tan(');
  }

  /* 3. log → Math.log10,  sqrt → Math.sqrt */
  s = s.split('log(').join('Math.log10(');
  s = s.split('sqrt(').join('Math.sqrt(');

  /* 4. Power operator: ^ → ** */
  s = s.split('^').join('**');

  /* 5. Percentage: 50% → (50/100) */
  s = s.replace(/(\d+\.?\d*)%/g, '($1/100)');

  /*
    6. Run the expression safely.
       new Function('Math', 'return (expr)') creates an isolated
       function where Math is explicitly passed in scope.
       This prevents access to global variables.
  */
  var fn = new Function('Math', 'return (' + s + ')');
  return fn(Math);
}

/* ============================================================
   APPLY TRIG DEG
   Scans through the string character by character,
   finds  funcName(  then balances parentheses to locate
   the matching closing )  then wraps the inner argument
   with * Math.PI/180 for degree-to-radian conversion.

   Example:
     sin(30+5)  →  Math.sin((30+5)*Math.PI/180)
     sin(sin(30))  →  Math.sin((Math.sin((30)*Math.PI/180))*Math.PI/180)
============================================================ */
function applyTrigDeg(s, funcName, jsFuncName) {
  var search = funcName + '(';
  var output = '';
  var i      = 0;

  while (i < s.length) {

    /* Check if we're at the start of a trig function call */
    if (s.substr(i, search.length) === search) {

      i += search.length; /* skip past  funcName( */

      /* Collect everything inside the matching parentheses */
      var depth = 1;
      var arg   = '';

      while (i < s.length && depth > 0) {
        if      (s[i] === '(') depth++;
        else if (s[i] === ')') depth--;

        if (depth > 0) {
          arg += s[i];
        }
        i++;
      }

      /* Build the replacement with degree conversion */
      output += jsFuncName + '((' + arg + ')*Math.PI/180)';

    } else {
      /* Not a trig function — copy character as-is */
      output += s[i];
      i++;
    }
  }

  return output;
}

/* ============================================================
   ANIMATIONS
============================================================ */

/* Green flash on successful evaluation */
function flashResult() {
  elResult.classList.remove('flash', 'err');
  void elResult.offsetWidth; /* force reflow so animation restarts */
  elResult.classList.add('flash');
}

/* Red text + shake on error */
function showError() {
  elResult.classList.remove('flash');
  elResult.classList.add('err');
  elResult.textContent = 'Error';

  var calcEl = document.getElementById('calc');
  calcEl.classList.remove('shake');
  void calcEl.offsetWidth; /* force reflow */
  calcEl.classList.add('shake');

  /* Restore normal display after 1.2 seconds */
  setTimeout(function () {
    elResult.classList.remove('err');
    show(expr || '0');
  }, 1200);
}

/* ============================================================
   KEYBOARD SUPPORT
   Allows using the physical keyboard to operate the calculator
============================================================ */
document.addEventListener('keydown', function (e) {
  /* Ignore browser shortcuts */
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  var k = e.key;

  /* Digits */
  if (k >= '0' && k <= '9') { inp(k); return; }

  /* Basic operators and symbols */
  if (k === '.')  { inp('.');  return; }
  if (k === '+')  { inp('+');  return; }
  if (k === '-')  { inp('-');  return; }
  if (k === '*')  { inp('*');  return; }
  if (k === '%')  { inp('%');  return; }
  if (k === '^')  { inp('^');  return; }
  if (k === '(')  { inp('(');  return; }
  if (k === ')')  { inp(')');  return; }

  /* Prevent browser's default scroll/search on / */
  if (k === '/') { e.preventDefault(); inp('/'); return; }

  /* Evaluate */
  if (k === 'Enter' || k === '=') { e.preventDefault(); calc(); return; }

  /* Delete */
  if (k === 'Backspace')              { del(); return; }
  if (k === 'Escape' || k === 'Delete') { clr(); return; }

  /* Shortcut keys for scientific functions */
  if (k === 's') { inp('sin(');  return; } /* s → sin( */
  if (k === 'c') { inp('cos(');  return; } /* c → cos( */
  if (k === 't') { inp('tan(');  return; } /* t → tan( */
  if (k === 'l') { inp('log(');  return; } /* l → log( */
  if (k === 'r') { inp('sqrt('); return; } /* r → sqrt( */
  if (k === 'p') { inp('π');     return; } /* p → π */

  /* Toggle angle mode */
  if (k === 'd') { setAngle('DEG'); return; } /* d → DEG */
  if (k === 'g') { setAngle('RAD'); return; } /* g → RAD */
});
