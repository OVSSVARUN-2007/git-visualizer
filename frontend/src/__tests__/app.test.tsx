import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';

describe('GITVERSE UI & Navigation', () => {
  it('renders dashboard with curriculum and XP metrics', () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(screen.getByRole('heading', { name: /Welcome back/i })).toBeInTheDocument();
    expect(screen.getAllByText(/18 Modules/i).length).toBeGreaterThan(0);
  });

  it('navigates to Command Explorer and filters commands', () => {
    window.history.pushState({}, '', '/commands');
    render(<App />);
    const search = screen.getByLabelText(/Search Git commands/i);
    fireEvent.change(search, { target: { value: 'cat-file' } });
    expect(screen.getAllByText('git cat-file').length).toBeGreaterThan(0);
  });

  it('navigates to Learning Roadmap and completes a lesson', () => {
    window.history.pushState({}, '', '/roadmap');
    render(<App />);
    expect(screen.getByRole('heading', { name: /Learning Roadmap — 18 Modules/i })).toBeInTheDocument();
    const markBtn = screen.getByRole('button', { name: /Mark Complete/i });
    fireEvent.click(markBtn);
    expect(screen.getByRole('button', { name: /Completed/i })).toBeInTheDocument();
  });

  it('renders Practice Arena and validates initial challenge feedback', () => {
    window.history.pushState({}, '', '/practice');
    render(<App />);
    expect(screen.getByRole('heading', { name: /Practice Arena/i })).toBeInTheDocument();
    const validateBtn = screen.getByRole('button', { name: /Validate Solution/i });
    fireEvent.click(validateBtn);
    expect(screen.getByText(/Not quite yet/i)).toBeInTheDocument();
  });
});
