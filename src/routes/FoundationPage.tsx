import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Homepage, type HomepageSection } from '../features/content/Homepage';

export function FoundationPage() {
  const [sections, setSections] = useState<HomepageSection[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    apiRequest<{ items: HomepageSection[] }>('/content/homepage')
      .then(({ items }) => {
        if (active) setSections(items);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (sections === null && !error) {
    return <LoadingSpinner label="Loading homepage content" size="page" />;
  }

  if (error) {
    return (
      <main className="home-page">
        <p className="catalog-state catalog-state--error" role="alert">
          Homepage content could not be loaded. Please refresh to try again.
        </p>
      </main>
    );
  }

  return <Homepage sections={sections ?? []} />;
}
