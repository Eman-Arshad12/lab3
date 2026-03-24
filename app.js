// Task Manager JS (accessible, keyboard friendly, localStorage persistence)
(() => {
  const STORAGE_KEY = 'tasks-v1';
  const FILTER_KEY = 'tasks-filter-v1';
  const THEME_KEY = 'tasks-theme-v1';
  const themeToggle = document.getElementById('themeToggle');
  const taskForm = document.getElementById('taskForm');
  const taskInput = document.getElementById('taskInput');
  const taskList = document.getElementById('taskList');
  const countEl = document.getElementById('count');
  const announcer = document.getElementById('announcer');
  const filterBtns = Array.from(document.querySelectorAll('.filter-btn'));

  let currentFilter = 'all';

  let tasks = [];

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      tasks = raw ? JSON.parse(raw) : [];
    } catch (e) {
      tasks = [];
      console.error('Failed to parse tasks from storage', e);
    }
    // load filter state if present
    try {
      const f = localStorage.getItem(FILTER_KEY);
      if (f) currentFilter = f;
    } catch (e) {/* ignore */}
  }

  function announce(msg) {
    if (!announcer) return;
    announcer.textContent = msg;
  }

  // Theme handling
  function applyTheme(theme) {
    if (!theme) return;
    try {
      document.documentElement.setAttribute('data-theme', theme);
    } catch (e) {}
    if (themeToggle) {
      const isLight = theme === 'light';
      themeToggle.setAttribute('aria-pressed', isLight ? 'true' : 'false');
      themeToggle.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
    }
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
  }

  function getStoredOrPreferredTheme() {
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (stored) return stored;
    } catch (e) {}
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) return 'light';
    return 'dark';
  }

  function updateCount() {
    const total = tasks.length;
    const remaining = tasks.filter(t => !t.completed).length;
    countEl.textContent = `${remaining} of ${total} task${total===1? '':'s'} remaining`;
  }

  function createTaskNode(task) {
    const li = document.createElement('li');
    li.className = 'task-item';
    li.dataset.id = task.id;

    const left = document.createElement('div');
    left.className = 'task-left';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = !!task.completed;
    checkbox.setAttribute('aria-label', task.completed ? `Mark '${task.text}' as incomplete` : `Mark '${task.text}' as complete`);
    checkbox.addEventListener('change', () => toggleCompleted(task.id));

    const text = document.createElement('div');
    text.className = 'task-text' + (task.completed ? ' completed' : '');
    text.textContent = task.text;
    text.tabIndex = 0;
    text.setAttribute('role','button');
    text.setAttribute('aria-pressed', task.completed ? 'true' : 'false');
    text.title = 'Toggle completion (press Space/Enter)';
    // allow keyboard toggle when focusing the text
    text.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        toggleCompleted(task.id);
      }
    });

    left.appendChild(checkbox);
    left.appendChild(text);

    const controls = document.createElement('div');
    controls.className = 'controls';

    const del = document.createElement('button');
    del.className = 'icon-btn';
    del.type = 'button';
    del.setAttribute('aria-label', `Delete ${task.text}`);
    del.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M3 6h18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 6v12a2 2 0 002 2h4a2 2 0 002-2V6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 11v5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 11v5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    del.addEventListener('click', () => removeTask(task.id));

    controls.appendChild(del);

    li.appendChild(left);
    li.appendChild(controls);

    return li;
  }

  function render() {
    // Clear and re-render list
    taskList.innerHTML = '';
    const visible = tasks.filter(t => {
      if (currentFilter === 'active') return !t.completed;
      if (currentFilter === 'completed') return !!t.completed;
      return true; // all
    });

    if (visible.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'small';
      if (tasks.length === 0) empty.textContent = 'No tasks yet — add your first task above.';
      else empty.textContent = 'No tasks in this view.';
      taskList.appendChild(empty);
    } else {
      visible.forEach(task => taskList.appendChild(createTaskNode(task)));
    }
    // update filter button states
    filterBtns.forEach(b => b.setAttribute('aria-pressed', b.dataset.filter === currentFilter ? 'true' : 'false'));
    updateCount();
  }

  function addTask(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) {
      return false; // signal validation failure
    }
    const task = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2,6),
      text: trimmed,
      completed: false,
      createdAt: Date.now()
    };
    tasks.unshift(task);
    save();
    render();
    announce(`Added task: ${trimmed}`);
    return true;
  }

  function removeTask(id) {
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return;
    const removed = tasks.splice(idx,1)[0];
    save();
    render();
    announce(`Deleted task: ${removed.text}`);
  }

  function toggleCompleted(id) {
    const t = tasks.find(x => x.id === id);
    if (!t) return;
    t.completed = !t.completed;
    save();
    render();
    announce(`${t.completed ? 'Completed' : 'Marked incomplete'}: ${t.text}`);
  }

  // Event wiring
  if (taskForm) {
    const inputError = document.getElementById('inputError');

    function showInputError(msg) {
      if (inputError) inputError.textContent = msg;
      if (taskInput) {
        taskInput.classList.add('invalid');
        taskInput.setAttribute('aria-invalid', 'true');
      }
      announce(msg);
    }

    function clearInputError() {
      if (inputError) inputError.textContent = '';
      if (taskInput) {
        taskInput.classList.remove('invalid');
        taskInput.removeAttribute('aria-invalid');
      }
    }

    taskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      clearInputError();
      const success = addTask(taskInput.value);
      if (!success) {
        showInputError('Please enter a task.');
        taskInput.focus();
        return;
      }
      taskInput.value = '';
      taskInput.focus();
    });

    // clear validation state as user types
    taskInput.addEventListener('input', () => {
      if (taskInput.value.trim()) clearInputError();
    });

  }

  // Filter button wiring
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || getStoredOrPreferredTheme();
      applyTheme(current === 'light' ? 'dark' : 'light');
      announce(`Theme: ${document.documentElement.getAttribute('data-theme')}`);
    });
  }
  function setFilter(f) {
    if (!['all','active','completed'].includes(f)) return;
    currentFilter = f;
    try { localStorage.setItem(FILTER_KEY, currentFilter); } catch(e){}
    render();
    announce(`Filter: ${f}`);
  }

  filterBtns.forEach(b => {
    b.addEventListener('click', () => setFilter(b.dataset.filter));
  });

  // Init
  // apply theme first so initial paint is correct
  applyTheme(getStoredOrPreferredTheme());
  load();
  render();
})();
