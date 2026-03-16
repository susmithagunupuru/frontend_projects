/* ================================================
   script.js — Cute Number Guessing Game
   Handles: game state, guessing, hints,
            confetti, win sequence, history
================================================ */

/* ================================================
   GAME STATE
================================================ */
var secretNumber = 0;      // the number the player must guess
var attempts     = 0;      // how many guesses so far
var gameOver     = false;  // true once correct answer is found
var hintUsed     = false;  // tracks if hint was already used this round
var guessHistory = [];     // array of past guesses { val, direction }

/* ================================================
   FUNNY MESSAGE POOLS
   Each entry is [emoji, message]
   Picked randomly on each wrong guess
================================================ */
var tooHighMsgs = [
  ["😵‍💫", "Bruh, that's WAY too high! 😭"],
  ["🙈",   "Nope! Come back down to earth bestie~"],
  ["😂",   "Are you guessing or just being chaotic? lol"],
  ["🌝",   "That number is in SPACE. Too high!"],
  ["😤",   "My number is not that dramatic, okay?"],
  ["🤡",   "Sir/Ma'am... that's too high 💀"],
  ["😩",   "Too high! I'm literally crying rn 😩"],
  ["🤯",   "YIKES, too high! Take a deep breath~"]
];

var tooLowMsgs = [
  ["😬", "Too low bestie, think BIGGER! 💪"],
  ["🐌", "Too low... are you sleepwalking? 😴"],
  ["👀", "Almost there! ...just kidding, go higher ✨"],
  ["🥺", "Aww too low, keep going cutie~"],
  ["🤭", "That's not it chief. Think higher!"],
  ["😪", "Zzz... too low, wake up! 🔔"],
  ["🐥", "Nope! My number is bigger than that~"],
  ["💭", "Hmm, you're dreaming too small. Go higher!"]
];

/* Shown when the guess is within 5 of the answer */
var closeMsgs = [
  ["🔥", "WAIT you're SO close omg!! 🔥🔥"],
  ["😱", "AHHHH almost there bestie!! 💫"],
  ["🫣", "I can't look... you're sooo close!!"]
];

/* Pick a random item from an array */
function getRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/* ================================================
   INIT GAME
   Resets all state and starts fresh
================================================ */
function initGame() {
  secretNumber = Math.floor(Math.random() * 100) + 1; // 1–100 inclusive
  attempts     = 0;
  gameOver     = false;
  hintUsed     = false;
  guessHistory = [];

  /* Reset UI */
  updateBadge();
  clearFeedback();
  clearHistory();

  var input = document.getElementById('guessInput');
  input.value    = '';
  input.disabled = false;
  input.focus();

  document.getElementById('winOverlay').style.display    = 'none';
  document.getElementById('confettiContainer').innerHTML = '';
  document.getElementById('feedbackBox').className       = 'feedback-box';
}

/* ================================================
   SUBMIT GUESS
   Called by Guess button and Enter key
================================================ */
function submitGuess() {
  if (gameOver) return; /* ignore clicks after winning */

  var input = document.getElementById('guessInput');
  var val   = parseInt(input.value, 10);

  /* Validate: must be a number between 1 and 100 */
  if (isNaN(val) || val < 1 || val > 100) {
    setFeedback('feedbackBox', '', '🤨', 'Enter a number between 1 and 100 please~');
    shakeCard();
    input.value = '';
    input.focus();
    return;
  }

  attempts++;
  updateBadge();
  input.value = '';
  input.focus();

  var diff = Math.abs(val - secretNumber);

  if (val === secretNumber) {
    /* ── CORRECT ANSWER ── */
    gameOver = true;
    document.getElementById('guessInput').disabled = true;
    triggerWin();

  } else if (val > secretNumber) {
    /* ── TOO HIGH ── */
    /* If within 5 of the answer, show a "so close!" message instead */
    var msgHigh = (diff <= 5) ? getRandom(closeMsgs) : getRandom(tooHighMsgs);
    setFeedback('feedbackBox', 'too-high', msgHigh[0], msgHigh[1]);
    addHistory(val, 'high');
    shakeCard();

  } else {
    /* ── TOO LOW ── */
    var msgLow = (diff <= 5) ? getRandom(closeMsgs) : getRandom(tooLowMsgs);
    setFeedback('feedbackBox', 'too-low', msgLow[0], msgLow[1]);
    addHistory(val, 'low');
    shakeCard();
  }
}

/* ================================================
   HINT BUTTON
   Cycles through 3 types of hints each call
================================================ */
function showHint() {
  if (gameOver) return;

  /* Build a pool of 3 hints */
  var hints = [];

  /* Hint 1 — even or odd */
  hints.push(
    secretNumber % 2 === 0
      ? "It's an EVEN number 💛 (like 2, 4, 6...)"
      : "It's an ODD number 💜 (like 1, 3, 5...)"
  );

  /* Hint 2 — which 25-number bucket it's in */
  if      (secretNumber <= 25) hints.push("It's in the range 1–25 🔵");
  else if (secretNumber <= 50) hints.push("It's in the range 26–50 🟢");
  else if (secretNumber <= 75) hints.push("It's in the range 51–75 🟡");
  else                         hints.push("It's in the range 76–100 🔴");

  /* Hint 3 — divisibility clue */
  if      (secretNumber % 5 === 0) hints.push("Psst... it's divisible by 5! 🤫✨");
  else if (secretNumber % 3 === 0) hints.push("Psst... it's divisible by 3! 🤫✨");
  else                             hints.push("It's not divisible by 5 or 3, bestie 😇");

  /* Cycle through hints based on attempt count so they don't repeat immediately */
  var hintIndex = attempts % hints.length;
  setFeedback('feedbackBox', 'hint-show', '🔍', '🎀 Hint: ' + hints[hintIndex]);
}

/* ================================================
   RESTART GAME
   Called by both the New Game button and Play Again
================================================ */
function restartGame() {
  document.getElementById('winOverlay').style.display = 'none';
  initGame();
}

/* Close the win overlay by clicking the backdrop */
function closeWinOverlay() {
  document.getElementById('winOverlay').style.display = 'none';
}

/* ================================================
   WIN SEQUENCE
   Shows confetti + win overlay with a message
   that changes based on how many attempts it took
================================================ */
function triggerWin() {
  var winTitle, winSub;

  if (attempts === 1) {
    winTitle = "ARE YOU PSYCHIC?! 🔮";
    winSub   = "First try?! I'm shook. That's insane bestie!! 🤯🌟";
  } else if (attempts <= 4) {
    winTitle = "GENIUS ALERT!! 🧠✨";
    winSub   = "Only " + attempts + " tries?! You're literally a legend 👑🎉";
  } else if (attempts <= 8) {
    winTitle = "You got it!! 🎉🐻";
    winSub   = attempts + " tries! Not bad at all, cutie~ 💖";
  } else if (attempts <= 15) {
    winTitle = "Finally!! 😂💕";
    winSub   = attempts + " tries... but hey, you made it! That counts 🌈";
  } else {
    winTitle = "NEVER GIVE UP! 💪";
    winSub   = attempts + " tries omg 😭 The journey matters more than the destination lol 🐌💖";
  }

  /* Update win card content */
  document.getElementById('winTitle').textContent = winTitle;
  document.getElementById('winSub').textContent   = winSub;

  /* Show "correct!" in feedback box */
  setFeedback('feedbackBox', 'correct', '🎉', 'YESSS!! ' + secretNumber + ' was the answer!! 🐻✨');

  /* Fire confetti! */
  launchConfetti();

  /* Show win overlay after a short delay so confetti starts first */
  setTimeout(function () {
    document.getElementById('winOverlay').style.display = 'flex';
  }, 600);
}

/* ================================================
   CONFETTI LAUNCHER
   Creates emoji pieces + coloured rectangles
   that fall from top to bottom
================================================ */
function launchConfetti() {
  var container = document.getElementById('confettiContainer');
  container.innerHTML = ''; /* clear any previous confetti */

  var colors = ['#ff8fab','#c9b8ff','#a8d8ff','#a8f0d8','#ffe08a','#ffcba4','#ff6eb4','#b0e0ff'];
  var shapes = ['🌸','✨','💖','🎀','⭐','💫','🌈','🍭'];

  /* ── Emoji burst (30 pieces) ── */
  for (var i = 0; i < 30; i++) {
    (function (idx) {
      var piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.textContent = shapes[idx % shapes.length];
      piece.style.cssText = [
        'background: none',
        'left: '               + (5 + Math.random() * 90) + '%',
        'font-size: '          + (1 + Math.random() * 1.5) + 'rem',
        'width: auto',
        'height: auto',
        'animation-duration: ' + (1.5 + Math.random() * 2)  + 's',
        'animation-delay: '    + (Math.random() * 0.8)       + 's'
      ].join(';');
      container.appendChild(piece);
    })(i);
  }

  /* ── Coloured rectangle pieces (50 pieces) ── */
  for (var j = 0; j < 50; j++) {
    (function () {
      var piece = document.createElement('div');
      piece.className = 'confetti-piece';
      var size = 6 + Math.random() * 8;
      piece.style.cssText = [
        'left: '               + (Math.random() * 100) + '%',
        'width: '              + size + 'px',
        'height: '             + (size * 0.4) + 'px',
        'background: '         + colors[Math.floor(Math.random() * colors.length)],
        'border-radius: '      + (Math.random() > 0.5 ? '50%' : '2px'),
        'animation-duration: ' + (2 + Math.random() * 2.5) + 's',
        'animation-delay: '    + (Math.random() * 1) + 's'
      ].join(';');
      container.appendChild(piece);
    })();
  }

  /* Auto-remove confetti after 6 seconds to keep the DOM clean */
  setTimeout(function () {
    container.innerHTML = '';
  }, 6000);
}

/* ================================================
   HELPERS
================================================ */

/* Update the "Tries: N 🧠" badge and play a pop animation */
function updateBadge() {
  var badge = document.getElementById('attemptsBadge');
  badge.textContent = 'Tries: ' + attempts + ' 🧠';
  /* Remove then re-add class to restart the CSS animation */
  badge.classList.remove('pop');
  void badge.offsetWidth; /* force reflow */
  badge.classList.add('pop');
}

/* Set the feedback box: state class, emoji, and message text */
function setFeedback(boxId, stateClass, emoji, text) {
  var box     = document.getElementById(boxId);
  var emojiEl = document.getElementById('feedbackEmoji');
  var textEl  = document.getElementById('feedbackText');

  /* Apply state class (too-high / too-low / correct / hint-show / '') */
  box.className = 'feedback-box' + (stateClass ? ' ' + stateClass : '');

  /* Update content */
  emojiEl.textContent = emoji;
  textEl.textContent  = text;

  /* Force animation restart by removing then re-applying */
  emojiEl.style.animation = 'none';
  textEl.style.animation  = 'none';
  void emojiEl.offsetWidth; /* reflow */
  void textEl.offsetWidth;
  emojiEl.style.animation = '';
  textEl.style.animation  = '';
}

/* Reset feedback to the default "start guessing" message */
function clearFeedback() {
  setFeedback('feedbackBox', '', '🎮', "Enter your first guess and let's gooo! ✨");
}

/* Shake the card — called on wrong or invalid guesses */
function shakeCard() {
  var card = document.getElementById('card');
  card.classList.remove('shake');
  void card.offsetWidth; /* force reflow so animation restarts */
  card.classList.add('shake');
  /* Remove the class after animation ends so it can be re-triggered */
  setTimeout(function () {
    card.classList.remove('shake');
  }, 500);
}

/* Add a guess to the visual history strip at the bottom of the card */
function addHistory(val, direction) {
  guessHistory.push({ val: val, direction: direction });

  var strip = document.getElementById('historyStrip');
  var pill  = document.createElement('span');
  pill.className   = 'history-pill ' + direction;
  /* ↑ = too high (red), ↓ = too low (blue) */
  pill.textContent = val + (direction === 'high' ? ' ↑' : ' ↓');
  strip.appendChild(pill);
}

/* Clear all history pills */
function clearHistory() {
  document.getElementById('historyStrip').innerHTML = '';
}

/* ================================================
   KEYBOARD: press Enter to submit a guess
================================================ */
document.getElementById('guessInput').addEventListener('keydown', function (e) {
  if (e.key === 'Enter') submitGuess();
});

/* ================================================
   START THE GAME on page load
================================================ */
initGame();
