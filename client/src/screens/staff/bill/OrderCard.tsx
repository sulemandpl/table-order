// One order on the bill (BR3.2): "Order #<n>", its status, the lines table (Item, Qty, Price, Amount) and "Subtotal".
// v2 (U5; BR3.8, BR3.11): a row's options under the name; a removed row struck through at $0.00.
import type { BillView } from './billView.ts';

export function OrderCard({ order }: { order: BillView['orders'][number] }) {
  const headingId = `bill-order-${order.number}`;
  return (
    <article
      className={`bill-order bill-card${order.chip.open ? ' open' : ''}`}
      aria-labelledby={headingId}
      data-testid={`bill-order-${order.number}`}
      data-status={order.status}
    >
      <div className="top">
        <h2 id={headingId} className="num">
          Order #{order.number}
        </h2>
        <span className={`chip chip-${order.chip.tone}`} data-testid={`bill-order-status-${order.number}`}>
          <span className="ico" aria-hidden="true">
            {order.chip.icon}
          </span>
          {order.chip.text}
        </span>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col" className="r">
              Qty
            </th>
            <th scope="col" className="r">
              Price
            </th>
            <th scope="col" className="r">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {order.rows.map((row, index) => (
            <tr key={`${row.name}-${index}`} className={row.removed ? 'removed' : undefined} data-testid={`bill-row-${order.number}-${index}`}>
              <td>
                {row.name}
                {row.removed && <span className="sr-only"> (removed)</span>}
                {row.label && !row.removed && <span className="chip chip-changed u8-bill-label">{row.label}</span>}
                {row.options && <div className="opts">{row.options}</div>}
                {row.note && <div className="opts u8-bill-note">{row.note}</div>}
                {row.label && row.removed && <div className="opts u8-bill-label">{row.label}</div>}
              </td>
              <td className="r">{row.quantity}</td>
              <td className="r">{row.price}</td>
              <td className="r">{row.amount}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>Subtotal</td>
            <td className="r" data-testid={`bill-order-subtotal-${order.number}`}>
              {order.subtotal}
            </td>
          </tr>
        </tfoot>
      </table>
    </article>
  );
}
