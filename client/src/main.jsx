import { createRoot } from 'react-dom/client';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  NavLink,
  Link,
  useParams,
  useNavigate,
} from 'react-router-dom';
import { lazy, Suspense, useState } from 'react';
import {
  LayoutDashboard,
  FolderGit2,
  Boxes,
  Network,
  GitPullRequest,
  FileCheck2,
  FileText,
  Settings,
  Menu,
  ChevronRight,
  LogOut,
  Layers3,
} from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { api, cache, useData, useWrite } from './api.js';
import { Projects, Workspace } from './Workspace.jsx';
import { Brand, ErrorBox, Loading, Heading, ActionForm, Field } from './ui.jsx';
import './style.css';
const Auth = lazy(() => import('./Auth.jsx'));
const ReleasePage = lazy(() => import('./Release.jsx'));
const navItems = [
  ['overview', 'Overview', LayoutDashboard],
  ['components', 'Components', Boxes],
  ['graph', 'Dependency graph', Network],
  ['releases', 'Releases', GitPullRequest],
  ['verification', 'Verification', FileCheck2],
  ['reports', 'Reports', FileText],
];
function Profile({ user }) {
  const write = useWrite(),
    [message, setMessage] = useState('');
  return (
    <>
      <Heading title="Profile settings" eyebrow="Account" />
      <section className="panel inset profile">
        <ActionForm
          onSubmit={async (f) => {
            await write.mutateAsync({
              path: '/auth/me',
              method: 'PATCH',
              body: { name: f.get('name') },
            });
            setMessage('Profile saved.');
          }}
        >
          <Field label="Name">
            <input
              name="name"
              defaultValue={user.name}
              required
              maxLength={100}
            />
          </Field>
          <Field label="Email">
            <input value={user.email} readOnly />
          </Field>
        </ActionForm>
        <p role="status">{message}</p>
      </section>
    </>
  );
}
function Shell({ user, page }) {
  const { pid, view, rid } = useParams(),
    project = useData(pid ? '/projects/' + pid : null),
    nav = useNavigate(),
    [menu, setMenu] = useState(false),
    [error, setError] = useState(null);
  const p = project.data,
    href = '/p/' + pid;
  return (
    <div className="shell">
      <a href="#content" className="skip">
        Skip to content
      </a>
      <aside className={menu ? 'open' : ''}>
        <Link to="/projects" className="brand-link">
          <Brand />
        </Link>
        <div className="nav-group">Workspace</div>
        <NavLink to="/projects" onClick={() => setMenu(false)}>
          <FolderGit2 />
          Projects
        </NavLink>
        {pid && (
          <>
            <div className="nav-group">Project navigation</div>
            {navItems.map(([key, label, Icon]) => (
              <NavLink
                key={key}
                to={href + '/' + key}
                onClick={() => setMenu(false)}
              >
                <Icon />
                {label}
              </NavLink>
            ))}
          </>
        )}
        <div className="nav-bottom">
          <NavLink to="/settings" onClick={() => setMenu(false)}>
            <Settings />
            Settings
          </NavLink>
          <div className="identity">
            <span>{user.name.slice(0, 1).toUpperCase()}</span>
            <div>
              <b>{user.name}</b>
              <small>Personal workspace</small>
            </div>
            <button
              aria-label="Sign out"
              className="icon"
              onClick={async () => {
                try {
                  await api('/auth/logout', 'POST');
                  cache.clear();
                  cache.setQueryData(['/auth/me'], null);
                  nav('/');
                } catch (e) {
                  setError(e);
                }
              }}
            >
              <LogOut />
            </button>
          </div>
        </div>
      </aside>
      <div className="body">
        <header className="top">
          <button
            className="mobile icon"
            aria-label="Toggle navigation"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Menu />
          </button>
          <Layers3 size={16} />
          <Link to="/projects">Workspace</Link>
          <ChevronRight size={14} />
          <strong>
            {p?.name ?? (page === 'settings' ? 'Settings' : 'Projects')}
          </strong>
          {p?.synthetic && <span className="sample">Synthetic example</span>}
        </header>
        <motion.main
          id="content"
          key={pid + String(view) + page + rid}
          initial={{ opacity: 0.8 }}
          animate={{ opacity: 1 }}
        >
          <ErrorBox error={error} />
          {pid && project.isLoading ? (
            <Loading />
          ) : pid && project.error ? (
            <ErrorBox error={project.error} retry={project.refetch} />
          ) : page === 'projects' ? (
            <Projects />
          ) : page === 'settings' ? (
            <Profile user={user} />
          ) : page === 'release' ? (
            <ReleasePage id={rid} project={p} />
          ) : navItems.some(([key]) => key === view) ? (
            <Workspace project={p} view={view} />
          ) : (
            <>
              <h1>Page unavailable</h1>
              <Link to="/projects">Return to projects</Link>
            </>
          )}
        </motion.main>
      </div>
    </div>
  );
}
function App() {
  const user = useQuery({
    queryKey: ['/auth/me'],
    queryFn: async () => {
      try {
        return await api('/auth/me');
      } catch (e) {
        if (e.status === 401) return null;
        throw e;
      }
    },
  });
  if (user.isLoading) return <Loading />;
  if (user.error) return <ErrorBox error={user.error} retry={user.refetch} />;
  if (!user.data) return <Auth />;
  const shell = (page) => <Shell user={user.data} page={page} />;
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/projects" replace />} />
      <Route path="/projects" element={shell('projects')} />
      <Route path="/settings" element={shell('settings')} />
      <Route path="/p/:pid/:view" element={shell('workspace')} />
      <Route path="/p/:pid/release/:rid" element={shell('release')} />
      <Route path="*" element={shell('missing')} />
    </Routes>
  );
}
createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={cache}>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <Suspense fallback={<Loading />}>
          <App />
        </Suspense>
      </MotionConfig>
    </BrowserRouter>
  </QueryClientProvider>,
);
