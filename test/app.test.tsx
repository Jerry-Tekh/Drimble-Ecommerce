import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../src/app/App';

describe('storefront foundation', () => {
  it('renders the branded storefront and live catalog sections', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'NovaTrend home' })).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /a little more you/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Shop by collection' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /explore the collection/i }),
    ).toBeTruthy();
  });

  it('renders a not-found page for unknown routes', () => {
    render(
      <MemoryRouter initialEntries={['/unknown']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { name: /couldn't find that page/i }),
    ).toBeTruthy();
  });

  it('provides a labelled password login form', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByLabelText('Email address')).toBeTruthy();
    expect(screen.getByLabelText('Password')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
  });
});
