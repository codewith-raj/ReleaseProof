import { useState, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  GitCommitHorizontal,
  Upload,
  RotateCcw,
  ArrowLeft,
  Check,
  SquarePen,
} from 'lucide-react';
import { useData, useWrite } from './api.js';
import { Editor } from './Editors.jsx';
import { Graph, Confirm } from './Workspace.jsx';
import { Heading, Badge, ErrorBox, Loading, formatDate, Empty } from './ui.jsx';
import { ImportForm, EvidenceForm } from './ReleaseForms.jsx';
import ReleaseReport, { PolicyRows } from './ReleaseReport.jsx';

export default function ReleasePage({ project, id }) {
  const base = '/projects/' + project._id,
    path = base + '/releases/' + id,
    query = useData(path),
    write = useWrite(),
    [params, setParams] = useSearchParams(),
    tab = params.get('tab') ?? 'analysis',
    [modal, setModal] = useState(null);
  if (query.isLoading) return <Loading />;
  if (query.error)
    return <ErrorBox error={query.error} retry={query.refetch} />;
  const data = query.data,
    r = data.release,
    s = r.snapshot,
    closed = ['released', 'cancelled'].includes(r.status),
    outdated = data.policy.decision === 'Requires reanalysis';
  const mutate = async (sub, body = {}, method = 'POST') => {
    await write.mutateAsync({
      path: path + sub,
      method,
      body: { serial: r.serial, ...body },
    });
    setModal(null);
  };
  const stale = data.evidence.filter((e) => e.stale).length;
  const next = r.status === 'ready' ? 'released' : 'ready';
  const canAdvance = !closed && data.policy.decision === 'Ready for review';
  return (
    <>
      <Link className="back" to={'/p/' + project._id + '/releases'}>
        <ArrowLeft size={15} />
        Release candidates
      </Link>
      <Heading
        eyebrow={project.name + ' / ' + r.version}
        title={r.title}
        description={r.description}
        actions={
          !closed && (
            <button onClick={() => setModal('edit')}>
              <SquarePen />
              Edit candidate
            </button>
          )
        }
      />
      <div className="release-strip">
        <Badge value={data.policy.decision} />
        <span className="pill">{r.status}</span>
        <code>
          <GitCommitHorizontal />
          {r.targetCommit}
        </code>
        <span>Revision {r.revision}</span>
      </div>
      {stale > 0 && (
        <p className="notice" role="status">
          {stale} historical evidence{' '}
          {stale === 1 ? 'item belongs' : 'items belong'} to an earlier context.
          Current policies require fresh evidence.
        </p>
      )}
      {outdated && (
        <div className="notice">
          Project configuration changed.{' '}
          <button
            disabled={write.isPending}
            onClick={() => mutate('/reanalyze').catch(() => {})}
          >
            <RotateCcw />
            Reanalyze
          </button>
        </div>
      )}
      <nav aria-label="Candidate sections" className="tabs">
        {['analysis', 'evidence', 'policies', 'report', 'activity'].map((t) => (
          <button
            key={t}
            aria-current={tab === t ? 'page' : undefined}
            onClick={() => setParams({ tab: t })}
          >
            {t === 'analysis'
              ? 'Change analysis'
              : t === 'report'
                ? 'Readiness report'
                : t}
          </button>
        ))}
      </nav>
      <ErrorBox error={write.error} />
      {tab === 'analysis' && (
        <>
          <section className="panel">
            <div className="panel-head">
              <h2>
                Changed files{' '}
                <span className="count">{r.changedFiles.length}</span>
              </h2>
              {!closed && (
                <button onClick={() => setModal('import')}>
                  <Upload />
                  Import changes
                </button>
              )}
            </div>
            {s ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Path</th>
                      <th>Change</th>
                      <th>Component mapping</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.files.map((f) => (
                      <tr key={f.path}>
                        <td>
                          <code>{f.path}</code>
                        </td>
                        <td>{f.status}</td>
                        <td>
                          {s.components.find((c) => c.id === f.componentId)
                            ?.name ?? f.reason}
                          <small>{f.rule && f.reason + ' · ' + f.rule}</small>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty title="Awaiting Git changes">
                <p>
                  Import a name-status comparison to calculate dependency
                  impact.
                </p>
              </Empty>
            )}
          </section>
          {s && (
            <Suspense fallback={<Loading />}>
              <Graph components={s.components} impact={s.nodes} />
            </Suspense>
          )}
        </>
      )}
      {tab === 'evidence' && (
        <>
          <section className="panel">
            <div className="panel-head">
              <h2>Verification requirements</h2>
              <span className="count">{s?.requirements.length ?? 0}</span>
            </div>
            {!s && <Empty title="Analyze the changes first" />}
            {s?.requirements.map((q) => (
              <div className="policy-row" key={q.id}>
                <div>
                  <b>{q.title}</b>
                  <small>
                    {q.reason} · {q.type.replaceAll('_', ' ')}
                  </small>
                </div>
                <div className="actions">
                  <Badge
                    value={data.policy.rows.find((p) => p.id === q.id)?.status}
                  />
                  {!closed && !outdated && (
                    <button
                      aria-label={'Submit evidence for ' + q.title}
                      onClick={() => setModal(q)}
                    >
                      <Upload size={14} />
                      Submit
                    </button>
                  )}
                </div>
              </div>
            ))}
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Evidence history</h2>
            </div>
            {!data.evidence.length && (
              <p className="inset">No evidence submitted yet.</p>
            )}
            {data.evidence.map((e) => (
              <details key={e._id}>
                <summary>
                  {e.filename || e.type.replaceAll('_', ' ')} · revision{' '}
                  {e.revision} ·{' '}
                  {e.stale ? 'Stale' : e.summary.passed ? 'Passed' : 'Failed'}
                </summary>
                <p>
                  {e.summary.note ??
                    [
                      e.summary.passedTests + ' passed',
                      e.summary.failedTests + ' failed',
                      e.summary.skippedTests + ' skipped',
                    ].join(' · ')}
                </p>
                <small>
                  {formatDate(e.createdAt)} · {e.commitSha} · {e.requirementId}
                </small>
              </details>
            ))}
          </section>
        </>
      )}
      {tab === 'policies' && (
        <>
          <PolicyRows policy={data.policy} />
          {!closed && (
            <div className="actions">
              <button
                className="primary"
                disabled={!canAdvance}
                onClick={() => setModal(next)}
              >
                <Check />
                {next === 'ready' ? 'Mark ready for review' : 'Record release'}
              </button>
              <button onClick={() => setModal('cancelled')}>
                Cancel candidate
              </button>
            </div>
          )}
        </>
      )}
      {tab === 'report' && <ReleaseReport data={data} path={path} />}
      {tab === 'activity' && (
        <section className="panel">
          <div className="panel-head">
            <h2>Candidate activity</h2>
          </div>
          {[...r.events].reverse().map((e, i) => (
            <div className="policy-row" key={i}>
              <b>{e.text}</b>
              <small>{formatDate(e.at)}</small>
            </div>
          ))}
        </section>
      )}
      {modal === 'import' && (
        <ImportForm
          close={() => setModal(null)}
          onSave={(raw) => mutate('/import', { raw })}
        />
      )}
      {modal === 'edit' && (
        <Editor
          kind="release"
          base={base}
          item={r}
          close={() => setModal(null)}
        />
      )}
      {typeof modal === 'object' && modal && (
        <EvidenceForm
          req={modal}
          release={r}
          close={() => setModal(null)}
          onSave={(body, auto) =>
            mutate('/evidence/' + (auto ? 'test-report' : 'manual'), body)
          }
        />
      )}
      {['ready', 'released', 'cancelled'].includes(modal) && (
        <Confirm
          title={'Mark candidate ' + modal + '?'}
          body={
            modal === 'released'
              ? 'This records a manual release and freezes this candidate.'
              : modal === 'cancelled'
                ? 'This closes the candidate and preserves its evidence.'
                : 'All mandatory checks must still pass when the server records this decision.'
          }
          close={() => setModal(null)}
          onConfirm={() => mutate('/status', { status: modal }, 'PATCH')}
        />
      )}
    </>
  );
}
