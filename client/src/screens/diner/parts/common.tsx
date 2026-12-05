// Small parts the three diner screens share: the notice, the empty state and the polite announcer.
import type { ReactNode } from 'react';

export function Notice({
  kind,
  icon,
  title,
  text,
  children,
  testId,
}: {
  kind: 'error' | 'info' | 'success';
  icon: string;
  title: string;
  text: string;
  children?: ReactNode;
  testId?: string;
}) {
  return (
    <div className={`notice notice-${kind} u2-notice`} role="alert" data-testid={testId}>
      <span className="ico" aria-hidden="true">
        {icon}
      </span>
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
  testId,
}: {
  icon: string;
  title: string;
  text: string;
  action?: ReactNode;
  testId?: string;
}) {
  return (
    <div className="empty" data-testid={testId}>
      <div className="art" aria-hidden="true">
        {icon}
      </div>
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  );
}

/** A visually hidden polite live region for short announcements (BR4.3). */
export function Announcer({ text, testId }: { text: string; testId?: string }) {
  return (
    <p className="sr-only" role="status" aria-live="polite" data-testid={testId}>
      {text}
    </p>
  );
}

/** True when the device asks for reduced motion (BR4.2). */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
