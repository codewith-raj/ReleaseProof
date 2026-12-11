import { useState } from 'react';
import { Field, ErrorBox, Modal, ActionForm } from './ui.jsx';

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
