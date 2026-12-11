import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';

describe('GITVERSE UI & Navigation', () => {
  it('renders dashboard with curriculum and XP metrics', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(await screen.findByRole('heading', { name: /Welcome back/i })).toBeInTheDocument();
    expect(screen.getAllByText(/18 Modules/i).length).toBeGreaterThan(0);
  });

  it('navigates to Command Explorer and filters commands', async () => {
    window.history.pushState({}, '', '/commands');
    render(<App />);
    const search = await screen.findByLabelText(/Search Git commands/i);
    fireEvent.change(search, { target: { value: 'cat-file' } });
    expect(screen.getAllByText('git cat-file').length).toBeGreaterThan(0);
  });

  it('navigates to Learning Roadmap and completes a lesson', async () => {
    window.history.pushState({}, '', '/roadmap');
    render(<App />);
    expect(await screen.findByRole('heading', { name: /Learning Roadmap — 18 Modules/i })).toBeInTheDocument();
    const markBtn = screen.getByRole('button', { name: /Mark Complete/i });
    fireEvent.click(markBtn);
    expect(screen.getByRole('button', { name: /Completed/i })).toBeInTheDocument();
  });

  it('renders Practice Arena and validates initial challenge feedback', async () => {
    window.history.pushState({}, '', '/practice');
    render(<App />);
    expect(await screen.findByRole('heading', { name: /Practice Arena/i })).toBeInTheDocument();
    const validateBtn = screen.getByRole('button', { name: /Validate Solution/i });
    fireEvent.click(validateBtn);
    expect(screen.getByText(/Not quite yet/i)).toBeInTheDocument();
  });

  it('opens Quick Jump Command Palette on button click', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);
    await screen.findByRole('heading', { name: /Welcome back/i });
    const btn = screen.getByRole('button', { name: /Open quick command palette/i });
    fireEvent.click(btn);
    expect(screen.getByLabelText(/Search GITVERSE/i)).toBeInTheDocument();
  });

  it('renders Files & Experiments Lab, creates a file, and runs an experiment', async () => {
    window.history.pushState({}, '', '/experiments');
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: /Files & Git Command Experiments Studio/i })
    ).toBeInTheDocument();

    const fileInput = screen.getByLabelText(/New file path/i);
    fireEvent.change(fileInput, { target: { value: 'src/experiment.ts' } });
    fireEvent.click(screen.getByRole('button', { name: /^Create$/i }));
    expect(screen.getAllByText('src/experiment.ts').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Run Complete Experiment/i }));
    expect(screen.getByText(/Experiment Command Journal/i)).toBeInTheDocument();

    // Test interactive Bisect Lab & Hooks Lab inside Experiments Studio
    fireEvent.click(screen.getByRole('button', { name: /Launch 6-Commit Bisect Lab/i }));
    expect(screen.getByText(/Checked-out test commit/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Test Secret Block/i }));
    expect(screen.getAllByText(/pre-commit/i).length).toBeGreaterThan(0);
  });

  it('renders Collaboration Multi-Dev Remote Sync simulator', async () => {
    window.history.pushState({}, '', '/collaboration');
    render(<App />);
    expect(await screen.findByText(/Alice vs Bob vs Origin/i, {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it('renders Internals Packfile Delta Compression visualizer', async () => {
    window.history.pushState({}, '', '/internals');
    render(<App />);
    expect(
      await screen.findByText(/Loose Objects vs Packfile Delta Compression/i, {}, { timeout: 3000 })
    ).toBeInTheDocument();
  });

  it('renders GITVERSE Mastery Certification Exam', async () => {
    window.history.pushState({}, '', '/exam');
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: /GITVERSE Mastery Certification Exam/i }, { timeout: 3000 })
    ).toBeInTheDocument();
  });

  it('renders Easy Start 5-Min Plain English Guide and runs story step', async () => {
    window.history.pushState({}, '', '/easy-guide');
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: /Understand Git in Plain English/i }, { timeout: 3000 })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /1\. Put file in Box/i }));
    expect(screen.getByText(/Step 1 done/i)).toBeInTheDocument();
  });
});
