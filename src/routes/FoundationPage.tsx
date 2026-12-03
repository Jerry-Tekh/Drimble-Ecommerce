import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { HomePage } from '../features/catalog/CatalogPages';

interface HomepageSection {
  key: string;
  title: string;
  body: string;
}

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
  return (
    <>
      {sections.length > 0 && (
        <aside
          className="cms-homepage-sections"
          aria-label="Store announcements"
        >
          {sections.map((section) => (
            <section key={section.key}>
              <h2>{section.title}</h2>
              <p>{section.body}</p>
            </section>
          ))}
        </aside>
      )}
      <HomePage />
    </>
  );
}
