/**
 * VaultForge — script.js
 * Password Generator & Manager
 * ─────────────────────────────
 * Features:
 *  - Keyword-blended password generation
 *  - Cryptographically random characters (crypto.getRandomValues)
 *  - Strength analysis with animated meter
 *  - localStorage vault with search, show/hide, copy, delete
 */

'use strict';

/* ─────────────────────────────────────────────
   CHARACTER SETS
───────────────────────────────────────────── */
const SETS = {
  upper:   'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower:   'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?'
};

/* ─────────────────────────────────────────────
   DOM REFERENCES
───────────────────────────────────────────── */
const keywordInput  = document.getElementById('keywordInput');
const lengthSlider  = document.getElementById('lengthSlider');
const lengthDisplay = document.getElementById('lengthDisplay');
const optUpper      = document.getElementById('optUpper');
const optLower      = document.getElementById('optLower');
const optNumbers    = document.getElementById('optNumbers');
const optSymbols    = document.getElementById('optSymbols');
const optWarn       = document.getElementById('optWarn');
const generateBtn   = document.getElementById('generateBtn');
const pwDisplay     = document.getElementById('pwDisplay');
const toggleVisBtn  = document.getElementById('toggleVisBtn');
const copyBtn       = document.getElementById('copyBtn');
const strengthFill  = document.getElementById('strengthFill');
const strengthLabel = document.getElementById('strengthLabel');
const purposeInput  = document.getElementById('purposeInput');
const saveBtn       = document.getElementById('saveBtn');
const historyBody   = document.getElementById('historyBody');
const historyCount  = document.getElementById('historyCount');
const emptyState    = document.getElementById('emptyState');
const clearAllBtn   = document.getElementById('clearAllBtn');
const searchInput   = document.getElementById('searchInput');
const toast         = document.getElementById('toast');

/* ─────────────────────────────────────────────
   STATE
───────────────────────────────────────────── */
let passwordVisible = false;   // Current toggle state for main pw field
let toastTimer      = null;    // Reference for clearing toast timeout

/* ─────────────────────────────────────────────
   LOCAL STORAGE HELPERS
───────────────────────────────────────────── */
const STORAGE_KEY = 'vaultforge_passwords';

/** Retrieve all saved entries from localStorage */
function loadEntries() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

/** Persist entries array to localStorage */
function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

/* ─────────────────────────────────────────────
   SLIDER — live update
───────────────────────────────────────────── */
lengthSlider.addEventListener('input', () => {
  lengthDisplay.textContent = lengthSlider.value;
  updateSliderFill();
});

/** Apply a gradient fill to the slider track proportional to the current value */
function updateSliderFill() {
  const min = +lengthSlider.min;
  const max = +lengthSlider.max;
  const val = +lengthSlider.value;
  const pct = ((val - min) / (max - min)) * 100;
  lengthSlider.style.background =
    `linear-gradient(to right, var(--accent) ${pct}%, var(--surface-3) ${pct}%)`;
}

updateSliderFill(); // Run on load

/* ─────────────────────────────────────────────
   CHECKBOX VALIDATION
───────────────────────────────────────────── */
[optUpper, optLower, optNumbers, optSymbols].forEach(cb =>
  cb.addEventListener('change', validateOptions)
);

function validateOptions() {
  const any = optUpper.checked || optLower.checked || optNumbers.checked || optSymbols.checked;
  generateBtn.disabled = !any;
  optWarn.classList.toggle('hidden', any);
}

validateOptions(); // Run on load

/* ─────────────────────────────────────────────
   CRYPTO HELPERS
───────────────────────────────────────────── */

/**
 * Pick one random character from a string using crypto.getRandomValues
 * @param {string} pool
 * @returns {string}
 */
function randomChar(pool) {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return pool[arr[0] % pool.length];
}

/**
 * Fisher-Yates shuffle using crypto.getRandomValues for secure ordering
 * @param {string[]} arr
 * @returns {string[]}
 */
function secureShuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const rnd = new Uint32Array(1);
    crypto.getRandomValues(rnd);
    const j = rnd[0] % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* ─────────────────────────────────────────────
   KEYWORD BLEND
   Takes the user's keyword and transforms it:
   - Randomly capitalize letters
   - Insert random symbols/numbers between chars
───────────────────────────────────────────── */

/**
 * Blend a keyword with random characters to create a memorable base.
 * E.g. "gmail" → "Gm@1L#"
 * @param {string} keyword
 * @returns {string}
 */
function blendKeyword(keyword) {
  if (!keyword) return '';
  const insertables = '!@#$%^&*0123456789';
  let result = '';

  for (let i = 0; i < keyword.length; i++) {
    const ch = keyword[i];
    // Randomly uppercase letters
    if (/[a-zA-Z]/.test(ch)) {
      result += Math.random() > 0.5 ? ch.toUpperCase() : ch.toLowerCase();
    } else {
      result += ch;
    }
    // Occasionally insert a random symbol/number between chars
    if (i < keyword.length - 1 && Math.random() > 0.6) {
      result += randomChar(insertables);
    }
  }
  return result;
}

/* ─────────────────────────────────────────────
   PASSWORD GENERATION
───────────────────────────────────────────── */

/** Build the full character pool from selected options */
function buildPool() {
  let pool = '';
  if (optUpper.checked)   pool += SETS.upper;
  if (optLower.checked)   pool += SETS.lower;
  if (optNumbers.checked) pool += SETS.numbers;
  if (optSymbols.checked) pool += SETS.symbols;
  return pool;
}

/** Collect one guaranteed character from each active set */
function requiredChars() {
  const out = [];
  if (optUpper.checked)   out.push(randomChar(SETS.upper));
  if (optLower.checked)   out.push(randomChar(SETS.lower));
  if (optNumbers.checked) out.push(randomChar(SETS.numbers));
  if (optSymbols.checked) out.push(randomChar(SETS.symbols));
  return out;
}

/**
 * Core generation function.
 * If keyword is provided, it blends the keyword into the result.
 * Otherwise, generates a fully random password.
 * @returns {string}
 */
function generatePassword() {
  const length  = +lengthSlider.value;
  const pool    = buildPool();
  const keyword = keywordInput.value.trim();

  if (keyword) {
    // Blend keyword and fill remaining slots
    const blended   = blendKeyword(keyword);
    const remaining = Math.max(0, length - blended.length);
    let extra = [];
    // Ensure required chars are covered
    for (const rc of requiredChars()) extra.push(rc);
    // Fill remaining from pool
    for (let i = extra.length; i < remaining; i++) extra.push(randomChar(pool));
    // Combine and shuffle
    const combined = secureShuffle([...blended.split(''), ...extra]);
    // Trim or extend to exact length
    return combined.slice(0, length).join('');
  } else {
    // Pure random generation with guaranteed char types
    const req   = requiredChars();
    const extra = [];
    for (let i = req.length; i < length; i++) extra.push(randomChar(pool));
    return secureShuffle([...req, ...extra]).join('');
  }
}

/* ─────────────────────────────────────────────
   STRENGTH ANALYSIS
───────────────────────────────────────────── */

/**
 * Scores a password 0-100 based on length + variety.
 * Returns { score, level, emoji }
 * @param {string} pw
 * @returns {{ score: number, level: string, emoji: string }}
 */
function analyzeStrength(pw) {
  if (!pw) return { score: 0, level: '', emoji: '—' };

  let score = 0;

  // Length scoring
  if (pw.length >= 6)  score += 10;
  if (pw.length >= 10) score += 15;
  if (pw.length >= 14) score += 15;
  if (pw.length >= 18) score += 10;

  // Variety scoring
  const hasUpper   = /[A-Z]/.test(pw);
  const hasLower   = /[a-z]/.test(pw);
  const hasNum     = /[0-9]/.test(pw);
  const hasSym     = /[^A-Za-z0-9]/.test(pw);

  if (hasUpper) score += 12;
  if (hasLower) score += 12;
  if (hasNum)   score += 12;
  if (hasSym)   score += 14;

  // Combination bonus
  const types = [hasUpper, hasLower, hasNum, hasSym].filter(Boolean).length;
  if (types >= 3) score += 5;
  if (types === 4) score += 5;

  score = Math.min(100, score);

  if (score < 40)  return { score, level: 'weak',   emoji: 'Weak 😬' };
  if (score < 70)  return { score, level: 'medium',  emoji: 'Medium 😐' };
  return           { score, level: 'strong', emoji: 'Strong 💪' };
}

/** Refresh the strength bar + label from a password string */
function updateStrength(pw) {
  const { score, level, emoji } = analyzeStrength(pw);
  strengthFill.style.width = score + '%';
  strengthFill.className = 'strength-fill' + (level ? ` ${level}` : '');
  strengthLabel.textContent = emoji;
  strengthLabel.className  = 'strength-label' + (level ? ` ${level}` : '');
}

/* ─────────────────────────────────────────────
   GENERATE BUTTON
───────────────────────────────────────────── */
generateBtn.addEventListener('click', () => {
  if (generateBtn.disabled) return;

  // Brief scramble animation before final reveal
  const final = generatePassword();
  animateReveal(final);
  updateStrength(final);
});

/**
 * Cycles through random chars briefly before showing the real password.
 * @param {string} finalPw
 */
function animateReveal(finalPw) {
  const pool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let steps = 0;
  const max = 6;

  const interval = setInterval(() => {
    let scramble = '';
    for (let i = 0; i < finalPw.length; i++) {
      scramble += pool[Math.floor(Math.random() * pool.length)];
    }
    pwDisplay.value = scramble;
    steps++;
    if (steps >= max) {
      clearInterval(interval);
      pwDisplay.value = finalPw;
    }
  }, 45);

  // Ensure display type is correct (respect current toggle)
  pwDisplay.type = passwordVisible ? 'text' : 'password';
}

/* ─────────────────────────────────────────────
   VISIBILITY TOGGLE (main password field)
───────────────────────────────────────────── */
toggleVisBtn.addEventListener('click', () => {
  passwordVisible = !passwordVisible;
  pwDisplay.type = passwordVisible ? 'text' : 'password';

  // Swap icon (closed eye vs open eye)
  toggleVisBtn.querySelector('svg').innerHTML = passwordVisible
    ? `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>`
    : `<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>`;
});

/* ─────────────────────────────────────────────
   COPY TO CLIPBOARD
───────────────────────────────────────────── */
copyBtn.addEventListener('click', () => copyPassword(pwDisplay.value));

/**
 * Copy text to clipboard with fallback for older browsers.
 * @param {string} text
 */
function copyPassword(text) {
  if (!text) return;

  const doToast = () => showToast('Copied to clipboard! 📋');

  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(doToast).catch(() => fallbackCopy(text, doToast));
  } else {
    fallbackCopy(text, doToast);
  }
}

function fallbackCopy(text, callback) {
  const tmp = document.createElement('textarea');
  tmp.value = text;
  tmp.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(tmp);
  tmp.select();
  document.execCommand('copy');
  tmp.remove();
  callback();
}

/* ─────────────────────────────────────────────
   TOAST NOTIFICATION
───────────────────────────────────────────── */

/**
 * Display a toast message for 2.2s.
 * @param {string} msg
 */
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

/* ─────────────────────────────────────────────
   SAVE PASSWORD TO VAULT
───────────────────────────────────────────── */
saveBtn.addEventListener('click', () => {
  const pw      = pwDisplay.value.trim();
  const purpose = purposeInput.value.trim();

  if (!pw) {
    showToast('⚠ Generate a password first!');
    return;
  }
  if (!purpose) {
    showToast('⚠ Enter a purpose / label!');
    purposeInput.focus();
    return;
  }

  const entry = {
    id:      Date.now(),
    purpose,
    password: pw,
    date:    formatDate(new Date()),
    visible: false   // per-row show/hide state
  };

  const entries = loadEntries();
  entries.unshift(entry); // Newest first
  saveEntries(entries);

  purposeInput.value = '';
  renderHistory(entries);
  showToast(`🔐 Saved "${purpose}" to vault!`);
});

/* ─────────────────────────────────────────────
   HISTORY RENDERING
───────────────────────────────────────────── */

/** Render the history table (filtered by search if applicable) */
function renderHistory(entries = loadEntries()) {
  const query = searchInput.value.trim().toLowerCase();

  // Filter by search query against purpose and password
  const filtered = query
    ? entries.filter(e =>
        e.purpose.toLowerCase().includes(query) ||
        e.password.toLowerCase().includes(query)
      )
    : entries;

  // Update count badge (always total, not filtered)
  historyCount.textContent = entries.length;

  // Show/hide empty state
  const isEmpty = filtered.length === 0;
  emptyState.classList.toggle('hidden', !isEmpty);

  if (isEmpty) {
    historyBody.innerHTML = '';
    return;
  }

  historyBody.innerHTML = filtered.map((entry, idx) => `
    <tr data-id="${entry.id}" class="row-animate" style="animation-delay:${idx * 0.04}s">
      <td class="td-purpose" title="${escapeHtml(entry.purpose)}">${escapeHtml(entry.purpose)}</td>
      <td class="td-pw">
        <div class="pw-cell">
          <span class="pw-cell-text ${entry.visible ? '' : 'hidden-text'}" id="pw-text-${entry.id}">
            ${entry.visible ? escapeHtml(entry.password) : maskPassword(entry.password)}
          </span>
          <!-- Toggle visibility per row -->
          <button class="cell-icon-btn" onclick="toggleRowPw(${entry.id})" title="Show/Hide" aria-label="Toggle visibility">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              ${entry.visible
                ? `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>`
                : `<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>`}
            </svg>
          </button>
          <!-- Copy this row's password -->
          <button class="cell-icon-btn" onclick="copyPassword('${escapeAttr(entry.password)}')" title="Copy" aria-label="Copy password">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2"/>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
            </svg>
          </button>
        </div>
      </td>
      <td class="td-date">${escapeHtml(entry.date)}</td>
      <td class="td-action">
        <button class="btn-row-delete" onclick="deleteEntry(${entry.id})" title="Delete" aria-label="Delete entry">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
          </svg>
        </button>
      </td>
    </tr>
  `).join('');
}

/* ─────────────────────────────────────────────
   ROW ACTIONS
───────────────────────────────────────────── */

/**
 * Toggle visibility of a single row's password.
 * Updates the visible state in localStorage.
 * @param {number} id
 */
function toggleRowPw(id) {
  const entries = loadEntries();
  const entry = entries.find(e => e.id === id);
  if (!entry) return;
  entry.visible = !entry.visible;
  saveEntries(entries);
  renderHistory(entries);
}

/**
 * Delete a single vault entry by ID.
 * @param {number} id
 */
function deleteEntry(id) {
  const entries = loadEntries().filter(e => e.id !== id);
  saveEntries(entries);
  renderHistory(entries);
  showToast('🗑 Entry deleted');
}

/* ─────────────────────────────────────────────
   CLEAR ALL
───────────────────────────────────────────── */
clearAllBtn.addEventListener('click', () => {
  if (!loadEntries().length) {
    showToast('Vault is already empty!');
    return;
  }
  if (confirm('Clear all saved passwords? This cannot be undone.')) {
    saveEntries([]);
    renderHistory([]);
    showToast('🗑 Vault cleared');
  }
});

/* ─────────────────────────────────────────────
   SEARCH / FILTER
───────────────────────────────────────────── */
searchInput.addEventListener('input', () => renderHistory());

/* ─────────────────────────────────────────────
   UTILITY FUNCTIONS
───────────────────────────────────────────── */

/**
 * Format a Date object to a readable short string
 * @param {Date} d
 * @returns {string}  e.g. "Jan 15, 25 · 14:32"
 */
function formatDate(d) {
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const day   = String(d.getDate()).padStart(2, '0');
  const mon   = months[d.getMonth()];
  const yr    = String(d.getFullYear()).slice(2);
  const h     = String(d.getHours()).padStart(2, '0');
  const m     = String(d.getMinutes()).padStart(2, '0');
  return `${mon} ${day}, ${yr} · ${h}:${m}`;
}

/**
 * Replace actual characters with bullets for masked display
 * Shows first and last char for reference
 * @param {string} pw
 * @returns {string}
 */
function maskPassword(pw) {
  if (!pw) return '';
  if (pw.length <= 2) return '••'.repeat(pw.length);
  return pw[0] + '•'.repeat(pw.length - 2) + pw[pw.length - 1];
}

/**
 * Basic HTML entity escaping to prevent XSS in innerHTML
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escape for use in HTML attribute values (e.g. onclick='...')
 * @param {string} str
 * @returns {string}
 */
function escapeAttr(str) {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"');
}

/* ─────────────────────────────────────────────
   INIT
───────────────────────────────────────────── */
(function init() {
  // Load history from localStorage on page load
  renderHistory();

  // Generate an initial password on load
  const initial = generatePassword();
  pwDisplay.value = initial;
  updateStrength(initial);
})();
