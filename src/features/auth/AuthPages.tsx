import { useState, type FormEvent } from 'react';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest, ApiClientError } from '../../api/client';
import { canAccessAdmin } from '../dashboard/DashboardShell';

interface AuthErrorState {
  message: string;
  isError: boolean;
}

function AuthLayout({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <p className="eyebrow">{eyebrow}</p>
        <h1 id="auth-title">{title}</h1>
        <p className="auth-card__description">{description}</p>
        {children}
      </section>
    </main>
  );
}

function AuthFeedback({ state }: { state: AuthErrorState | null }) {
  if (!state) return null;
  return (
    <p
      className={`auth-feedback${state.isError ? ' auth-feedback--error' : ''}`}
      role={state.isError ? 'alert' : 'status'}
    >
      {state.message}
    </p>
  );
}

function authErrorMessage(error: unknown) {
  return error instanceof ApiClientError
    ? error.message
    : 'We could not complete that request. Please try again.';
}

function PasswordField({
  label,
  name,
  autoComplete,
  minLength,
}: {
  label: string;
  name: string;
  autoComplete: string;
  minLength?: number;
}) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <label className="auth-password-field">
      {label}
      <span className="auth-password-field__control">
        <input
          autoComplete={autoComplete}
          minLength={minLength}
          name={name}
          required
          type={isVisible ? 'text' : 'password'}
        />
        <button
          aria-label={`${isVisible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          aria-pressed={isVisible}
          className="auth-password-field__toggle"
          onClick={() => setIsVisible((visible) => !visible)}
          type="button"
        >
          {isVisible ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
        </button>
      </span>
    </label>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('returnTo') === '/checkout' ? '/checkout' : null;
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<AuthErrorState | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    const formData = new FormData(event.currentTarget);
    try {
      const { user } = await apiRequest<{
        user: { roles: string[]; permissions: string[] };
      }>('/auth/login', {
        method: 'POST',
        body: {
          email: formData.get('email'),
          password: formData.get('password'),
        },
      });
      await apiRequest('/cart/merge', { method: 'POST' });
      navigate(
        returnTo ?? (canAccessAdmin(user.roles, user.permissions) ? '/admin' : '/account'),
        { replace: true },
      );
    } catch (error) {
      setFeedback({ message: authErrorMessage(error), isError: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to your account."
      description="Access your orders, saved items and account details."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label>
          Email address
          <input autoComplete="email" name="email" required type="email" />
        </label>
        <PasswordField
          autoComplete="current-password"
          label="Password"
          name="password"
        />
        <div className="auth-form__aside">
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
        <AuthFeedback state={feedback} />
        <button
          className="button button--primary"
          disabled={busy}
          aria-busy={busy}
          type="submit"
        >
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="auth-switch">
        New to NovaTrend? <Link to="/register">Create an account</Link>
      </p>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('returnTo') === '/checkout' ? '/checkout' : undefined;
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<AuthErrorState | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    const formData = new FormData(event.currentTarget);
    try {
      const result = await apiRequest<{ message: string }>('/auth/register', {
        method: 'POST',
        body: {
          email: formData.get('email'),
          password: formData.get('password'),
          ...(returnTo ? { returnTo } : {}),
        },
      });
      setFeedback({ message: result.message, isError: false });
    } catch (error) {
      setFeedback({ message: authErrorMessage(error), isError: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Join NovaTrend"
      title="Create your account."
      description={returnTo
        ? 'We’ll email you a verification link, then continue you to checkout.'
        : 'We’ll send a verification link before your account can sign in.'}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label>
          Email address
          <input autoComplete="email" name="email" required type="email" />
        </label>
        <div className="auth-password-field-group">
          <PasswordField
            autoComplete="new-password"
            label="Password"
            minLength={12}
            name="password"
          />
          <span className="field-hint">Use at least 12 characters.</span>
        </div>
        <AuthFeedback state={feedback} />
        <button
          className="button button--primary"
          disabled={busy}
          aria-busy={busy}
          type="submit"
        >
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<AuthErrorState | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    const formData = new FormData(event.currentTarget);
    try {
      const result = await apiRequest<{ message: string }>(
        '/auth/password/forgot',
        {
          method: 'POST',
          body: { email: formData.get('email') },
        },
      );
      setFeedback({ message: result.message, isError: false });
    } catch (error) {
      setFeedback({ message: authErrorMessage(error), isError: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Reset your password."
      description="Enter your email and we’ll send a secure reset link if the account exists."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label>
          Email address
          <input autoComplete="email" name="email" required type="email" />
        </label>
        <AuthFeedback state={feedback} />
        <button
          className="button button--primary"
          disabled={busy}
          aria-busy={busy}
          type="submit"
        >
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
      <p className="auth-switch">
        Remembered your password? <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const returnTo = searchParams.get('returnTo') === '/checkout' ? '/checkout' : null;
  const token = searchParams.get('token');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<AuthErrorState | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      setFeedback({
        message: 'The verification link is incomplete.',
        isError: true,
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await apiRequest('/auth/verify-email', {
        method: 'POST',
        body: { token },
      });
      await apiRequest('/cart/merge', { method: 'POST' });
      navigate(returnTo ?? '/account', { replace: true });
    } catch (error) {
      setFeedback({ message: authErrorMessage(error), isError: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Email verification"
      title="Verify your email."
      description="Use the secure link sent to your inbox to activate your account."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <AuthFeedback state={feedback} />
        <button
          className="button button--primary"
          disabled={busy || !token}
          aria-busy={busy}
          type="submit"
        >
          {busy ? 'Verifying…' : 'Verify email'}
        </button>
      </form>
      <p className="auth-switch">
        <Link to="/login">Return to sign in</Link>
      </p>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<AuthErrorState | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      setFeedback({ message: 'The reset link is incomplete.', isError: true });
      return;
    }
    setBusy(true);
    setFeedback(null);
    const formData = new FormData(event.currentTarget);
    try {
      await apiRequest('/auth/password/reset', {
        method: 'POST',
        body: { token, password: formData.get('password') },
      });
      setFeedback({
        message: 'Your password has been updated. Sign in to continue.',
        isError: false,
      });
    } catch (error) {
      setFeedback({ message: authErrorMessage(error), isError: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Choose a new password."
      description="Use a unique password with at least 12 characters."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <PasswordField
          autoComplete="new-password"
          label="New password"
          minLength={12}
          name="password"
        />
        <AuthFeedback state={feedback} />
        <button
          className="button button--primary"
          disabled={busy || !token}
          aria-busy={busy}
          type="submit"
        >
          {busy ? 'Updating…' : 'Update password'}
        </button>
      </form>
      <p className="auth-switch">
        <Link to="/login">Return to sign in</Link>
      </p>
    </AuthLayout>
  );
}
