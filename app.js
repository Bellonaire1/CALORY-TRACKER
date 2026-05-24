/* ============================================
   CaloriQ — Application Logic
   ============================================ */

(function () {
  'use strict';

  // ── Constants ──
  const STORAGE_KEYS = {
    ENTRIES: 'caloriq_entries',
    GOAL: 'caloriq_goal',
  };
  const DEFAULT_GOAL = 2000;
  const CIRCUMFERENCE = 2 * Math.PI * 85; // ~534.07

  // ── State ──
  let currentDate = getTodayStr();
  let activeFilter = 'all';

  // ── DOM References ──
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {
    form: $('#add-form'),
    inputName: $('#input-name'),
    inputCalories: $('#input-calories'),
    inputCategory: $('#input-category'),
    entriesList: $('#entries-list'),
    emptyState: $('#empty-state'),
    progressConsumed: $('#progress-consumed'),
    progressGoal: $('#progress-goal'),
    progressRingFill: $('#progress-ring-fill'),
    statRemaining: $('#stat-remaining'),
    statMeals: $('#stat-meals'),
    statAvg: $('#stat-avg'),
    dateLabel: $('#date-label'),
    dateFull: $('#date-full'),
    btnPrevDay: $('#btn-prev-day'),
    btnNextDay: $('#btn-next-day'),
    btnSetGoal: $('#btn-set-goal'),
    btnClearToday: $('#btn-clear-today'),
    modalOverlay: $('#modal-overlay'),
    goalModal: $('#goal-modal'),
    inputGoal: $('#input-goal'),
    btnCloseModal: $('#btn-close-modal'),
    btnSaveGoal: $('#btn-save-goal'),
    confirmOverlay: $('#confirm-overlay'),
    btnCloseConfirm: $('#btn-close-confirm'),
    btnCancelClear: $('#btn-cancel-clear'),
    btnConfirmClear: $('#btn-confirm-clear'),
    chartContainer: $('#chart-container'),
    toastContainer: $('#toast-container'),
    filterBtns: $$('.filter-btn'),
    presetBtns: $$('.preset-btn'),
  };

  // ── Init ──
  function init() {
    injectSVGGradient();
    bindEvents();
    render();
  }

  // ── SVG Gradient Injection (for the progress ring) ──
  function injectSVGGradient() {
    const svg = document.querySelector('.progress-ring');
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');

    // Accent gradient
    const grad = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    grad.setAttribute('id', 'gradient');
    grad.setAttribute('x1', '0%');
    grad.setAttribute('y1', '0%');
    grad.setAttribute('x2', '100%');
    grad.setAttribute('y2', '100%');
    const stop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stop1.setAttribute('offset', '0%');
    stop1.setAttribute('stop-color', '#7c5cfc');
    const stop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stop2.setAttribute('offset', '50%');
    stop2.setAttribute('stop-color', '#b06cef');
    const stop3 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    stop3.setAttribute('offset', '100%');
    stop3.setAttribute('stop-color', '#e86cad');
    grad.appendChild(stop1);
    grad.appendChild(stop2);
    grad.appendChild(stop3);

    // Danger gradient
    const gradDanger = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    gradDanger.setAttribute('id', 'gradient-danger');
    gradDanger.setAttribute('x1', '0%');
    gradDanger.setAttribute('y1', '0%');
    gradDanger.setAttribute('x2', '100%');
    gradDanger.setAttribute('y2', '100%');
    const dStop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    dStop1.setAttribute('offset', '0%');
    dStop1.setAttribute('stop-color', '#f87171');
    const dStop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
    dStop2.setAttribute('offset', '100%');
    dStop2.setAttribute('stop-color', '#ef4444');
    gradDanger.appendChild(dStop1);
    gradDanger.appendChild(dStop2);

    defs.appendChild(grad);
    defs.appendChild(gradDanger);
    svg.insertBefore(defs, svg.firstChild);
  }

  // ── Event Bindings ──
  function bindEvents() {
    // Add entry
    dom.form.addEventListener('submit', handleAddEntry);

    // Date navigation
    dom.btnPrevDay.addEventListener('click', () => navigateDate(-1));
    dom.btnNextDay.addEventListener('click', () => navigateDate(1));

    // Goal modal
    dom.btnSetGoal.addEventListener('click', openGoalModal);
    dom.btnCloseModal.addEventListener('click', closeGoalModal);
    dom.modalOverlay.addEventListener('click', (e) => {
      if (e.target === dom.modalOverlay) closeGoalModal();
    });
    dom.btnSaveGoal.addEventListener('click', handleSaveGoal);

    // Preset buttons
    dom.presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        dom.presetBtns.forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        dom.inputGoal.value = btn.dataset.goal;
      });
    });

    // Clear entries
    dom.btnClearToday.addEventListener('click', openConfirmModal);
    dom.btnCloseConfirm.addEventListener('click', closeConfirmModal);
    dom.btnCancelClear.addEventListener('click', closeConfirmModal);
    dom.confirmOverlay.addEventListener('click', (e) => {
      if (e.target === dom.confirmOverlay) closeConfirmModal();
    });
    dom.btnConfirmClear.addEventListener('click', handleClearEntries);

    // Filter buttons
    dom.filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        dom.filterBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeFilter = btn.dataset.filter;
        renderEntries();
      });
    });

    // Keyboard: Escape closes modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeGoalModal();
        closeConfirmModal();
      }
    });
  }

  // ── Render Everything ──
  function render() {
    renderDate();
    renderDashboard();
    renderEntries();
    renderChart();
  }

  // ── Date Helpers ──
  function getTodayStr() {
    return formatDateStr(new Date());
  }

  function formatDateStr(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDateStr(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function navigateDate(offset) {
    const d = parseDateStr(currentDate);
    d.setDate(d.getDate() + offset);
    // Don't go into the future
    if (d > new Date()) return;
    currentDate = formatDateStr(d);
    activeFilter = 'all';
    dom.filterBtns.forEach((b) => b.classList.remove('active'));
    dom.filterBtns[0].classList.add('active');
    render();
  }

  function renderDate() {
    const today = getTodayStr();
    const yesterday = formatDateStr((() => { const d = new Date(); d.setDate(d.getDate() - 1); return d; })());

    if (currentDate === today) {
      dom.dateLabel.textContent = 'Today';
    } else if (currentDate === yesterday) {
      dom.dateLabel.textContent = 'Yesterday';
    } else {
      dom.dateLabel.textContent = '';
    }

    const d = parseDateStr(currentDate);
    dom.dateFull.textContent = d.toLocaleDateString('en-US', {
      weekday: currentDate === today || currentDate === yesterday ? undefined : 'short',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    // Disable next button if today
    dom.btnNextDay.disabled = currentDate === today;
    dom.btnNextDay.style.opacity = currentDate === today ? '0.3' : '1';

    // Update section titles
    const title = currentDate === today ? "Today's Log" : (currentDate === yesterday ? "Yesterday's Log" : `Log for ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`);
    const h2 = document.querySelector('.entries-header h2');
    if (h2) h2.textContent = title;

    // Show/hide form for today only
    const addSection = document.querySelector('.add-section');
    if (currentDate !== today) {
      addSection.style.display = 'none';
    } else {
      addSection.style.display = 'block';
    }
  }

  // ── Storage Helpers ──
  function getEntries() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.ENTRIES)) || {};
    } catch {
      return {};
    }
  }

  function saveEntries(allEntries) {
    localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(allEntries));
  }

  function getEntriesForDate(dateStr) {
    const all = getEntries();
    return all[dateStr] || [];
  }

  function setEntriesForDate(dateStr, entries) {
    const all = getEntries();
    if (entries.length === 0) {
      delete all[dateStr];
    } else {
      all[dateStr] = entries;
    }
    saveEntries(all);
  }

  function getGoal() {
    return parseInt(localStorage.getItem(STORAGE_KEYS.GOAL), 10) || DEFAULT_GOAL;
  }

  function setGoal(val) {
    localStorage.setItem(STORAGE_KEYS.GOAL, val);
  }

  // ── Dashboard ──
  function renderDashboard() {
    const entries = getEntriesForDate(currentDate);
    const goal = getGoal();
    const consumed = entries.reduce((s, e) => s + e.calories, 0);
    const remaining = Math.max(0, goal - consumed);
    const count = entries.length;
    const avg = count > 0 ? Math.round(consumed / count) : 0;

    // Animate numbers
    animateNumber(dom.progressConsumed, consumed);
    dom.progressGoal.textContent = goal.toLocaleString();
    animateNumber(dom.statRemaining, remaining);
    dom.statMeals.textContent = count;
    animateNumber(dom.statAvg, avg);

    // Progress ring
    const pct = Math.min(consumed / goal, 1);
    const offset = CIRCUMFERENCE - pct * CIRCUMFERENCE;
    dom.progressRingFill.style.strokeDasharray = CIRCUMFERENCE;
    dom.progressRingFill.style.strokeDashoffset = offset;

    if (consumed > goal) {
      dom.progressRingFill.classList.add('over-goal');
      dom.progressRingFill.style.strokeDashoffset = 0;
    } else {
      dom.progressRingFill.classList.remove('over-goal');
    }

    // Remaining card color
    if (consumed > goal) {
      dom.statRemaining.style.color = 'var(--danger)';
      dom.statRemaining.textContent = `+${(consumed - goal).toLocaleString()}`;
    } else {
      dom.statRemaining.style.color = '';
    }
  }

  function animateNumber(el, target) {
    const current = parseInt(el.textContent.replace(/[^0-9]/g, ''), 10) || 0;
    if (current === target) {
      el.textContent = target.toLocaleString();
      return;
    }
    const duration = 500;
    const startTime = performance.now();
    const diff = target - current;

    function step(ts) {
      const elapsed = ts - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(current + diff * eased);
      el.textContent = value.toLocaleString();
      if (progress < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
  }

  // ── Entries ──
  function renderEntries() {
    const entries = getEntriesForDate(currentDate);
    const filtered =
      activeFilter === 'all'
        ? entries
        : entries.filter((e) => e.category === activeFilter);

    dom.entriesList.innerHTML = '';

    if (filtered.length === 0) {
      dom.emptyState.classList.add('visible');
    } else {
      dom.emptyState.classList.remove('visible');
      filtered.forEach((entry, i) => {
        const el = createEntryElement(entry, i);
        el.style.animationDelay = `${i * 0.05}s`;
        dom.entriesList.appendChild(el);
      });
    }
  }

  function createEntryElement(entry) {
    const div = document.createElement('div');
    div.classList.add('entry-item');
    div.dataset.id = entry.id;

    const categoryLabels = {
      breakfast: '🌅 Breakfast',
      lunch: '☀️ Lunch',
      dinner: '🌙 Dinner',
      snack: '🍿 Snack',
      drink: '🥤 Drink',
    };

    const time = new Date(entry.timestamp).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    div.innerHTML = `
      <div class="entry-category-dot" data-cat="${entry.category}"></div>
      <div class="entry-info">
        <div class="entry-name">${escapeHTML(entry.name)}</div>
        <div class="entry-meta">
          <span>${categoryLabels[entry.category] || entry.category}</span>
          <span>·</span>
          <span>${time}</span>
        </div>
      </div>
      <div class="entry-calories">${entry.calories.toLocaleString()} <span>kcal</span></div>
      <button class="entry-delete" aria-label="Delete entry" data-id="${entry.id}">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    `;

    div.querySelector('.entry-delete').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteEntry(entry.id, div);
    });

    return div;
  }

  function handleAddEntry(e) {
    e.preventDefault();

    const name = dom.inputName.value.trim();
    const calories = parseInt(dom.inputCalories.value, 10);
    const category = dom.inputCategory.value;

    if (!name || isNaN(calories) || calories < 1) {
      showToast('Please fill in all fields correctly.', 'error');
      return;
    }

    const entry = {
      id: generateId(),
      name,
      calories,
      category,
      timestamp: Date.now(),
    };

    const entries = getEntriesForDate(currentDate);
    entries.push(entry);
    setEntriesForDate(currentDate, entries);

    // Reset form
    dom.inputName.value = '';
    dom.inputCalories.value = '';
    dom.inputName.focus();

    showToast(`Added "${name}" — ${calories} kcal`, 'success');
    render();
  }

  function deleteEntry(id, element) {
    element.classList.add('removing');
    setTimeout(() => {
      const entries = getEntriesForDate(currentDate).filter((e) => e.id !== id);
      setEntriesForDate(currentDate, entries);
      render();
    }, 350);
  }

  // ── Chart (Last 7 days) ──
  function renderChart() {
    const goal = getGoal();
    const days = [];
    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = formatDateStr(d);
      const entries = getEntriesForDate(dateStr);
      const total = entries.reduce((s, e) => s + e.calories, 0);
      days.push({
        label: dayLabels[d.getDay()],
        total,
        dateStr,
        isToday: i === 0,
      });
    }

    const maxVal = Math.max(goal, ...days.map((d) => d.total)) || 1;

    dom.chartContainer.innerHTML = '';

    days.forEach((day) => {
      const wrapper = document.createElement('div');
      wrapper.classList.add('chart-bar-wrapper');
      if (day.isToday) wrapper.classList.add('today');

      const heightPct = (day.total / maxVal) * 100;

      wrapper.innerHTML = `
        <div class="chart-bar-value">${day.total > 0 ? day.total : ''}</div>
        <div class="chart-bar-track">
          <div class="chart-bar ${day.total > goal ? 'over-goal' : ''}" style="height: 0%"></div>
        </div>
        <div class="chart-bar-label">${day.label}</div>
      `;

      dom.chartContainer.appendChild(wrapper);

      // Animate bar height
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          wrapper.querySelector('.chart-bar').style.height = `${Math.max(heightPct, 1.5)}%`;
        });
      });
    });
  }

  // ── Goal Modal ──
  function openGoalModal() {
    dom.inputGoal.value = getGoal();
    dom.presetBtns.forEach((b) => {
      b.classList.toggle('selected', parseInt(b.dataset.goal) === getGoal());
    });
    dom.modalOverlay.classList.add('active');
  }

  function closeGoalModal() {
    dom.modalOverlay.classList.remove('active');
  }

  function handleSaveGoal() {
    const val = parseInt(dom.inputGoal.value, 10);
    if (isNaN(val) || val < 500 || val > 10000) {
      showToast('Goal must be between 500 and 10,000 kcal.', 'error');
      return;
    }
    setGoal(val);
    closeGoalModal();
    showToast(`Daily goal set to ${val.toLocaleString()} kcal`, 'success');
    render();
  }

  // ── Confirm Clear Modal ──
  function openConfirmModal() {
    const entries = getEntriesForDate(currentDate);
    if (entries.length === 0) {
      showToast('No entries to clear.', 'info');
      return;
    }
    dom.confirmOverlay.classList.add('active');
  }

  function closeConfirmModal() {
    dom.confirmOverlay.classList.remove('active');
  }

  function handleClearEntries() {
    setEntriesForDate(currentDate, []);
    closeConfirmModal();
    showToast('All entries cleared.', 'success');
    render();
  }

  // ── Toast Notifications ──
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.classList.add('toast', `toast-${type}`);
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('leaving');
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }

  // ── Utilities ──
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ── Boot ──
  document.addEventListener('DOMContentLoaded', init);
})();
