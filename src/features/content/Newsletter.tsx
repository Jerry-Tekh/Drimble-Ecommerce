import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiClientError, apiRequest } from '../../api/client';

function errorMessage(error: unknown) {
  return error instanceof ApiClientError
    ? error.message
    : 'We could not complete that request. Please try again.';
}

export function NewsletterSignup({
  title = 'A little note from NovaTrend',
  body = 'Get occasional updates about new arrivals and store news. Confirm your email before we add you.',
}: {
  title?: string;
  body?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await apiRequest<{ message: string }>(
        '/newsletter/subscribe',
        {
          method: 'POST',
          body: {
            email: data.get('email'),
            consent: data.get('consent') === 'on',
            website: data.get('website'),
          },
        },
      );
      setMessage(result.message);
      form.reset();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="newsletter-signup" aria-labelledby="newsletter-heading">
      <div>
        <p className="eyebrow">The NovaTrend note</p>
        <h2 id="newsletter-heading">{title}</h2>
        <p>{body}</p>
      </div>
      <form
        className="newsletter-signup__form"
        onSubmit={(event) => void submit(event)}
      >
        <label className="visually-hidden" htmlFor="newsletter-email">
          Email address
        </label>
        <input
          id="newsletter-email"
          autoComplete="email"
          maxLength={320}
          name="email"
          placeholder="Email address"
          required
          type="email"
        />
        <label className="newsletter-signup__consent">
          <input name="consent" required type="checkbox" />
          <span>
            I agree to receive store updates by email. I can unsubscribe at any
            time.
          </span>
        </label>
        <label className="newsletter-signup__honeypot" aria-hidden="true">
          Leave this field empty
          <input autoComplete="off" name="website" tabIndex={-1} />
        </label>
        <button
          className="button button--primary"
          disabled={busy}
          aria-busy={busy}
          type="submit"
        >
          {busy ? 'Sending…' : 'Sign up'}
        </button>
        {message && (
          <p className="dashboard-success" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="dashboard-alert" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}

function NewsletterTokenPage({ mode }: { mode: 'confirm' | 'unsubscribe' }) {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const action =
    mode === 'confirm' ? 'Confirm subscription' : 'Unsubscribe email';

  async function submit() {
    if (!token) {
      setError(
        'This link is incomplete. Return to the homepage and try again.',
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest<{ message: string }>(
        `/newsletter/${mode}`,
        {
          method: 'POST',
          body: { token },
        },
      );
      setMessage(result.message);
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="newsletter-token-page">
      <p className="eyebrow">Email preferences</p>
      <h1>
        {mode === 'confirm'
          ? 'Confirm your subscription'
          : 'Unsubscribe from updates'}
      </h1>
      <p>
        {mode === 'confirm'
          ? 'Confirm that you want to receive occasional NovaTrend store updates.'
          : 'You can stop receiving NovaTrend store updates here.'}
      </p>
      {message ? (
        <p className="dashboard-success" role="status">
          {message}
        </p>
      ) : (
        <button
          className="button button--primary"
          disabled={busy}
          aria-busy={busy}
          onClick={() => void submit()}
          type="button"
        >
          {busy ? 'Please wait…' : action}
        </button>
      )}
      {error && (
        <p className="dashboard-alert" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}

export function NewsletterConfirmationPage() {
  return <NewsletterTokenPage mode="confirm" />;
}

export function NewsletterUnsubscribePage() {
  return <NewsletterTokenPage mode="unsubscribe" />;
}
