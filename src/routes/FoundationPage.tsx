import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { Homepage, type HomepageSection } from '../features/content/Homepage';

export function FoundationPage() {
  const [sections, setSections] = useState<HomepageSection[]>([]);
  useEffect(() => {
    let active = true;
    apiRequest<{ items: HomepageSection[] }>('/content/homepage')
      .then(({ items }) => {
        if (active) setSections(items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return <Homepage sections={sections} />;
}
