// @vitest-environment jsdom
import { beforeAll, afterEach, it, expect, vi } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from '@testing-library/react';
import { ImportForm, EvidenceForm } from '../src/ReleaseForms.jsx';
import { PolicyRows } from '../src/ReleaseReport.jsx';
import Auth from '../src/Auth.jsx';
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('switches authentication mode and displays the API error', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: false,
      status: 409,
      json: async () => ({ error: { message: 'Account already exists' } }),
    })),
  );
  render(<Auth />);
  fireEvent.click(screen.getByText('New to ReleaseProof? Create an account'));
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Example' },
  });
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: 'me@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'a long password' },
  });
  fireEvent.click(screen.getByText('Create account'));
  expect(await screen.findByRole('alert')).toHaveProperty(
    'textContent',
    'Account already exists',
  );
});
it('passes actual pasted Git data and renders import errors', async () => {
  const save = vi.fn().mockRejectedValue(new Error('Unsupported record'));
  render(<ImportForm close={() => {}} onSave={save} />);
  fireEvent.change(screen.getByLabelText('Changed files'), {
    target: { value: 'R path' },
  });
  fireEvent.click(screen.getByText('Analyze changes'));
  await waitFor(() => expect(save).toHaveBeenCalledWith('R path'));
  expect(await screen.findByRole('alert')).toHaveProperty(
    'textContent',
    'Unsupported record',
  );
});
it('associates a manual note with the declared commit and requirement', async () => {
  const save = vi.fn();
  render(
    <EvidenceForm
      req={{
        id: 'rollback',
        type: 'rollback_documentation',
        title: 'Rollback',
      }}
      release={{ targetCommit: 'aaaaaaa' }}
      close={() => {}}
      onSave={save}
    />,
  );
  fireEvent.change(screen.getByLabelText('Rollback procedure'), {
    target: { value: 'Redeploy the previous version and check health.' },
  });
  fireEvent.click(screen.getByText('Save evidence'));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        commitSha: 'aaaaaaa',
        requirementId: 'rollback',
      }),
      false,
    ),
  );
});
it('exposes stale blocking reasons and corrective action in text', () => {
  render(
    <PolicyRows
      policy={{
        decision: 'Blocked',
        rows: [
          {
            id: 'a',
            title: 'Unit tests',
            status: 'stale',
            blocking: true,
            reason: 'Old revision',
            action: 'Import current report',
          },
        ],
      }}
    />,
  );
  expect(screen.getByText('Old revision · Import current report')).toBeTruthy();
  expect(screen.getByText('stale')).toBeTruthy();
});
