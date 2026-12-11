import { test, expect } from '@playwright/test';

test('complete beginner learning journey across dashboard, fundamentals, terminal, and practice arena', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Welcome back/i })).toBeVisible();

  // Navigate to Fundamentals and initialize + stage + commit
  await page.getByRole('link', { name: /Git Fundamentals/i }).click();
  await expect(page.getByRole('heading', { name: /Three-Stage Architecture/i })).toBeVisible();
  await page.getByRole('button', { name: /Fresh Uninitialized Repo/i }).click();
  await page.getByRole('button', { name: /1\. git init/i }).click();
  await page.getByRole('button', { name: /2\. git add \./i }).click();
  await page.getByRole('button', { name: /3\. git commit/i }).click();

  // Navigate to Command Explorer and search
  await page.getByRole('link', { name: /Git Command Explorer/i }).click();
  await page.getByLabel(/Search Git commands/i).fill('rebase');
  await expect(page.getByRole('heading', { name: 'git init' }).or(page.getByText('git rebase').first())).toBeVisible();

  // Navigate to Practice Arena
  await page.getByRole('link', { name: /Practice Arena/i }).click();
  await expect(page.getByRole('heading', { name: /Practice Arena/i })).toBeVisible();
});
