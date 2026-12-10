import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Bell, CalendarDays, Check, ChevronDown,
  CircleHelp, ClipboardList, Clock3, FolderKanban, LayoutDashboard, LogOut, Menu,
  Monitor, Moon, MoreHorizontal, Pencil, Plus, Search, Settings2, ShieldCheck, Sparkles, Sun,
  UserPlus, Users, X,
} from 'lucide-react';
import { api, paginatedData } from './api.js';

const initialToken = localStorage.getItem('orbit_token');
let initialUser = null;
try {
  initialUser = JSON.parse(localStorage.getItem('orbit_user') || 'null');
} catch {
  localStorage.removeItem('orbit_user');
}
const statuses = ['PENDING', 'IN_PROGRESS', 'DONE', 'OVERDUE', 'CLOSED'];
const priorities = ['LOW', 'MEDIUM', 'HIGH'];
const themeOptions = [
  { value: 'light', label: 'Light', description: 'A bright, clear workspace.', icon: Sun },
  { value: 'dark', label: 'Dark', description: 'A softer look for low-light work.', icon: Moon },
  { value: 'system', label: 'System', description: 'Follow your device appearance.', icon: Monitor },
];

const formatDate = (date) => date ? new Date(date).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' }) : 'No date';
const initials = (name = '') => name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
const themeStorageKey = (userId) => `orbit_theme_${userId}`;
const readThemePreference = (userId) => {
  const savedTheme = userId ? localStorage.getItem(themeStorageKey(userId)) : null;
  return themeOptions.some(({ value }) => value === savedTheme) ? savedTheme : 'system';
};

function App() {
  const [token, setToken] = useState(initialToken);
  const [user, setUser] = useState(initialUser);
  const [theme, setTheme] = useState(() => readThemePreference(initialUser?.id));
  const [view, setView] = useState('Overview');
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [projectDetail, setProjectDetail] = useState(null);
  const [projectLoading, setProjectLoading] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(Boolean(initialToken));
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modal, setModal] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [notice, setNotice] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    setTheme(readThemePreference(user?.id));
  }, [user?.id]);

  useEffect(() => {
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      document.documentElement.dataset.theme = user?.id
        ? theme === 'system' ? (systemTheme.matches ? 'dark' : 'light') : theme
        : 'light';
    };
    applyTheme();
    systemTheme.addEventListener('change', applyTheme);
    return () => systemTheme.removeEventListener('change', applyTheme);
  }, [theme, user?.id]);

  function navigate(nextView) {
    setView(nextView);
    setMobileOpen(false);
  }

  function openUserForm(userToEdit = null) {
    setSelectedUser(userToEdit);
    setModal(userToEdit ? 'edit-user' : 'user');
  }

  function updateTheme(nextTheme) {
    if (!themeOptions.some(({ value }) => value === nextTheme)) return;
    setTheme(nextTheme);
    if (user?.id) localStorage.setItem(themeStorageKey(user.id), nextTheme);
  }

  async function openProject(project) {
    setError('');
    setSelectedProjectId(project.id);
    setProjectDetail(null);
    setProjectLoading(true);
    navigate('Project details');
    try {
      setProjectDetail(await api(`/projects/${project.id}`, { token }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setProjectLoading(false);
    }
  }

  async function refreshProjectDetails() {
    if (selectedProjectId) {
      setProjectDetail(await api(`/projects/${selectedProjectId}`, { token }));
    }
  }

  const refresh = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [taskPayload, projectPayload, profile] = await Promise.all([
        api('/tasks', { token }),
        api('/projects', { token }),
        api('/me', { token }),
      ]);
      const safeUser = profile;
      setTasks(paginatedData(taskPayload));
      setProjects(paginatedData(projectPayload));
      setUser(safeUser);
      localStorage.setItem('orbit_user', JSON.stringify(safeUser));
      if (safeUser.role === 'ADMIN') setUsers(await api('/users', { token }));
    } catch (requestError) {
      setError(requestError.message);
      if (requestError.message === 'Unauthenticated.') signOut();
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) refresh();
  }, [token, refresh]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(''), 3200);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    const handleNavigation = (event) => setView(event.detail);
    window.addEventListener('orbit:set-view', handleNavigation);
    return () => window.removeEventListener('orbit:set-view', handleNavigation);
  }, []);

  async function signOut() {
    try {
      if (token) await api('/auth/logout', { token, method: 'POST' });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      localStorage.removeItem('orbit_token');
      localStorage.removeItem('orbit_user');
      setToken(null);
      setUser(null);
      setTasks([]);
      setProjects([]);
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    try {
      const result = await api('/auth/login', {
        method: 'POST',
        body: { email: form.get('email'), password: form.get('password') },
      });
      localStorage.setItem('orbit_token', result.token);
      localStorage.setItem('orbit_user', JSON.stringify(result.user));
      setToken(result.token);
      setUser(result.user);
      setTheme(readThemePreference(result.user.id));
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function updateStatus(task, status) {
    try {
      await api(`/tasks/${task.id}/status`, { token, method: 'PATCH', body: { status } });
      setNotice('Task status updated');
      await refresh();
      await refreshProjectDetails();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function closeTask(task) {
    try {
      await api(`/tasks/${task.id}/close`, { token, method: 'POST' });
      setNotice('Overdue task closed');
      await refresh();
      await refreshProjectDetails();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function createProject(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api('/projects', {
        token, method: 'POST',
        body: { name: form.get('name'), description: form.get('description'), start_date: form.get('start_date') || null, end_date: form.get('end_date') || null },
      });
      setModal('');
      setNotice('Project created');
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function createTask(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api('/tasks', {
        token, method: 'POST',
        body: {
          title: form.get('title'), description: form.get('description'),
          project_id: Number(form.get('project_id')), priority: form.get('priority'),
          due_date: form.get('due_date'), assigned_user_id: Number(form.get('assigned_user_id')),
        },
      });
      setModal('');
      setNotice('Task added to your workspace');
      await refresh();
      await refreshProjectDetails();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function createUser(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api('/users', {
        token,
        method: 'POST',
        body: {
          name: form.get('name'),
          email: form.get('email'),
          password: form.get('password'),
          password_confirmation: form.get('password_confirmation'),
        },
      });
      setModal('');
      setNotice('User added to your team');
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function updateUser(event) {
    event.preventDefault();
    if (!selectedUser) {
      setError('Select a user to edit.');
      return;
    }

    const form = new FormData(event.currentTarget);
    const password = form.get('password');
    try {
      await api(`/users/${selectedUser.id}`, {
        token,
        method: 'PATCH',
        body: {
          name: form.get('name'),
          email: form.get('email'),
          ...(password ? {
            password,
            password_confirmation: form.get('password_confirmation'),
          } : {}),
        },
      });
      setModal('');
      setSelectedUser(null);
      setNotice('User details updated');
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const filteredTasks = useMemo(() => tasks.filter((task) => {
    const matchesText = `${task.title} ${task.project?.name || ''} ${task.assignee?.name || ''}`.toLowerCase().includes(search.toLowerCase());
    return matchesText && (statusFilter === 'ALL' || task.status === statusFilter);
  }), [tasks, search, statusFilter]);

  if (!token) return <Login onSubmit={handleLogin} error={error} />;

  return (
    <div className="app-shell">
      {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setView('Overview'); }}>
          <span className="brand-mark"><Sparkles size={17} fill="currentColor" /></span>
          <span>orbit<span className="brand-dot">.</span></span>
        </a>
        <div className="workspace-switch">
          <div className="workspace-avatar">A</div>
          <div className="workspace-copy"><strong>Ascencia Malta</strong><span>Workspace</span></div>
          <ChevronDown size={15} />
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Main navigation">
          <NavItem icon={<LayoutDashboard size={18} />} active={view === 'Overview'} onClick={() => navigate('Overview')}>Overview</NavItem>
          <NavItem icon={<ClipboardList size={18} />} active={view === 'My tasks'} onClick={() => navigate('My tasks')}>My tasks <span className="nav-count">{tasks.length}</span></NavItem>
          <NavItem icon={<FolderKanban size={18} />} active={view === 'Projects'} onClick={() => navigate('Projects')}>Projects</NavItem>
          {isAdmin && <NavItem icon={<Users size={18} />} active={view === 'Team'} onClick={() => navigate('Team')}>Team</NavItem>}
          <NavItem icon={<Settings2 size={18} />} active={view === 'Settings'} onClick={() => navigate('Settings')}>Settings</NavItem>
        </nav>
        <div className="side-label side-label-spaced">YOUR PROJECTS <button className="icon-button subtle" onClick={() => isAdmin && setModal('project')} aria-label="Add project"><Plus size={15} /></button></div>
        <div className="project-shortcuts">
          {projects.slice(0, 4).map((project, index) => (
            <button key={project.id} className="project-shortcut" onClick={() => { setView('Projects'); setSearch(project.name); }}>
              <span className={`project-dot dot-${index % 4}`} />{project.name}
            </button>
          ))}
          {!projects.length && <span className="sidebar-empty">Projects will appear here</span>}
        </div>
        <div className="sidebar-bottom">
          <button className="nav-item"><CircleHelp size={18} /> Help center</button>
          <div className="profile-card">
            <span className="avatar avatar-user">{initials(user?.name)}</span>
            <span className="profile-info"><strong>{user?.name}</strong><small>{isAdmin ? 'Administrator' : 'Member'}</small></span>
            <button className="icon-button subtle" onClick={signOut} aria-label="Sign out"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label="Open menu" onClick={() => setMobileOpen(true)}><Menu size={19} /></button>
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{view}</strong></div>
          <div className="topbar-actions">
            <label className="search-box">
              <Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search anything..." />
              <kbd>⌘ K</kbd>
            </label>
            <button className="icon-button notification-button" aria-label="Notifications"><Bell size={18} /><i /></button>
            <span className="avatar avatar-user top-avatar">{initials(user?.name)}</span>
          </div>
        </header>

        <div className="content-wrap">
          {error && <div className="alert" role="alert"><span>{error}</span><button className="icon-button" onClick={() => setError('')} aria-label="Dismiss error"><X size={16} /></button></div>}
          {loading && <div className="loading-bar" aria-label="Loading" />}
          {view === 'Overview' && <Overview tasks={filteredTasks} projects={projects} user={user} isAdmin={isAdmin} onCreateTask={() => setModal('task')} onCreateProject={() => setModal('project')} onOpenProject={openProject} onStatus={updateStatus} onClose={closeTask} />}
          {view === 'My tasks' && <TasksPage tasks={filteredTasks} statusFilter={statusFilter} setStatusFilter={setStatusFilter} isAdmin={isAdmin} onStatus={updateStatus} onClose={closeTask} onCreate={() => setModal('task')} />}
          {view === 'Projects' && <ProjectsPage projects={projects.filter((project) => project.name.toLowerCase().includes(search.toLowerCase()))} tasks={tasks} isAdmin={isAdmin} onCreate={() => setModal('project')} onOpen={openProject} />}
          {view === 'Project details' && <ProjectDetailsPage project={projectDetail} loading={projectLoading} isAdmin={isAdmin} onBack={() => navigate('Projects')} onCreateTask={() => setModal('task')} onStatus={updateStatus} onClose={closeTask} />}
          {view === 'Team' && <TeamPage users={users} tasks={tasks} onCreateUser={() => openUserForm()} onEditUser={openUserForm} />}
          {view === 'Settings' && <SettingsPage theme={theme} onThemeChange={updateTheme} />}
        </div>
      </main>
      {modal && <Modal
        title={modal === 'task' ? 'Create a task' : modal === 'project' ? 'Create a project' : modal === 'edit-user' ? 'Edit user' : 'Add user'}
        onClose={() => { setModal(''); setSelectedUser(null); }}
      >
        {modal === 'task'
          ? <TaskForm projects={projects} users={users} defaultProjectId={view === 'Project details' ? selectedProjectId : null} onSubmit={createTask} onCancel={() => setModal('')} />
          : modal === 'project'
            ? <ProjectForm onSubmit={createProject} onCancel={() => setModal('')} />
            : <UserForm user={modal === 'edit-user' ? selectedUser : null} onSubmit={modal === 'edit-user' ? updateUser : createUser} onCancel={() => { setModal(''); setSelectedUser(null); }} />}
      </Modal>}
      {notice && <div className="toast"><span className="toast-check"><Check size={14} /></span>{notice}</div>}
    </div>
  );
}

function Login({ onSubmit, error }) {
  return (
    <main className="login-page">
      <section className="login-promo">
        <a className="brand brand-light" href="#"><span className="brand-mark"><Sparkles size={17} fill="currentColor" /></span><span>orbit<span className="brand-dot">.</span></span></a>
        <div className="promo-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> PROJECTS, IN MOTION</span>
          <h1>Make room<br />for great work.</h1>
          <p>Bring your team, tasks, and timelines together in one thoughtful workspace.</p>
        </div>
        <div className="promo-footer"><span>Designed for teams that move ideas forward.</span><span>© 2026 Orbit</span></div>
        <div className="promo-orbit orbit-one" /><div className="promo-orbit orbit-two" />
      </section>
      <section className="login-panel">
        <div className="login-card">
          <div className="login-icon"><ShieldCheck size={21} /></div>
          <span className="eyebrow login-eyebrow">WELCOME BACK</span>
          <h2>Sign in to Orbit</h2>
          <p className="login-subtitle">Your team's next big thing is waiting.</p>
          {error && <div className="alert login-error" role="alert">{error}</div>}
          <form onSubmit={onSubmit} className="login-form">
            <label>Email address<input name="email" type="email" placeholder="you@company.com" autoComplete="username" required /></label>
            <div className="password-label"><label htmlFor="password">Password</label><a href="#help">Forgot password?</a></div>
            <input id="password" name="password" type="password" placeholder="Enter your password" autoComplete="current-password" required />
            <button className="button button-primary login-submit" type="submit">Sign in <ArrowRight size={17} /></button>
          </form>
          <div className="login-demo"><span className="demo-icon"><Sparkles size={15} /></span><div><strong>Exploring the demo?</strong><small>admin@example.test · Password123!</small></div></div>
          <p className="login-legal">By continuing, you agree to our <a href="#terms">Terms of Service</a> and <a href="#privacy">Privacy Policy</a>.</p>
        </div>
      </section>
    </main>
  );
}

function NavItem({ icon, active, onClick, children }) {
  return <button className={`nav-item ${active ? 'active' : ''}`} onClick={onClick}>{icon}{children}</button>;
}

function SettingsPage({ theme, onThemeChange }) {
  return (
    <section className="page-section settings-page">
      <div className="page-heading">
        <div><span className="eyebrow">PERSONALIZE YOUR WORKSPACE</span><h1>Settings</h1><p>Choose the appearance that works best for you.</p></div>
      </div>
      <section className="panel settings-card">
        <div className="settings-card-heading">
          <div><h2>Appearance</h2><p>Your theme preference is saved for your account on this browser.</p></div>
        </div>
        <div className="theme-options" role="group" aria-label="Theme options">
          {themeOptions.map(({ value, label, description, icon: Icon }) => (
            <button
              key={value}
              className={`theme-option ${theme === value ? 'selected' : ''}`}
              type="button"
              aria-pressed={theme === value}
              onClick={() => onThemeChange(value)}
            >
              <span className={`theme-option-preview preview-${value}`} aria-hidden="true"><i /><i /><i /></span>
              <span className="theme-option-title"><Icon size={16} /><strong>{label}</strong>{theme === value && <span className="theme-selected">Selected</span>}</span>
              <span className="theme-option-description">{description}</span>
            </button>
          ))}
        </div>
      </section>
    </section>
  );
}

function Overview({ tasks, projects, user, isAdmin, onCreateTask, onCreateProject, onOpenProject, onStatus, onClose }) {
  const counts = statuses.reduce((acc, status) => ({ ...acc, [status]: tasks.filter((task) => task.status === status).length }), {});
  const completion = tasks.length ? Math.round((counts.DONE / tasks.length) * 100) : 0;
  const stats = [
    { label: 'Total tasks', value: tasks.length, delta: 'Across your workspace', icon: ClipboardList, tint: 'violet', direction: 'up' },
    { label: 'In progress', value: counts.IN_PROGRESS, delta: 'Work in motion', icon: Clock3, tint: 'blue', direction: 'up' },
    { label: 'Completed', value: counts.DONE, delta: `${completion}% completion rate`, icon: Check, tint: 'green', direction: 'up' },
    { label: 'Overdue', value: counts.OVERDUE, delta: counts.OVERDUE ? 'Needs your attention' : 'You’re all caught up', icon: CalendarDays, tint: 'amber', direction: 'down' },
  ];
  return (
    <>
      <section className="welcome-row">
        <div><div className="date-line"><CalendarDays size={14} /> {new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}</div><h1>{greeting()}, {user?.name?.split(' ')[0] || 'there'} <span className="wave">✦</span></h1><p>Here’s what’s happening across your workspace today.</p></div>
        <div className="welcome-actions"><button className="button button-secondary" onClick={onCreateProject} disabled={!isAdmin}><Plus size={16} /> New project</button><button className="button button-primary" onClick={onCreateTask} disabled={!isAdmin}><Plus size={17} /> Create task</button></div>
      </section>
      <section className="stats-grid">
        {stats.map((stat) => <article className="stat-card" key={stat.label}><div className={`stat-icon ${stat.tint}`}><stat.icon size={18} /></div><div className="stat-label">{stat.label}</div><div className="stat-value">{stat.value}</div><div className={`stat-note ${stat.tint === 'amber' && counts.OVERDUE ? 'note-alert' : ''}`}>{stat.direction === 'down' && !counts.OVERDUE ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}{stat.delta}</div></article>)}
      </section>
      <div className="dashboard-grid">
        <section className="panel task-panel"><div className="panel-heading"><div><h2>Recent tasks</h2><p>A quick look at work across your team</p></div>        <button className="text-button" onClick={() => window.dispatchEvent(new CustomEvent('orbit:set-view', { detail: 'My tasks' }))}>View all <ArrowRight size={15} /></button></div>
          <TaskTable tasks={tasks.slice(0, 5)} isAdmin={isAdmin} onStatus={onStatus} onClose={onClose} compact />
        </section>
        <section className="panel project-panel"><div className="panel-heading"><div><h2>Projects</h2><p>Your active workspaces</p></div><button className="more-button" aria-label="More projects"><MoreHorizontal size={19} /></button></div>
          <div className="project-list">{projects.slice(0, 4).map((project, index) => {
            const projectTasks = tasks.filter((task) => task.project_id === project.id);
            const finished = projectTasks.filter((task) => task.status === 'DONE').length;
            const percent = projectTasks.length ? Math.round((finished / projectTasks.length) * 100) : 0;
            return <article className="project-row" key={project.id}><span className={`project-symbol symbol-${index % 4}`}><FolderKanban size={17} /></span><div className="project-meta"><div className="project-title-line"><button className="project-open" onClick={() => onOpenProject(project)}>{project.name}</button><span>{projectTasks.length} tasks</span></div><div className="progress-track"><span style={{ width: `${percent}%` }} /></div><small>{percent}% complete</small></div></article>;
          })}{!projects.length && <EmptyState title="No projects yet" detail={isAdmin ? 'Create a project to get your work started.' : 'Projects linked to your tasks will show up here.'} />}</div>
          <button className="view-projects" onClick={() => window.dispatchEvent(new CustomEvent('orbit:set-view', { detail: 'Projects' }))}>Explore all projects <ArrowRight size={15} /></button>
        </section>
      </div>
      <section className="tip-banner"><div className="tip-spark"><Sparkles size={18} /></div><div><strong>Small steps, big momentum.</strong><p>Keep tasks moving and celebrate the progress you make along the way.</p></div><div className="tip-doodle">✳</div></section>
    </>
  );
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

function TasksPage({ tasks, statusFilter, setStatusFilter, isAdmin, onStatus, onClose, onCreate }) {
  return <section className="page-section"><div className="page-heading"><div><span className="eyebrow">YOUR WORKSPACE</span><h1>My tasks</h1><p>Keep your priorities clear and your work moving.</p></div>{isAdmin && <button className="button button-primary" onClick={onCreate}><Plus size={16} /> Create task</button>}</div>
    <div className="panel full-panel"><div className="table-toolbar"><div className="filter-tabs">{['ALL', 'PENDING', 'IN_PROGRESS', 'OVERDUE', 'DONE'].map((status) => <button key={status} className={statusFilter === status ? 'selected' : ''} onClick={() => setStatusFilter(status)}>{status === 'ALL' ? 'All tasks' : titleCase(status)}{status !== 'ALL' && <span>{tasks.filter((task) => task.status === status).length}</span>}</button>)}</div><button className="button button-secondary filter-button"><Settings2 size={15} /> Filter</button></div><TaskTable tasks={tasks} isAdmin={isAdmin} onStatus={onStatus} onClose={onClose} /></div>
  </section>;
}

function ProjectsPage({ projects, tasks, isAdmin, onCreate, onOpen }) {
  return <section className="page-section"><div className="page-heading"><div><span className="eyebrow">PLAN TOGETHER</span><h1>Projects</h1><p>Everything your team is building, all in one place.</p></div>{isAdmin && <button className="button button-primary" onClick={onCreate}><Plus size={16} /> New project</button>}</div>
    <div className="project-cards">{projects.map((project, index) => {
      const related = tasks.filter((task) => task.project_id === project.id);
      const complete = related.filter((task) => task.status === 'DONE').length;
      return <article className="project-card" key={project.id}><div className="project-card-top"><span className={`project-symbol large symbol-${index % 4}`}><FolderKanban size={20} /></span><button className="more-button" aria-label={`More options for ${project.name}`}><MoreHorizontal size={19} /></button></div><button className="project-card-title" onClick={() => onOpen(project)}>{project.name}<ArrowRight size={15} /></button><p>{project.description || 'A shared space for planning and delivering great work.'}</p><div className="project-card-progress"><span>{complete} of {related.length} tasks completed</span><strong>{related.length ? Math.round(complete / related.length * 100) : 0}%</strong></div><div className="progress-track"><span style={{ width: `${related.length ? complete / related.length * 100 : 0}%` }} /></div><div className="project-card-footer"><span><CalendarDays size={14} /> {formatDate(project.end_date)}</span><div className="avatar-stack"><span className="avatar tiny-avatar">{initials(related[0]?.assignee?.name || 'Team')}</span><span className="avatar tiny-avatar second-avatar">+{Math.max(related.length - 1, 0)}</span></div></div></article>;
    })}{!projects.length && <div className="panel empty-projects"><EmptyState title="No projects to show" detail="Start with a project and build momentum from there." />{isAdmin && <button className="button button-primary" onClick={onCreate}><Plus size={16} /> Create project</button>}</div>}</div>
  </section>;
}

function TeamPage({ users, tasks, onCreateUser, onEditUser }) {
  return (
    <section className="page-section">
      <div className="page-heading">
        <div><span className="eyebrow">PEOPLE FIRST</span><h1>Your team</h1><p>Meet the people moving projects forward.</p></div>
        <button className="button button-primary" onClick={onCreateUser}><UserPlus size={16} /> Add user</button>
      </div>
      <div className="team-grid">
        {users.map((person, index) => (
          <article className="panel team-card" key={person.id}>
            <span className={`avatar team-avatar team-${index % 4}`}>{initials(person.name)}</span>
            <h2>{person.name}</h2>
            <p>{person.email}</p>
            <div className="team-task-count"><ClipboardList size={15} /> {tasks.filter((task) => task.assigned_user_id === person.id).length} assigned tasks</div>
            <button className="button button-secondary" onClick={() => onEditUser(person)}><Pencil size={14} /> Edit user</button>
          </article>
        ))}
        {!users.length && <div className="panel empty-projects"><EmptyState title="Your team is just getting started" detail="Add a user to invite them to your workspace." /></div>}
      </div>
    </section>
  );
}

function UserForm({ user, onSubmit, onCancel }) {
  const editing = Boolean(user);
  return (
    <form className="modal-form" onSubmit={onSubmit}>
      <label>Full name<input name="name" defaultValue={user?.name || ''} maxLength="255" required /></label>
      <label>Email address<input name="email" type="email" defaultValue={user?.email || ''} maxLength="255" required /></label>
      <label>
        {editing ? 'New password (optional)' : 'Password'}
        <input name="password" type="password" autoComplete="new-password" minLength="8" required={!editing} />
      </label>
      <label>
        {editing ? 'Confirm new password' : 'Confirm password'}
        <input name="password_confirmation" type="password" autoComplete="new-password" required={!editing} />
      </label>
      <div className="modal-actions">
        <button className="button button-secondary" type="button" onClick={onCancel}>Cancel</button>
        <button className="button button-primary" type="submit">{editing ? 'Save changes' : 'Add user'}</button>
      </div>
    </form>
  );
}

function TaskTable({ tasks, isAdmin, onStatus, onClose, compact = false }) {
  if (!tasks.length) return <EmptyState title="A clear path ahead" detail="No tasks match this view right now." />;
  return <div className="table-scroll"><table className={`tasks-table ${compact ? 'compact-table' : ''}`}><thead><tr><th>Task name</th><th>Project</th><th>Assignee</th><th>Due date</th><th>Priority</th><th>Status</th><th aria-label="Actions" /></tr></thead><tbody>{tasks.map((task) => <tr key={task.id}>
    <td><div className="task-name-cell"><span className={`task-check ${task.status === 'DONE' ? 'is-done' : ''}`}>{task.status === 'DONE' && <Check size={12} />}</span><span className={task.status === 'DONE' ? 'task-done' : ''}>{task.title}</span></div></td>
    <td><span className="project-cell"><i className={`project-dot dot-${(task.project_id || 0) % 4}`} />{task.project?.name || '—'}</span></td>
    <td><span className="assignee-cell"><span className="avatar tiny-avatar">{initials(task.assignee?.name || 'U')}</span>{task.assignee?.name || 'Unassigned'}</span></td>
    <td><span className={`due-date ${task.status === 'OVERDUE' ? 'due-overdue' : ''}`}>{formatDate(task.due_date)}</span></td>
    <td><Priority value={task.priority} /></td>
    <td><Status value={task.status} /></td>
    <td><TaskAction task={task} isAdmin={isAdmin} onStatus={onStatus} onClose={onClose} /></td>
  </tr>)}</tbody></table></div>;
}

function TaskAction({ task, isAdmin, onStatus, onClose }) {
  if (task.status === 'OVERDUE' && isAdmin) return <button className="text-button close-task" onClick={() => onClose(task)}>Close</button>;
  if (task.status === 'OVERDUE') return <span className="action-hint" title="Overdue tasks cannot return to in progress. Ask an admin to close this task.">Can't resume</span>;
  if (task.status === 'DONE' || task.status === 'CLOSED') return <span className="action-hint">—</span>;
  const nextStatus = task.status === 'PENDING' ? 'IN_PROGRESS' : 'DONE';
  return <button className="icon-button task-action" aria-label={`Mark ${task.title} ${nextStatus.toLowerCase()}`} title={`Move to ${titleCase(nextStatus)}`} onClick={() => onStatus(task, nextStatus)}><ArrowRight size={15} /></button>;
}

function Status({ value }) {
  const names = { PENDING: 'To do', IN_PROGRESS: 'In progress', DONE: 'Done', OVERDUE: 'Overdue', CLOSED: 'Closed' };
  return <span className={`status-pill status-${value?.toLowerCase()}`}><i />{names[value] || value}</span>;
}

function Priority({ value }) {
  return <span className={`priority priority-${value?.toLowerCase()}`}><i />{titleCase(value || 'MEDIUM')}</span>;
}

function EmptyState({ title, detail }) {
  return <div className="empty-state"><span className="empty-icon"><ClipboardList size={19} /></span><strong>{title}</strong><p>{detail}</p></div>;
}

function Modal({ title, onClose, children }) {
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header><div><span className="eyebrow">WORKSPACE</span><h2 id="modal-title">{title}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></header>{children}</section></div>;
}

function ProjectDetailsPage({ project, loading, isAdmin, onBack, onCreateTask, onStatus, onClose }) {
  if (loading) return <div className="panel project-detail-loading"><div className="loading-bar" /><EmptyState title="Opening project" detail="Loading project details and tasks." /></div>;
  if (!project) return <div className="panel project-detail-loading"><EmptyState title="Project unavailable" detail="This project could not be loaded." /><button className="button button-secondary" onClick={onBack}>Back to projects</button></div>;
  const projectTasks = project.tasks || [];
  const completed = projectTasks.filter((task) => task.status === 'DONE').length;
  return <section className="page-section"><button className="text-button back-to-projects" onClick={onBack}>← All projects</button><div className="page-heading project-detail-heading"><div><span className="eyebrow">PROJECT OVERVIEW</span><h1>{project.name}</h1><p>{project.description || 'A shared space for planning and delivering great work.'}</p></div>{isAdmin && <button className="button button-primary" onClick={onCreateTask}><Plus size={16} /> Create task</button>}</div><div className="project-detail-stats"><article className="panel"><span>Total tasks</span><strong>{projectTasks.length}</strong></article><article className="panel"><span>Completed</span><strong>{completed}</strong></article><article className="panel"><span>Target date</span><strong>{formatDate(project.end_date)}</strong></article></div><section className="panel project-detail-tasks"><div className="panel-heading"><div><h2>Project tasks</h2><p>Work assigned to this project</p></div></div><TaskTable tasks={projectTasks} isAdmin={isAdmin} onStatus={onStatus} onClose={onClose} /></section></section>;
}

function TaskForm({ projects, users, defaultProjectId, onSubmit, onCancel }) {
  return <form className="modal-form" onSubmit={onSubmit}><label>Task title<input name="title" placeholder="e.g. Prepare launch checklist" maxLength="255" required /></label><label>Description<textarea name="description" placeholder="Add a little more context..." rows="3" /></label><div className="form-grid"><label>Project<select name="project_id" required defaultValue={defaultProjectId || ''}><option value="" disabled>Select a project</option>{projects.map((project) => <option value={project.id} key={project.id}>{project.name}</option>)}</select></label><label>Assignee<select name="assigned_user_id" required defaultValue=""><option value="" disabled>Select a teammate</option>{users.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select></label></div><div className="form-grid"><label>Due date<input name="due_date" type="datetime-local" required /></label><label>Priority<select name="priority" defaultValue="MEDIUM">{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select></label></div><div className="modal-actions"><button className="button button-secondary" type="button" onClick={onCancel}>Cancel</button><button className="button button-primary" type="submit"><Plus size={16} /> Create task</button></div></form>;
}

function ProjectForm({ onSubmit, onCancel }) {
  return <form className="modal-form" onSubmit={onSubmit}><label>Project name<input name="name" placeholder="e.g. Website refresh" maxLength="255" required /></label><label>Description<textarea name="description" placeholder="What are you working toward?" rows="3" /></label><div className="form-grid"><label>Start date<input name="start_date" type="date" /></label><label>Target date<input name="end_date" type="date" /></label></div><div className="modal-actions"><button className="button button-secondary" type="button" onClick={onCancel}>Cancel</button><button className="button button-primary" type="submit"><Plus size={16} /> Create project</button></div></form>;
}

function titleCase(value = '') {
  return value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default App;
