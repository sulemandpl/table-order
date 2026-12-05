// The "Still open" box (BR3.3): one line per open order, such as "Order #17 is Pending".
export function StillOpenBox({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <div className="open-list" role="note" data-testid="still-open">
      <strong>
        <span aria-hidden="true">⏳</span> Still open
      </strong>
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}
