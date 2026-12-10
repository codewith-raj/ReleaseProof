import { useEffect, useRef, useState } from 'react';
import {
  GitPullRequest,
  CheckCircle2,
  OctagonAlert,
  History,
  Minus,
  ChevronRight,
  X,
  LoaderCircle,
} from 'lucide-react';
export function Brand() {
  return (
    <span className="brand">
      <img src="/mark.svg" width="30" height="30" alt="" />
      Release<span>Proof</span>
    </span>
  );
}
export function Badge({ value }) {
  const good = ['Ready for review', 'passed', 'ready', 'released'].includes(
      value,
    ),
    warn = ['Requires reanalysis', 'stale'].includes(value),
    bad = ['Blocked', 'failed', 'missing'].includes(value);
  const Icon = good
    ? CheckCircle2
    : warn
      ? History
      : bad
        ? OctagonAlert
        : Minus;
  return (
    <span
      className={
        'badge ' + (good ? 'good' : warn ? 'warn' : bad ? 'bad' : 'neutral')
      }
    >
      <Icon size={13} />
      {String(value).replaceAll('_', ' ')}
    </span>
  );
}
export function ErrorBox({ error, retry }) {
  return error ? (
    <div role="alert" className="error">
      {error.message}
      {retry && <button onClick={retry}>Retry</button>}
    </div>
  ) : null;
}
export function Loading() {
  return (
    <div role="status" className="loading">
      <LoaderCircle size={18} /> Loading workspace…
    </div>
  );
}
export function Empty({ title, children }) {
  return (
    <div className="empty">
      <GitPullRequest size={26} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}
export function Heading({ eyebrow, title, description, actions }) {
  return (
    <header className="heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      <div className="actions">{actions}</div>
    </header>
  );
}
export function Modal({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="modal-head">
        <h2>{title}</h2>
        <button className="icon" aria-label="Close dialog" onClick={close}>
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function ActionForm({
  children,
  onSubmit,
  submit = 'Save',
  initialError = null,
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(initialError);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const data = new FormData(e.currentTarget);
        setBusy(true);
        setError(null);
        try {
          await onSubmit(data);
        } catch (err) {
          setError(err);
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <ErrorBox error={error} />
      <button className="primary" disabled={busy}>
        {busy ? 'Saving…' : submit}
        <ChevronRight size={16} />
      </button>
    </form>
  );
}
export const formatDate = (value) =>
  new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
