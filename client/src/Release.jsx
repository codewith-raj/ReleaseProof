import { useState, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  GitCommitHorizontal,
  Upload,
  FileDown,
  RotateCcw,
  ArrowLeft,
  Check,
  Copy,
  SquarePen,
} from 'lucide-react';
import { useData, useWrite, api } from './api.js';
import { Editor } from './Editors.jsx';
import { Graph, Confirm } from './Workspace.jsx';
import {
  Heading,
  Field,
  Badge,
  ErrorBox,
  Loading,
  Modal,
  ActionForm,
  formatDate,
  Empty,
} from './ui.jsx';
export function ImportForm({ close, onSave }) {
  const [raw, setRaw] = useState(''),
    [error, setError] = useState(null);
  return (
    <Modal title="Import Git changes" close={close}>
      <p>
        Paste name-status output or a standard text patch with unquoted paths.
        For renamed, binary or mode-only changes, use name-status.
      </p>
      <pre>git diff --name-status --no-renames BASE TARGET</pre>
      <ActionForm submit="Analyze changes" onSubmit={() => onSave(raw)}>
        <Field label="Changed files">
          <textarea
            rows="6"
            required
            className="mono"
            placeholder={'M\tserver/src/app.js'}
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value);
              setError(null);
            }}
          />
        </Field>
        <Field label="Load Git text, patch or NUL-delimited file">
          <input
            type="file"
            onChange={async (e) => {
              const f = e.target.files[0];
              if (!f) return;
              try {
                if (f.size > 256 * 1024)
                  throw new Error('Maximum file size is 256 KiB.');
                setRaw(
                  new TextDecoder('utf-8', { fatal: true }).decode(
                    await f.arrayBuffer(),
                  ),
                );
                setError(null);
              } catch (err) {
                setRaw('');
                setError(err);
              }
            }}
          />
        </Field>
        <ErrorBox error={error} />
      </ActionForm>
    </Modal>
  );
}
export function EvidenceForm({ req, release, close, onSave }) {
  const auto = req.type === 'automated_test_report';
  return (
    <Modal
      title={auto ? 'Import test report' : 'Record verification'}
      close={close}
    >
      <p>{req.title}</p>
      <ActionForm
        submit={auto ? 'Import evidence' : 'Save evidence'}
        onSubmit={async (f) => {
          const file = f.get('file');
          if (auto && file.size > 512 * 1024)
            throw new Error('Maximum report size is 512 KiB.');
          await onSave(
            {
              commitSha: f.get('commitSha'),
              requirementId: req.id,
              raw: auto ? await file.text() : f.get('note'),
              filename: auto ? file.name : '',
            },
            auto,
          );
        }}
      >
        <Field label="Declared target commit">
          <input
            className="mono"
            name="commitSha"
            defaultValue={release.targetCommit}
            required
          />
        </Field>
        {auto ? (
          <Field label="Vitest JSON report">
            <input
              type="file"
              name="file"
              accept=".json,application/json"
              required
            />
          </Field>
        ) : (
          <Field
            label={
              req.id === 'rollback'
                ? 'Rollback procedure'
                : 'Self-reported review notes'
            }
          >
            <textarea
              name="note"
              minLength={20}
              maxLength={3000}
              rows={4}
              required
            />
          </Field>
        )}
        <p className="hint">
          The submitter declares the commit association. Test execution is not
          independently attested.
        </p>
      </ActionForm>
    </Modal>
  );
}
export function PolicyRows({ policy }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Release policies</h2>
        <Badge value={policy.decision} />
      </div>
      {policy.rows.map((r) => (
        <div className="policy-row" key={r.id}>
          <div>
            <b>{r.title}</b>
            <small>
              {r.reason}
              {r.blocking && r.action ? ' · ' + r.action : ''}
            </small>
          </div>
          <Badge value={r.status} />
        </div>
      ))}
    </section>
  );
}
function Report({ data, path }) {
  const [msg, setMsg] = useState('');
  async function exportData(copy) {
    try {
      const report = await api(path + '/report');
      if (copy) {
        await navigator.clipboard.writeText(
          [
            report.project.name + ' / ' + report.release.title,
            report.release.targetCommit,
            report.policy.decision,
            ...report.policy.rows.map((r) => r.title + ' — ' + r.status),
          ].join('\n'),
        );
        setMsg('Summary copied.');
      } else {
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(report, null, 2)], {
            type: 'application/json',
          }),
        );
        const a = document.createElement('a');
        a.href = url;
        a.download =
          'releaseproof-revision-' + report.release.revision + '.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setMsg('Report downloaded.');
      }
    } catch (e) {
      setMsg(e.message);
    }
  }
  return (
    <>
      <div className="panel report">
        <div className="panel-head">
          <h2>Release-readiness report</h2>
          <FileDown size={19} />
        </div>
        <dl>
          {Object.entries({
            Project: data.project.name,
            Candidate: data.release.title + ' · ' + data.release.version,
            'Base commit': data.release.baseCommit,
            'Target commit': data.release.targetCommit,
            Revision: data.release.revision,
            Fingerprint:
              data.release.snapshot?.fingerprint ?? 'Awaiting analysis',
            'Changed files': data.release.changedFiles.length,
            'Evidence items': data.evidence.length,
            'Rollback plan': data.rollbackPlan ?? 'Missing',
            Generated: formatDate(data.generatedAt),
          }).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <details>
          <summary>File mappings and dependency impact</summary>
          <p>
            {data.changedFileSummary.added} added ·{' '}
            {data.changedFileSummary.modified} modified ·{' '}
            {data.changedFileSummary.deleted} deleted
          </p>
          {data.release.snapshot?.files.map((f) => (
            <p key={f.path}>
              <code>{f.path}</code> ·{' '}
              {data.release.snapshot.components.find(
                (c) => c.id === f.componentId,
              )?.name ?? f.reason}
            </p>
          ))}
          {data.release.snapshot?.nodes.map((n) => (
            <p key={n.id}>
              {n.name} · {n.kind}
              {n.distance !== null ? ' · distance ' + n.distance : ''}
            </p>
          ))}
        </details>
        <details>
          <summary>Verification evidence and freshness</summary>
          {data.evidence.length ? (
            data.evidence.map((e) => (
              <p key={e._id}>
                {e.filename || e.type.replaceAll('_', ' ')} · {e.requirementId}{' '}
                · revision {e.revision} ·{' '}
                {e.stale
                  ? 'Stale'
                  : e.summary.passed
                    ? 'Current, passed'
                    : 'Current, failed'}
              </p>
            ))
          ) : (
            <p>No evidence submitted.</p>
          )}
        </details>
        <p>{data.trust}</p>
        <div className="actions">
          <button className="primary" onClick={() => exportData(false)}>
            <FileDown />
            Download JSON
          </button>
          <button onClick={() => exportData(true)}>
            <Copy />
            Copy summary
          </button>
        </div>
        <small role="status">{msg}</small>
      </div>
      <PolicyRows policy={data.policy} />
    </>
  );
}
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
      {tab === 'report' && <Report data={data} path={path} />}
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
