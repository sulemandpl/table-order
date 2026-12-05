// Notice (interaction-spec): an icon, a bold title and a plain sentence. Errors use role="alert" (BR4.2).
import type { ReactNode } from 'react';

export function Notice({
  tone,
  title,
  body,
  testId,
  children,
}: {
  tone: 'error' | 'success' | 'info';
  title?: string;
  body: string;
  testId?: string;
  children?: ReactNode;
}) {
  const icon = tone === 'error' ? '⚠️' : tone === 'success' ? '✓' : 'ℹ️';
  return (
    <div className={`notice notice-${tone} bill-notice`} role={tone === 'error' ? 'alert' : 'status'} data-testid={testId}>
      <span className="ico" aria-hidden="true">
        {icon}
      </span>
      <div>
        {title && <strong>{title}</strong>}
        <p>{body}</p>
        {children}
      </div>
    </div>
  );
}
