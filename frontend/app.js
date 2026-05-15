/* ============================================================
   TaskFlow — Frontend JavaScript
   ============================================================ */

const API = '';  // same origin (Express serves frontend)

/* ---------- STATE ---------- */
let currentUser = null;
let currentToken = null;
let currentProject = null;
let allProjectTasks = [];
let allMyTasks = [];

/* ============================================================
   AUTH
   ============================================================ */
function switchTab(tab) {
  document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
  document.getElementById('signup-form').classList.toggle('hidden', tab !== 'signup');
  document.getElementById('login-tab').classList.toggle('active', tab === 'login');
  document.getElementById('signup-tab').classList.toggle('active', tab === 'signup');
}

async function handleLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('login-btn');
  btn.disabled = true; btn.querySelector('span').textContent = 'Signing in…';
  clearError('login-error');
  try {
    const data = await apiPost('/api/auth/login', {
      email: document.getElementById('login-email').value,
      password: document.getElementById('login-password').value
    });
    onAuthSuccess(data.token, data.user);
  } catch (err) {
    showError('login-error', err.message);
  } finally {
    btn.disabled = false; btn.querySelector('span').textContent = 'Sign In';
  }
}

async function handleSignup(e) {
  e.preventDefault();
  const btn = document.getElementById('signup-btn');
  btn.disabled = true; btn.querySelector('span').textContent = 'Creating…';
  clearError('signup-error');
  try {
    const data = await apiPost('/api/auth/signup', {
      name: document.getElementById('signup-name').value,
      email: document.getElementById('signup-email').value,
      password: document.getElementById('signup-password').value,
      role: document.getElementById('signup-role').value
    });
    onAuthSuccess(data.token, data.user);
  } catch (err) {
    showError('signup-error', err.message);
  } finally {
    btn.disabled = false; btn.querySelector('span').textContent = 'Create Account';
  }
}

function onAuthSuccess(token, user) {
  currentToken = token;
  currentUser = user;
  localStorage.setItem('ttm_token', token);
  localStorage.setItem('ttm_user', JSON.stringify(user));
  showApp();
}

function logout() {
  currentToken = null; currentUser = null;
  localStorage.removeItem('ttm_token');
  localStorage.removeItem('ttm_user');
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('auth-screen').classList.remove('hidden');
  switchTab('login');
}

/* ============================================================
   APP INIT
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  const savedToken = localStorage.getItem('ttm_token');
  const savedUser = localStorage.getItem('ttm_user');
  if (savedToken && savedUser) {
    currentToken = savedToken;
    currentUser = JSON.parse(savedUser);
    showApp();
  }
});

function showApp() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  updateSidebar();
  navigateTo('dashboard');
}

function updateSidebar() {
  if (!currentUser) return;
  document.getElementById('sidebar-name').textContent = currentUser.name;
  const roleEl = document.getElementById('sidebar-role');
  roleEl.textContent = currentUser.role;
  roleEl.className = 'user-role-badge ' + currentUser.role;
  document.getElementById('sidebar-avatar').textContent = currentUser.name.charAt(0).toUpperCase();
}

/* ============================================================
   NAVIGATION
   ============================================================ */
function navigateTo(view, projectId = null) {
  // Hide all views
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const headerBtn = document.getElementById('header-action-btn');
  headerBtn.style.display = 'none';

  if (view === 'dashboard') {
    document.getElementById('view-dashboard').classList.remove('hidden');
    document.getElementById('nav-dashboard').classList.add('active');
    document.getElementById('page-title').textContent = 'Dashboard';
    loadDashboard();
  } else if (view === 'projects') {
    document.getElementById('view-projects').classList.remove('hidden');
    document.getElementById('nav-projects').classList.add('active');
    document.getElementById('page-title').textContent = 'Projects';
    headerBtn.textContent = '+ New Project';
    headerBtn.style.display = 'inline-flex';
    loadProjects();
  } else if (view === 'project-detail') {
    document.getElementById('view-project-detail').classList.remove('hidden');
    document.getElementById('nav-projects').classList.add('active');
    loadProjectDetail(projectId);
  } else if (view === 'tasks') {
    document.getElementById('view-tasks').classList.remove('hidden');
    document.getElementById('nav-tasks').classList.add('active');
    document.getElementById('page-title').textContent = 'My Tasks';
    loadMyTasks();
  }
}

function headerAction() {
  const title = document.getElementById('page-title').textContent;
  if (title === 'Projects') openModal('modal-create-project');
}

/* ============================================================
   DASHBOARD
   ============================================================ */
async function loadDashboard() {
  try {
    const data = await apiGet('/api/dashboard');

    // Stats
    document.getElementById('stat-projects').textContent = data.stats.total_projects;
    document.getElementById('stat-total-tasks').textContent = data.stats.my_tasks.total;
    document.getElementById('stat-inprogress').textContent = data.stats.my_tasks.in_progress;
    document.getElementById('stat-overdue').textContent = data.stats.overdue_count;

    // Overdue tasks
    const overdueEl = document.getElementById('overdue-list');
    if (data.overdue_tasks.length === 0) {
      overdueEl.innerHTML = '<div class="empty-state">No overdue tasks 🎉</div>';
    } else {
      overdueEl.innerHTML = data.overdue_tasks.map(t => `
        <div class="dash-task-item">
          <span class="badge badge-overdue">Overdue</span>
          <span style="flex:1;font-weight:600">${esc(t.title)}</span>
          <span style="font-size:0.75rem;color:var(--text-muted)">${esc(t.project_name)}</span>
          <span class="badge badge-${t.priority}">${t.priority}</span>
        </div>`).join('');
    }

    // Projects list
    const projEl = document.getElementById('dashboard-projects-list');
    if (data.projects.length === 0) {
      projEl.innerHTML = '<div class="empty-state">No projects yet</div>';
    } else {
      projEl.innerHTML = data.projects.map(p => {
        const pct = p.total_tasks > 0 ? Math.round((p.done_tasks / p.total_tasks) * 100) : 0;
        return `<div class="dash-project-item" onclick="navigateTo('project-detail','${p.id}')" style="cursor:pointer">
          <div class="dash-proj-name">${esc(p.name)} <span class="badge badge-${p.role}">${p.role}</span></div>
          <div class="dash-proj-bar"><div class="dash-proj-bar-fill" style="width:${pct}%"></div></div>
          <div class="dash-proj-stats">${p.done_tasks}/${p.total_tasks} tasks done &bull; ${pct}%</div>
        </div>`;
      }).join('');
    }

    // Recent tasks
    const recentEl = document.getElementById('recent-tasks-list');
    if (data.recent_tasks.length === 0) {
      recentEl.innerHTML = '<div class="empty-state">No recent activity</div>';
    } else {
      recentEl.innerHTML = `<table style="width:100%;border-collapse:collapse;font-size:0.83rem">
        <thead><tr style="color:var(--text-muted);border-bottom:1px solid var(--border)">
          <th style="text-align:left;padding:0.4rem 0.5rem;font-weight:600">Task</th>
          <th style="text-align:left;padding:0.4rem 0.5rem;font-weight:600">Project</th>
          <th style="text-align:left;padding:0.4rem 0.5rem;font-weight:600">Status</th>
          <th style="text-align:left;padding:0.4rem 0.5rem;font-weight:600">Assignee</th>
        </tr></thead>
        <tbody>${data.recent_tasks.map(t => `
          <tr style="border-bottom:1px solid var(--border)">
            <td style="padding:0.5rem">${esc(t.title)}</td>
            <td style="padding:0.5rem;color:var(--text-muted)">${esc(t.project_name)}</td>
            <td style="padding:0.5rem"><span class="badge badge-${t.status}">${t.status.replace('_',' ')}</span></td>
            <td style="padding:0.5rem;color:var(--text-muted)">${t.assigned_to_name ? esc(t.assigned_to_name) : '—'}</td>
          </tr>`).join('')}
        </tbody></table>`;
    }
  } catch (err) {
    showToast('Failed to load dashboard', 'error');
  }
}

/* ============================================================
   PROJECTS
   ============================================================ */
async function loadProjects() {
  document.getElementById('projects-grid').innerHTML = '<div class="loading-spinner">Loading projects…</div>';
  try {
    const projects = await apiGet('/api/projects');
    const grid = document.getElementById('projects-grid');
    if (projects.length === 0) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;padding:3rem">
        <p style="font-size:1.1rem;margin-bottom:0.5rem">No projects yet</p>
        <p style="font-size:0.85rem;color:var(--text-muted)">Create your first project to get started</p>
      </div>`;
      return;
    }
    grid.innerHTML = projects.map(p => {
      const total = parseInt(p.task_count) || 0;
      return `<div class="project-card" onclick="navigateTo('project-detail','${p.id}')">
        <div class="project-card-header">
          <span class="project-name">${esc(p.name)}</span>
          <span class="badge badge-${p.my_role}">${p.my_role}</span>
        </div>
        ${p.description ? `<p class="project-desc">${esc(p.description)}</p>` : ''}
        <div class="project-stats">
          <span class="project-stat">👥 ${p.member_count} members</span>
          <span class="project-stat">📋 ${total} tasks</span>
        </div>
        <div class="project-progress">
          <div class="project-progress-bar" style="width:${total > 0 ? Math.round(20 + Math.random()*60) : 0}%"></div>
        </div>
      </div>`;
    }).join('');
  } catch (err) {
    document.getElementById('projects-grid').innerHTML = '<div class="empty-state">Failed to load projects</div>';
  }
}

async function createProject(e) {
  e.preventDefault();
  clearError('project-create-error');
  const name = document.getElementById('new-project-name').value.trim();
  const description = document.getElementById('new-project-desc').value.trim();
  try {
    await apiPost('/api/projects', { name, description });
    closeModal('modal-create-project');
    document.getElementById('new-project-name').value = '';
    document.getElementById('new-project-desc').value = '';
    showToast('Project created!', 'success');
    loadProjects();
  } catch (err) {
    showError('project-create-error', err.message);
  }
}

/* ============================================================
   PROJECT DETAIL
   ============================================================ */
async function loadProjectDetail(projectId) {
  document.getElementById('page-title').textContent = 'Loading…';
  try {
    const project = await apiGet(`/api/projects/${projectId}`);
    currentProject = project;
    document.getElementById('page-title').textContent = project.name;

    // Header action button for admins
    const headerBtn = document.getElementById('header-action-btn');
    if (project.my_role === 'admin') {
      headerBtn.textContent = '+ Add Task';
      headerBtn.style.display = 'inline-flex';
      headerBtn.onclick = () => openCreateTaskModal(project);
    }

    // Meta
    document.getElementById('project-meta').innerHTML = `
      <h2>${esc(project.name)}</h2>
      ${project.description ? `<p>${esc(project.description)}</p>` : ''}
    `;

    // Tasks
    allProjectTasks = await apiGet(`/api/projects/${projectId}/tasks`);
    renderProjectTasks(allProjectTasks, project);

    // Members
    renderMembers(project.members, project);

    // Add member section (admin only)
    const addSection = document.getElementById('add-member-section');
    if (project.my_role === 'admin') {
      addSection.innerHTML = `<button class="btn btn-ghost btn-sm" style="width:100%" onclick="openModal('modal-add-member')">+ Add Member</button>`;
    } else {
      addSection.innerHTML = '';
    }
  } catch (err) {
    showToast('Failed to load project', 'error');
  }
}

function renderProjectTasks(tasks, project) {
  const statusFilter = document.getElementById('task-filter-status').value;
  const priorityFilter = document.getElementById('task-filter-priority').value;
  let filtered = tasks;
  if (statusFilter) filtered = filtered.filter(t => t.status === statusFilter);
  if (priorityFilter) filtered = filtered.filter(t => t.priority === priorityFilter);

  const el = document.getElementById('task-list');
  if (filtered.length === 0) {
    el.innerHTML = `<div class="empty-state">No tasks found</div>`;
    return;
  }

  const isAdmin = project && project.my_role === 'admin';
  el.innerHTML = filtered.map(t => {
    const overdue = t.due_date && t.status !== 'done' && new Date(t.due_date) < new Date();
    return `<div class="task-item ${t.status === 'done' ? 'done' : ''}">
      <div class="task-item-header">
        <span class="task-title">${esc(t.title)}</span>
        <div class="task-actions">
          <button class="task-action-btn" onclick="openEditTask(${JSON.stringify(t).replace(/"/g,'&quot;')}, event)" title="Edit">✏️</button>
          ${isAdmin ? `<button class="task-action-btn" onclick="deleteTask(${t.id}, event)" title="Delete">🗑️</button>` : ''}
        </div>
      </div>
      <div class="task-meta">
        <span class="badge badge-${t.status}">${t.status.replace('_',' ')}</span>
        <span class="badge badge-${t.priority}">${t.priority}</span>
        ${overdue ? '<span class="badge badge-overdue">Overdue</span>' : ''}
      </div>
      <div class="task-item-footer">
        ${t.assigned_to_name ? `<span>👤 ${esc(t.assigned_to_name)}</span>` : '<span>👤 Unassigned</span>'}
        ${t.due_date ? `<span>📅 ${new Date(t.due_date).toLocaleDateString()}</span>` : ''}
      </div>
    </div>`;
  }).join('');
}

function filterTasks() { if (currentProject) renderProjectTasks(allProjectTasks, currentProject); }

function renderMembers(members, project) {
  const el = document.getElementById('members-list');
  el.innerHTML = members.map(m => `
    <div class="member-item">
      <div class="member-avatar">${m.name.charAt(0).toUpperCase()}</div>
      <div class="member-info">
        <div class="member-name">${esc(m.name)}</div>
        <div class="member-email">${esc(m.email)}</div>
      </div>
      <span class="badge badge-${m.project_role}">${m.project_role}</span>
      ${project.my_role === 'admin' && m.id !== currentUser.id
        ? `<button class="task-action-btn" onclick="removeMember(${m.id})" title="Remove">✕</button>`
        : ''}
    </div>`).join('');
}

/* ============================================================
   TASKS
   ============================================================ */
function openCreateTaskModal(project) {
  // Populate assignee dropdown
  const sel = document.getElementById('new-task-assignee');
  sel.innerHTML = '<option value="">Unassigned</option>';
  project.members.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id; opt.textContent = m.name;
    sel.appendChild(opt);
  });
  document.querySelector('[name="project_id"]') && (document.querySelector('[name="project_id"]').value = project.id);
  openModal('modal-create-task');
}

async function createTask(e) {
  e.preventDefault();
  clearError('task-create-error');
  if (!currentProject) return;
  const payload = {
    title: document.getElementById('new-task-title').value.trim(),
    description: document.getElementById('new-task-desc').value.trim(),
    project_id: currentProject.id,
    status: document.getElementById('new-task-status').value,
    priority: document.getElementById('new-task-priority').value,
    assigned_to: document.getElementById('new-task-assignee').value || null,
    due_date: document.getElementById('new-task-due').value || null
  };
  try {
    const task = await apiPost('/api/tasks', payload);
    allProjectTasks.unshift(task);
    renderProjectTasks(allProjectTasks, currentProject);
    closeModal('modal-create-task');
    e.target.reset();
    showToast('Task created!', 'success');
  } catch (err) {
    showError('task-create-error', err.message);
  }
}

function openEditTask(task, e) {
  e && e.stopPropagation();
  document.getElementById('edit-task-id').value = task.id;
  document.getElementById('edit-task-project-id').value = task.project_id;
  document.getElementById('edit-task-title').value = task.title;
  document.getElementById('edit-task-desc').value = task.description || '';
  document.getElementById('edit-task-status').value = task.status;
  document.getElementById('edit-task-priority').value = task.priority;
  document.getElementById('edit-task-due').value = task.due_date ? task.due_date.slice(0,10) : '';

  const isAdmin = currentProject && currentProject.my_role === 'admin';
  const adminFields = document.getElementById('edit-admin-fields');
  adminFields.style.display = isAdmin ? 'grid' : 'none';

  if (isAdmin && currentProject) {
    const sel = document.getElementById('edit-task-assignee');
    sel.innerHTML = '<option value="">Unassigned</option>';
    currentProject.members.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.id; opt.textContent = m.name;
      if (task.assigned_to === m.id) opt.selected = true;
      sel.appendChild(opt);
    });
  }
  openModal('modal-edit-task');
}

async function saveEditTask(e) {
  e.preventDefault();
  clearError('task-edit-error');
  const id = document.getElementById('edit-task-id').value;
  const isAdmin = currentProject && currentProject.my_role === 'admin';
  const payload = {
    title: document.getElementById('edit-task-title').value.trim(),
    description: document.getElementById('edit-task-desc').value.trim(),
    status: document.getElementById('edit-task-status').value,
    priority: document.getElementById('edit-task-priority').value,
  };
  if (isAdmin) {
    payload.assigned_to = document.getElementById('edit-task-assignee').value || null;
    payload.due_date = document.getElementById('edit-task-due').value || null;
  }
  try {
    const updated = await apiPut(`/api/tasks/${id}`, payload);
    const idx = allProjectTasks.findIndex(t => t.id === updated.id);
    if (idx > -1) allProjectTasks[idx] = updated;
    renderProjectTasks(allProjectTasks, currentProject);
    closeModal('modal-edit-task');
    showToast('Task updated!', 'success');
  } catch (err) {
    showError('task-edit-error', err.message);
  }
}

async function deleteTask(taskId, e) {
  e && e.stopPropagation();
  if (!confirm('Delete this task?')) return;
  try {
    await apiDelete(`/api/tasks/${taskId}`);
    allProjectTasks = allProjectTasks.filter(t => t.id !== taskId);
    renderProjectTasks(allProjectTasks, currentProject);
    showToast('Task deleted', 'info');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ============================================================
   MY TASKS
   ============================================================ */
async function loadMyTasks() {
  document.getElementById('my-tasks-list').innerHTML = '<div class="loading-spinner">Loading…</div>';
  try {
    const projects = await apiGet('/api/projects');
    allMyTasks = [];
    for (const p of projects) {
      const tasks = await apiGet(`/api/projects/${p.id}/tasks`);
      tasks.filter(t => t.assigned_to === currentUser.id)
           .forEach(t => allMyTasks.push({ ...t, project_name: p.name, project_role: p.my_role }));
    }
    filterMyTasks();
  } catch (err) {
    document.getElementById('my-tasks-list').innerHTML = '<div class="empty-state">Failed to load tasks</div>';
  }
}

function filterMyTasks() {
  const statusF = document.getElementById('my-task-filter-status').value;
  const priorityF = document.getElementById('my-task-filter-priority').value;
  let filtered = allMyTasks;
  if (statusF) filtered = filtered.filter(t => t.status === statusF);
  if (priorityF) filtered = filtered.filter(t => t.priority === priorityF);

  const el = document.getElementById('my-tasks-list');
  if (filtered.length === 0) { el.innerHTML = '<div class="empty-state">No tasks found</div>'; return; }

  el.innerHTML = filtered.map(t => {
    const overdue = t.due_date && t.status !== 'done' && new Date(t.due_date) < new Date();
    return `<div class="task-item ${t.status === 'done' ? 'done' : ''}">
      <div class="task-item-header">
        <span class="task-title">${esc(t.title)}</span>
        <div class="task-actions">
          <button class="task-action-btn" onclick='openEditMyTask(${JSON.stringify(t)})' title="Edit">✏️</button>
        </div>
      </div>
      <div class="task-meta">
        <span class="badge badge-${t.status}">${t.status.replace('_',' ')}</span>
        <span class="badge badge-${t.priority}">${t.priority}</span>
        ${overdue ? '<span class="badge badge-overdue">Overdue</span>' : ''}
      </div>
      <div class="task-item-footer">
        <span>📁 ${esc(t.project_name)}</span>
        ${t.due_date ? `<span>📅 ${new Date(t.due_date).toLocaleDateString()}</span>` : ''}
      </div>
    </div>`;
  }).join('');
}

function openEditMyTask(task) {
  // Load the project members first if not already loaded
  currentProject = { id: task.project_id, my_role: task.project_role, members: [] };
  document.getElementById('edit-task-id').value = task.id;
  document.getElementById('edit-task-project-id').value = task.project_id;
  document.getElementById('edit-task-title').value = task.title;
  document.getElementById('edit-task-desc').value = task.description || '';
  document.getElementById('edit-task-status').value = task.status;
  document.getElementById('edit-task-priority').value = task.priority;
  document.getElementById('edit-task-due').value = task.due_date ? task.due_date.slice(0,10) : '';
  document.getElementById('edit-admin-fields').style.display = 'none';
  openModal('modal-edit-task');
}

/* ============================================================
   MEMBERS
   ============================================================ */
async function addMember(e) {
  e.preventDefault();
  clearError('member-add-error');
  if (!currentProject) return;
  try {
    await apiPost(`/api/projects/${currentProject.id}/members`, {
      email: document.getElementById('new-member-email').value,
      role: document.getElementById('new-member-role').value
    });
    closeModal('modal-add-member');
    document.getElementById('new-member-email').value = '';
    showToast('Member added!', 'success');
    loadProjectDetail(currentProject.id);
  } catch (err) {
    showError('member-add-error', err.message);
  }
}

async function removeMember(userId) {
  if (!confirm('Remove this member from the project?')) return;
  try {
    await apiDelete(`/api/projects/${currentProject.id}/members/${userId}`);
    showToast('Member removed', 'info');
    loadProjectDetail(currentProject.id);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ============================================================
   MODALS
   ============================================================ */
function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

// Close modal on overlay click
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.add('hidden');
  }
});

/* ============================================================
   TOAST
   ============================================================ */
function showToast(message, type = 'info') {
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type]}</span> <span>${esc(message)}</span>`;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

/* ============================================================
   HELPERS
   ============================================================ */
function esc(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function showError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg; el.classList.remove('hidden');
}
function clearError(id) {
  const el = document.getElementById(id);
  el.textContent = ''; el.classList.add('hidden');
}

async function request(method, url, body) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}) }
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(API + url, opts);
  const json = await res.json();
  if (!res.ok) {
    const msg = json.errors ? json.errors[0].msg : (json.error || 'Request failed');
    throw new Error(msg);
  }
  return json;
}

const apiGet = url => request('GET', url);
const apiPost = (url, body) => request('POST', url, body);
const apiPut = (url, body) => request('PUT', url, body);
const apiDelete = url => request('DELETE', url);
