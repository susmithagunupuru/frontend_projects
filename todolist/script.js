/* ================================================
   My Cute Productivity Hub 💖✨ — JavaScript
   ================================================ */

/* ===== STATE ===== */
let tasks = JSON.parse(localStorage.getItem('cuteTasks') || '[]');
let filter = 'all';         // current filter: 'all' | 'pending' | 'completed'
let dragSrcId = null;       // id of the task being dragged

/* ===== FLOATING EMOJIS ===== */
const emojiList = ['🐰','🌸','✨','💖','🦋','🌈','🍭','💫','🌺','🐣'];
const floatContainer = document.getElementById('floaties');

function spawnFloaty() {
  const el = document.createElement('div');
  el.className = 'floaty';
  el.textContent = emojiList[Math.floor(Math.random() * emojiList.length)];
  el.style.left              = Math.random() * 100 + 'vw';
  el.style.animationDuration = (8 + Math.random() * 12) + 's';
  el.style.animationDelay    = (Math.random() * 2) + 's';
  el.style.fontSize          = (1.2 + Math.random() * 1.4) + 'rem';
  floatContainer.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}
// Spawn a floaty every 2.2s, and kick off a few immediately on load
setInterval(spawnFloaty, 2200);
for (let i = 0; i < 5; i++) setTimeout(spawnFloaty, i * 600);

/* ===== PERSIST TO localStorage ===== */
function save() {
  localStorage.setItem('cuteTasks', JSON.stringify(tasks));
}

/* ===== DARK / LIGHT MODE ===== */
// Apply saved theme on page load
const savedTheme = localStorage.getItem('cuteTheme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);
updateThemeBtn();

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next    = current === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('cuteTheme', next);
  updateThemeBtn();
}

function updateThemeBtn() {
  const t = document.documentElement.getAttribute('data-theme');
  document.getElementById('themeBtn').textContent =
    t === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
}

/* ===== ADD TASK ===== */
function addTask() {
  const title = document.getElementById('taskInput').value.trim();
  if (!title) { showToast("✏️ Write something first, silly! 😜"); return; }

  const priority = document.getElementById('prioritySelect').value;
  const dueDate  = document.getElementById('dueDateInput').value;

  // Prepend so newest appears at top
  tasks.unshift({ id: Date.now(), title, priority, dueDate, completed: false });
  save();
  renderTasks();

  // Reset inputs
  document.getElementById('taskInput').value  = '';
  document.getElementById('dueDateInput').value = '';

  showToast("Task added! You got this 💖");
}

// Allow pressing Enter inside the task input to add
document.getElementById('taskInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') addTask();
});

/* ===== TOGGLE COMPLETE ===== */
function toggleComplete(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  task.completed = !task.completed;
  save();
  renderTasks();

  if (task.completed) {
    confettiBurst();
    showToast("You did it! 🎉🐻");
  } else {
    showToast("Back to work! 💪");
  }
}

/* ===== DELETE TASK ===== */
function deleteTask(id) {
  const el = document.querySelector(`[data-id="${id}"]`);
  if (el) {
    // Play slide-out animation, then remove from array
    el.classList.add('removing');
    el.addEventListener('animationend', () => {
      tasks = tasks.filter(t => t.id !== id);
      save();
      renderTasks();
    }, { once: true });
  }
  showToast("Task removed! 🗑️");
}

/* ===== INLINE EDIT ===== */
function startEdit(id) {
  const task    = tasks.find(t => t.id === id);
  if (!task) return;

  const titleEl = document.querySelector(`[data-id="${id}"] .task-title`);
  const inp     = document.createElement('input');
  inp.className = 'task-edit-input';
  inp.value     = task.title;
  titleEl.replaceWith(inp);
  inp.focus();

  function finishEdit(e) {
    // Only commit on Enter or blur; cancel on Escape
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== 'Escape') return;
    const newTitle = inp.value.trim();
    if (newTitle && e.key !== 'Escape') { task.title = newTitle; save(); }
    renderTasks();
  }
  inp.addEventListener('blur',    finishEdit);
  inp.addEventListener('keydown', finishEdit);
}

/* ===== CLEAR ALL ===== */
function clearAll() {
  if (!tasks.length) { showToast("Nothing to clear! ✨"); return; }
  if (confirm("Delete ALL tasks? 😱")) {
    tasks = [];
    save();
    renderTasks();
    showToast("All cleared! Fresh start 🌸");
  }
}

/* ===== FILTER ===== */
function setFilter(f) {
  filter = f;
  // Update active button styles
  document.querySelectorAll('.filter-btn').forEach(btn =>
    btn.classList.toggle('active', btn.dataset.filter === f)
  );
  renderTasks();
}

/* ===== SORT ===== */
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

function getSorted(arr) {
  const mode = document.getElementById('sortSelect').value;
  const copy = [...arr];

  if (mode === 'date') {
    return copy.sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;   // tasks without date go last
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
  }
  if (mode === 'priority') {
    return copy.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  }
  return copy; // 'default' — respect insertion order
}

/* ===== RENDER TASK LIST ===== */
function renderTasks() {
  const search  = document.getElementById('searchInput').value.toLowerCase();

  // 1. Apply filter
  let visible = tasks.filter(t => {
    if (filter === 'completed' && !t.completed) return false;
    if (filter === 'pending'   &&  t.completed) return false;
    if (search && !t.title.toLowerCase().includes(search)) return false;
    return true;
  });

  // 2. Apply sort
  visible = getSorted(visible);

  // 3. Update stats / progress
  updateStats();

  const list = document.getElementById('taskList');

  // 4. Empty state
  if (!visible.length) {
    list.innerHTML = `
      <div class="empty-state">
        <span class="big-emoji">🐰</span>
        No tasks yet! Add something cute ✨
      </div>`;
    return;
  }

  // 5. Render task cards
  const today = new Date().toISOString().split('T')[0];

  list.innerHTML = visible.map(t => {
    const overdue         = t.dueDate && t.dueDate < today && !t.completed;
    const dueTxt          = t.dueDate ? `⏰ ${formatDate(t.dueDate)}` : '';
    const priorityEmoji   = { low: '🌿', medium: '🌼', high: '🔥' }[t.priority];
    const priorityLabel   = capitalize(t.priority);

    return `
      <div class="task-item priority-${t.priority} ${t.completed ? 'completed' : ''}"
           data-id="${t.id}"
           draggable="true"
           ondragstart="dragStart(event, ${t.id})"
           ondragover="dragOver(event)"
           ondrop="dropTask(event, ${t.id})"
           ondragleave="dragLeave(event)"
      >
        <!-- Checkbox -->
        <div class="task-check ${t.completed ? 'checked' : ''}" onclick="toggleComplete(${t.id})">
          <span class="check-icon">✓</span>
        </div>

        <!-- Body -->
        <div class="task-body">
          <span class="task-title">${escapeHTML(t.title)}</span>
          <div class="task-meta">
            <span class="priority-tag ${t.priority}">${priorityEmoji} ${priorityLabel}</span>
            ${dueTxt
              ? `<span class="due-date ${overdue ? 'overdue' : ''}">${dueTxt}${overdue ? ' ⚠️' : ''}</span>`
              : ''}
          </div>
        </div>

        <!-- Action buttons -->
        <div class="task-actions">
          <button class="icon-btn edit"   onclick="startEdit(${t.id})"  title="Edit">✏️</button>
          <button class="icon-btn delete" onclick="deleteTask(${t.id})" title="Delete">🗑️</button>
        </div>
      </div>`;
  }).join('');
}

/* ===== UPDATE STATS & PROGRESS ===== */
function updateStats() {
  const total   = tasks.length;
  const done    = tasks.filter(t => t.completed).length;
  const pending = total - done;
  const pct     = total ? Math.round((done / total) * 100) : 0;

  document.getElementById('statTotal').textContent    = total;
  document.getElementById('statDone').textContent     = done;
  document.getElementById('statPending').textContent  = pending;
  document.getElementById('progressFill').style.width = pct + '%';
  document.getElementById('progressPct').textContent  = pct + '%';
}

/* ===== DRAG & DROP ===== */
function dragStart(e, id) {
  dragSrcId = id;
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function dragOver(e) {
  e.preventDefault();
  e.currentTarget.classList.add('drag-over');
}

function dragLeave(e) {
  e.currentTarget.classList.remove('drag-over');
}

function dropTask(e, targetId) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  if (dragSrcId === targetId) return; // dropped on self

  const srcIdx = tasks.findIndex(t => t.id === dragSrcId);
  const tgtIdx = tasks.findIndex(t => t.id === targetId);
  if (srcIdx < 0 || tgtIdx < 0) return;

  // Reorder: remove from src, insert at target
  const [moved] = tasks.splice(srcIdx, 1);
  tasks.splice(tgtIdx, 0, moved);
  save();
  renderTasks();

  // Clean up dragging class
  document.querySelectorAll('.task-item').forEach(el => el.classList.remove('dragging'));
}

/* ===== CONFETTI BURST ===== */
function confettiBurst() {
  const colors = ['#f9a8d4','#c4b5fd','#7dd3fc','#86efac','#fde68a','#fca5a5'];
  const cx = window.innerWidth  / 2;
  const cy = window.innerHeight / 2;

  for (let i = 0; i < 24; i++) {
    const el       = document.createElement('div');
    el.className   = 'confetti-piece';
    el.style.left  = cx + (Math.random() - 0.5) * 180 + 'px';
    el.style.top   = cy + (Math.random() - 0.5) * 100 + 'px';
    el.style.background       = colors[i % colors.length];
    el.style.width  = el.style.height = (6 + Math.random() * 10) + 'px';
    el.style.borderRadius     = Math.random() > 0.5 ? '50%' : '3px';
    el.style.animationDelay   = (Math.random() * 0.4) + 's';
    document.body.appendChild(el);
    el.addEventListener('animationend', () => el.remove());
  }
}

/* ===== TOAST NOTIFICATION ===== */
let toastTimer;
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

/* ===== HELPER UTILITIES ===== */
// Prevent XSS in task titles
function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Capitalise first letter
function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// Format ISO date (YYYY-MM-DD) → DD/MM/YYYY
function formatDate(d) {
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

/* ===== INITIALISE ===== */
renderTasks();
