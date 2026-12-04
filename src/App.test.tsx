// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from './App';

describe('App', () => {
  it('renders the "Milestone Planner" heading', () => {
    render(<App />);
    const heading = screen.getByRole('heading', { name: 'Milestone Planner' });
    expect(heading).toBeTruthy();
  });
});
