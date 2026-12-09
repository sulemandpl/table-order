// The options under a dish name, the same on My orders, the kitchen ticket and the table bill (BR3.8). Server text
// is rendered as text, never as markup.
import { optionsText, type LineLike } from './lineView.ts';

export function LineOptions({ line, testId }: { line: LineLike; testId?: string }) {
  const text = optionsText(line);
  if (text === '') return null;
  return (
    <div className="opts" data-testid={testId}>
      {text}
    </div>
  );
}

/** For screen readers: a removed line says so, since the strike-through alone is visual. */
export function RemovedNote({ line }: { line: LineLike }) {
  if (line.state !== 'removed') return null;
  return <span className="sr-only"> (removed)</span>;
}
