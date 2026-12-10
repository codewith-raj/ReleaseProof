import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  GitBranch,
  ArrowRight,
  Layers3,
  Network,
  Box,
  ShieldCheck,
} from 'lucide-react';
import { api, cache } from './api.js';
import { Brand, Field, ErrorBox } from './ui.jsx';
function Blueprint() {
  return (
    <figure
      className="blueprint"
      aria-label="Illustrative dependency map showing a shared library connected to an API and its web client"
    >
      <div className="blueprint-title">
        <Network size={15} /> Dependency map <span>EXAMPLE</span>
      </div>
      <div className="plot">
        <svg
          viewBox="0 0 480 180"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M90 90H180 Q190 90 190 80V55 Q190 45 200 45H340 M190 85V125 Q190 135 200 135H340"
            fill="none"
            stroke="#4f9e96"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
        </svg>
        <span className="plot-node one">
          <Box />
          Shared library
        </span>
        <span className="plot-node two">
          <Layers3 />
          Service API
        </span>
        <span className="plot-node three">
          <GitBranch />
          Web client
        </span>
      </div>
      <figcaption>
        <i />
        Changed component <i />
        Potential dependent
      </figcaption>
    </figure>
  );
}
export default function Auth() {
  const [newAccount, setNew] = useState(false),
    [error, setError] = useState(null);
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
    reset,
  } = useForm();
  return (
    <main className="auth">
      <div className="auth-info">
        <Brand />
        <section>
          <div className="eyebrow">
            <span className="line" /> RELEASE INTELLIGENCE
          </div>
          <h1>
            Don’t just approve a release.
            <br />
            <em>Prove it’s ready.</em>
          </h1>
          <p>
            Trace a change through your dependencies and see the evidence behind
            every release decision.
          </p>
          <Blueprint />
        </section>
        <small>
          ReleaseProof <span> / </span> Engineering workspace
        </small>
      </div>
      <section className="auth-card">
        <ShieldCheck className="auth-icon" size={35} />
        <h2>{newAccount ? 'Create your workspace' : 'Welcome back'}</h2>
        <p>
          {newAccount
            ? 'Create an account to verify your first release.'
            : 'Sign in to your release workspace.'}
        </p>
        <form
          onSubmit={handleSubmit(async (data) => {
            setError(null);
            try {
              if (!z.email().safeParse(data.email).success)
                throw new Error('Enter a valid email address.');
              const user = await api(
                '/auth/' + (newAccount ? 'register' : 'login'),
                'POST',
                data,
              );
              cache.setQueryData(['/auth/me'], user);
            } catch (err) {
              setError(err);
            }
          })}
        >
          {newAccount && (
            <Field label="Name">
              <input
                autoComplete="name"
                maxLength="100"
                required
                {...register('name', { shouldUnregister: true })}
              />
            </Field>
          )}
          <Field label="Email address">
            <input
              type="email"
              autoComplete="username"
              required
              {...register('email')}
            />
          </Field>
          <Field label="Password">
            <input
              type="password"
              autoComplete={newAccount ? 'new-password' : 'current-password'}
              required
              minLength={newAccount ? 10 : 1}
              {...register('password')}
            />
          </Field>
          {newAccount && (
            <small>Use at least 10 characters, up to 72 UTF-8 bytes.</small>
          )}
          <ErrorBox error={error} />
          <button className="primary wide" disabled={isSubmitting}>
            {isSubmitting
              ? 'Please wait…'
              : newAccount
                ? 'Create account'
                : 'Sign in'}
            <ArrowRight size={16} />
          </button>
        </form>
        <button
          className="text-button"
          onClick={() => {
            setNew(!newAccount);
            setError(null);
            reset();
          }}
        >
          {newAccount
            ? 'Already registered? Sign in'
            : 'New to ReleaseProof? Create an account'}
        </button>
      </section>
    </main>
  );
}
