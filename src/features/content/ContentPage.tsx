import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiClientError, apiRequest } from '../../api/client';
import { LoadingSpinner } from '../../components/LoadingSpinner';

interface PublishedPage {
  slug: string;
  title: string;
  content: unknown;
  metaTitle: string | null;
  metaDescription: string | null;
  publishedAt: string | null;
}

function paragraphs(content: unknown): string[] {
  if (
    typeof content !== 'object' ||
    content === null ||
    Array.isArray(content) ||
    !('blocks' in content) ||
    !Array.isArray(content.blocks)
  )
    return [];
  return content.blocks.flatMap((block) => {
    if (
      typeof block === 'object' &&
      block !== null &&
      !Array.isArray(block) &&
      'type' in block &&
      block.type === 'paragraph' &&
      'text' in block &&
      typeof block.text === 'string'
    )
      return [block.text];
    return [];
  });
}

export function ContentPage() {
  const { slug = '' } = useParams();
  const [page, setPage] = useState<PublishedPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true);
    setPage(null);
    setError('');
    apiRequest<{ page: PublishedPage }>(
      `/content/pages/${encodeURIComponent(slug)}`,
    )
      .then(({ page: result }) => {
        if (active) setPage(result);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof ApiClientError
              ? reason.message
              : 'This page is unavailable.',
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);
  if (loading)
    return (
      <LoadingSpinner label="Loading page" size="page" />
    );
  if (!page)
    return (
      <main className="page-message">
        <p className="eyebrow">Store information</p>
        <h1>We couldn’t load this page.</h1>
        <p role="alert">{error}</p>
        <Link className="button button--primary" to="/">
          Back to the store
        </Link>
      </main>
    );
  return (
    <main className="content-page">
      <p className="eyebrow">NovaTrend</p>
      <h1>{page.title}</h1>
      <div className="content-page__body">
        {paragraphs(page.content).map((paragraph, index) => (
          <p key={`${index}-${paragraph.slice(0, 24)}`}>{paragraph}</p>
        ))}
      </div>
    </main>
  );
}
