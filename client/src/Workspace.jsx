import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Boxes,
  GitPullRequest,
  ShieldCheck,
  FileCheck2,
  Plus,
  Search,
  ArrowUpRight,
  FolderGit2,
  GitCommitHorizontal,
  ChevronRight,
  Network,
  Archive,
  SquarePen,
} from 'lucide-react';
import {
  Heading,
  Badge,
  ErrorBox,
  Empty,
  Loading,
  Modal,
  formatDate,
} from './ui.jsx';
import { useData, useWrite } from './api.js';
import { Editor } from './Editors.jsx';
export const Graph = lazy(() => import('./Graph.jsx'));
const Chart = lazy(() => import('./Chart.jsx'));
export function Confirm({ title, body, onConfirm, close }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  return (
    <Modal title={title} close={close}>
      <p>{body}</p>
      <ErrorBox error={error} />
      <div className="actions">
        <button onClick={close}>Keep editing</button>
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
              close();
            } catch (e) {
              setError(e);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Saving…' : 'Confirm'}
        </button>
      </div>
    </Modal>
  );
}
export function SearchBox({ value, onChange, label }) {
  return (
    <label className="search">
      <Search size={16} />
      <input
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Projects() {
  const [page, setPage] = useState(1),
    query = useData('/projects?page=' + page),
    write = useWrite(),
    nav = useNavigate(),
    [edit, setEdit] = useState(null),
    [search, setSearch] = useState(''),
    [archive, setArchive] = useState(null);
  const go = (p) => nav('/p/' + p._id + '/overview');
  return (
    <>
      <Heading
        eyebrow="Workspace"
        title="Projects"
        description="Choose a repository workspace to review its releases."
        actions={
          <button className="primary" onClick={() => setEdit({})}>
            <Plus />
            New project
          </button>
        }
      />
      <div className="toolbar">
        <SearchBox
          value={search}
          onChange={setSearch}
          label="Search projects"
        />
        <button
          disabled={write.isPending}
          onClick={async () => {
            try {
              go(await write.mutateAsync({ path: '/demo' }));
            } catch {
              /* mutation error below */
            }
          }}
        >
          <Boxes />
          Load synthetic example
        </button>
      </div>
      <ErrorBox error={write.error ?? query.error} retry={query.refetch} />
      {query.isLoading ? (
        <Loading />
      ) : (
        <div className="project-grid">
          {query.data
            ?.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
            .map((p) => (
              <article className="project-card" key={p._id}>
                <FolderGit2 className="teal" size={26} />
                <h2>
                  <Link to={'/p/' + p._id + '/overview'}>{p.name}</Link>
                </h2>
                <p>{p.description || 'Project workspace'}</p>
                <small>
                  {p.synthetic ? 'Synthetic example' : 'Repository project'} ·{' '}
                  {p.defaultBranch}
                </small>
                <div className="card-actions">
                  <button onClick={() => go(p)}>
                    Open project
                    <ChevronRight />
                  </button>
                  <button
                    className="icon"
                    aria-label={'Edit ' + p.name}
                    onClick={() => setEdit(p)}
                  >
                    <SquarePen />
                  </button>
                  <button
                    className="icon"
                    aria-label={'Archive ' + p.name}
                    onClick={() => setArchive(p)}
                  >
                    <Archive />
                  </button>
                </div>
              </article>
            ))}
        </div>
      )}
      {query.data &&
        !query.data.some((p) =>
          p.name.toLowerCase().includes(search.toLowerCase()),
        ) && (
          <Empty
            title={search ? 'No matching projects' : 'Your workspace is ready'}
          >
            <p>Create a project or load the labeled synthetic example.</p>
          </Empty>
        )}
      <div className="actions">
        {page > 1 && (
          <button onClick={() => setPage(page - 1)}>Previous projects</button>
        )}
        {query.data?.length === 50 && (
          <button onClick={() => setPage(page + 1)}>More projects</button>
        )}
      </div>
      {edit && (
        <Editor
          kind="project"
          base={'/projects/' + edit._id}
          item={edit}
          close={() => setEdit(null)}
          done={go}
        />
      )}
      {archive && (
        <Confirm
          title="Archive project?"
          body="The project and its records will be removed from your active workspace."
          close={() => setArchive(null)}
          onConfirm={() =>
            write.mutateAsync({
              path: '/projects/' + archive._id,
              method: 'DELETE',
            })
          }
        />
      )}
    </>
  );
}
export function ReleaseList({
  releases,
  href,
  title = 'Release candidates',
  tab = '',
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
        <span className="count">{releases.length}</span>
      </div>
      {releases.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Target commit</th>
                <th>Readiness</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {releases.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link
                      className="row-link"
                      to={href + '/release/' + r.id + tab}
                    >
                      <span className="row-icon">
                        <GitPullRequest size={17} />
                      </span>
                      <span>
                        <b>{r.title}</b>
                        <small>
                          {r.version} · Revision {r.revision} · {r.status}
                        </small>
                      </span>
                    </Link>
                  </td>
                  <td>
                    <code>
                      <GitCommitHorizontal size={13} />
                      {r.targetCommit.slice(0, 9)}
                    </code>
                  </td>
                  <td>
                    <Badge value={r.decision} />
                    {r.stale && <small>Historical evidence</small>}
                  </td>
                  <td>{formatDate(r.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="No candidates here">
          <p>Create a candidate to import Git changes.</p>
        </Empty>
      )}
    </section>
  );
}
export function Workspace({ project, view }) {
  const base = '/projects/' + project._id,
    href = '/p/' + project._id,
    query = useData(base + '/dashboard'),
    write = useWrite(),
    nav = useNavigate(),
    [editor, setEditor] = useState(null),
    [archive, setArchive] = useState(null),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('All');
  if (query.isLoading) return <Loading />;
  if (query.error)
    return <ErrorBox error={query.error} retry={query.refetch} />;
  const { components, releases, testReports } = query.data;
  const overview = view === 'overview',
    registry = view === 'components',
    graph = view === 'graph';
  const title = {
    overview: 'Release overview',
    releases: 'Release candidates',
    components: 'Component registry',
    graph: 'Dependency graph',
    verification: 'Verification',
    reports: 'Readiness reports',
  }[view];
  const desc = {
    overview:
      'Release readiness and verification activity across this project.',
    releases: 'Track candidate revisions and policy decisions.',
    components: 'Map repository directories and define component dependencies.',
    graph: 'Inspect dependencies between registered components.',
    verification:
      'Select a candidate to inspect requirements and submit evidence.',
    reports: 'Open a candidate to review and export its current decision.',
  }[view];
  const metrics = [
    [GitPullRequest, 'Candidates', releases.length],
    [
      ShieldCheck,
      'Ready for review',
      releases.filter((r) => r.decision === 'Ready for review').length,
    ],
    [Boxes, 'Components', components.length],
    [FileCheck2, 'Test reports', testReports],
  ];
  const operational = [
    [
      'Active candidates',
      releases.filter((r) => !['cancelled', 'released'].includes(r.status))
        .length,
    ],
    ['Blocked', releases.filter((r) => r.decision === 'Blocked').length],
    [
      'Requires reanalysis',
      releases.filter((r) => r.decision === 'Requires reanalysis').length,
    ],
    ['With historical evidence', releases.filter((r) => r.stale).length],
    ['Pending requirements', releases.reduce((sum, r) => sum + r.pending, 0)],
  ];
  const records = releases.filter(
    (r) =>
      r.title.toLowerCase().includes(search.toLowerCase()) &&
      (filter === 'All' || r.decision === filter),
  );
  return (
    <>
      <Heading
        eyebrow={project.name}
        title={title}
        description={desc}
        actions={
          ['overview', 'components', 'releases'].includes(view) && (
            <button
              className="primary"
              onClick={() =>
                setEditor({
                  kind: registry ? 'component' : 'release',
                  item: {},
                })
              }
            >
              <Plus />
              {registry ? 'New component' : 'New candidate'}
            </button>
          )
        }
      />
      {overview && (
        <>
          <div className="metrics">
            {metrics.map(([Icon, label, num]) => (
              <div key={label}>
                <Icon size={17} />
                <span>{label}</span>
                <strong>{num}</strong>
              </div>
            ))}
          </div>
          <div className="overview-grid">
            <Suspense fallback={<Loading />}>
              <Chart releases={releases} />
            </Suspense>
            <section className="panel attention">
              <div className="panel-head">
                <h2>Needs attention</h2>
                <span className="dot amber" />
              </div>
              {releases
                .filter(
                  (r) =>
                    r.blocked > 0 &&
                    !['released', 'cancelled'].includes(r.status),
                )
                .slice(0, 3)
                .map((r) => (
                  <Link
                    to={href + '/release/' + r.id + '?tab=policies'}
                    key={r.id}
                  >
                    <div>
                      <b>{r.title}</b>
                      <small>
                        {r.blocked} blocking{' '}
                        {r.blocked === 1 ? 'policy' : 'policies'}
                      </small>
                    </div>
                    <ArrowUpRight size={16} />
                  </Link>
                ))}
              {!releases.some(
                (r) =>
                  r.blocked && !['released', 'cancelled'].includes(r.status),
              ) && <p>No active blockers recorded.</p>}
            </section>
          </div>
        </>
      )}
      {graph ? (
        <Suspense fallback={<Loading />}>
          <Graph components={components} />
        </Suspense>
      ) : registry ? (
        <>
          <div className="toolbar">
            <SearchBox
              value={search}
              onChange={setSearch}
              label="Search components"
            />
          </div>
          <div className="project-grid">
            {components
              .filter((c) =>
                c.name.toLowerCase().includes(search.toLowerCase()),
              )
              .map((c) => (
                <article className="project-card" key={c._id}>
                  <div className="between">
                    <Network className="teal" />
                    <span className="pill">{c.criticality}</span>
                  </div>
                  <h2>{c.name}</h2>
                  <p>
                    {c.category} · {c.dependencies.length} dependencies
                  </p>
                  {c.directories.map((d) => (
                    <code key={d}>{d}/</code>
                  ))}
                  <div className="card-actions">
                    <button
                      onClick={() => setEditor({ kind: 'component', item: c })}
                    >
                      <SquarePen />
                      Edit
                    </button>
                    <button
                      aria-label={'Archive ' + c.name}
                      onClick={() => setArchive(c)}
                    >
                      <Archive />
                    </button>
                  </div>
                </article>
              ))}
          </div>
          {!components.filter((c) =>
            c.name.toLowerCase().includes(search.toLowerCase()),
          ).length && (
            <Empty title="No components found">
              <p>Add a directory mapping to identify changed components.</p>
            </Empty>
          )}
        </>
      ) : (
        <>
          {!overview && (
            <div className="toolbar">
              <SearchBox
                value={search}
                onChange={setSearch}
                label="Search candidates"
              />
              <select
                aria-label="Filter by readiness"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                {[
                  'All',
                  'Blocked',
                  'Ready for review',
                  'Requires reanalysis',
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </div>
          )}
          <ReleaseList
            href={href}
            releases={overview ? records.slice(0, 6) : records}
            title={overview ? 'Recent candidates' : title}
            tab={
              view === 'verification'
                ? '?tab=evidence'
                : view === 'reports'
                  ? '?tab=report'
                  : ''
            }
          />
        </>
      )}
      {overview && (
        <section className="panel">
          <div className="panel-head">
            <h2>Verification activity</h2>
            <small>Last 7 days · UTC</small>
          </div>
          <div className="activity-days">
            {query.data.activity.map((day) => (
              <div key={day.day}>
                <b>{day.count}</b>
                <small>{day.day.slice(5)}</small>
              </div>
            ))}
          </div>
          <details>
            <summary>Project totals and frequently affected components</summary>
            {operational.map(([label, count]) => (
              <p key={label}>
                {label} · {count}
              </p>
            ))}
            <h3>Components in candidate impact analyses</h3>
            {query.data.frequent.map(([name, count]) => (
              <p key={name}>
                {name} · {count}
              </p>
            ))}
          </details>
          <details>
            <summary>Recent recorded readiness decisions</summary>
            {query.data.decisions.length ? (
              query.data.decisions.map((d, i) => (
                <p key={i}>
                  {formatDate(d.at)} · {d.candidate} · {d.decision}
                </p>
              ))
            ) : (
              <p>No decisions recorded yet.</p>
            )}
          </details>
        </section>
      )}
      {editor && (
        <Editor
          {...editor}
          components={components}
          base={base}
          close={() => setEditor(null)}
          done={(r) => {
            if (editor.kind === 'release') nav(href + '/release/' + r._id);
          }}
        />
      )}
      {archive && (
        <Confirm
          title="Archive component?"
          body="Active dependencies will be updated. Existing candidates will require reanalysis."
          onConfirm={() =>
            write.mutateAsync({
              path: base + '/components/' + archive._id,
              method: 'DELETE',
            })
          }
          close={() => setArchive(null)}
        />
      )}
    </>
  );
}
