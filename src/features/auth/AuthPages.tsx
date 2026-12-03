import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest, ApiClientError } from '../../api/client';

interface AuthUser {
  id: string;
  email: string;
  emailVerifiedAt: string | null;
  permissions: string[];
}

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

export function LoginPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<AuthErrorState | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    const formData = new FormData(event.currentTarget);
    try {
      await apiRequest('/auth/login', {
        method: 'POST',
        body: {
          email: formData.get('email'),
          password: formData.get('password'),
        },
      });
      navigate('/account');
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
        <label>
          Password
          <input
            autoComplete="current-password"
            name="password"
            required
            type="password"
          />
        </label>
        <div className="auth-form__aside">
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
        <AuthFeedback state={feedback} />
        <button
          className="button button--primary"
          disabled={busy}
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
      description="We’ll send a verification link before your account can sign in."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label>
          Email address
          <input autoComplete="email" name="email" required type="email" />
        </label>
        <label>
          Password
          <input
            autoComplete="new-password"
            minLength={12}
            name="password"
            required
            type="password"
          />
          <span className="field-hint">Use at least 12 characters.</span>
        </label>
        <AuthFeedback state={feedback} />
        <button
          className="button button--primary"
          disabled={busy}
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
      setFeedback({
        message: 'Your email is verified. You can now sign in.',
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
      eyebrow="Email verification"
      title="Verify your email."
      description="Use the secure link sent to your inbox to activate your account."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <AuthFeedback state={feedback} />
        <button
          className="button button--primary"
          disabled={busy || !token}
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
        <label>
          New password
          <input
            autoComplete="new-password"
            minLength={12}
            name="password"
            required
            type="password"
          />
        </label>
        <AuthFeedback state={feedback} />
        <button
          className="button button--primary"
          disabled={busy || !token}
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

export function AccountPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [feedback, setFeedback] = useState<AuthErrorState | null>(null);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest<{ user: AuthUser }>('/auth/me')
      .then((result) => {
        if (active) setUser(result.user);
      })
      .catch((error: unknown) => {
        if (active) {
          setFeedback({ message: authErrorMessage(error), isError: true });
        }
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function signOut() {
    setBusy(true);
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
      setUser(null);
      setFeedback({ message: 'You have signed out.', isError: false });
    } catch (error) {
      setFeedback({ message: authErrorMessage(error), isError: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="account-page">
      <p className="eyebrow">Your account</p>
      <h1>Account overview</h1>
      {busy && <p role="status">Loading your account…</p>}
      <AuthFeedback state={feedback} />
      {user && (
        <section className="account-card">
          <h2>Profile</h2>
          <p>{user.email}</p>
          <p>
            {user.emailVerifiedAt ? 'Email verified' : 'Email not verified'}
          </p>
          <p>
            <Link to="/account/orders">View your orders</Link>
          </p>
          {user.permissions.includes('products.read') && (
            <p>
              <Link to="/admin/products">Manage the product catalog</Link>
            </p>
          )}
          {user.permissions.includes('orders.read') && (
            <p>
              <Link to="/admin/orders">Manage orders</Link>
            </p>
          )}
          {user.permissions.includes('settings.manage') && (
            <p>
              <Link to="/admin/shipping">Manage delivery settings</Link>
            </p>
          )}
          {user.permissions.includes('promotions.manage') && (
            <p>
              <Link to="/admin/promotions">Manage promotions</Link>
            </p>
          )}
          <button
            className="button button--primary"
            disabled={busy}
            onClick={() => void signOut()}
            type="button"
          >
            Sign out
          </button>
        </section>
      )}
      {!user && !busy && (
        <Link className="button button--primary" to="/login">
          Sign in
        </Link>
      )}
    </main>
  );
}
