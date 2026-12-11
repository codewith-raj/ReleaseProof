import { useState } from 'react';
import { FileDown, Copy } from 'lucide-react';
import { api } from './api.js';
import { Badge, formatDate } from './ui.jsx';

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
export default function ReleaseReport({ data, path }) {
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
