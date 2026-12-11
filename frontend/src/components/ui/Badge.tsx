import React from 'react';
import { cn } from '@/lib/utils';

export type BadgeTone = 'neutral' | 'orange' | 'green' | 'blue' | 'yellow' | 'red' | 'purple';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)]',
  orange: 'bg-[var(--git-orange-soft)] text-[var(--git-orange)] border-transparent',
  green: 'bg-[var(--git-green-soft)] text-[var(--git-green)] border-transparent',
  blue: 'bg-[var(--git-blue-soft)] text-[var(--git-blue)] border-transparent',
  yellow: 'bg-[var(--git-yellow-soft)] text-[var(--git-yellow)] border-transparent',
  red: 'bg-[var(--git-red-soft)] text-[var(--git-red)] border-transparent',
  purple: 'bg-[var(--git-purple-soft)] text-[var(--git-purple)] border-transparent',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ tone = 'neutral', className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap',
        toneClasses[tone],
        className
      )}
      {...props}
    />
  );
}
