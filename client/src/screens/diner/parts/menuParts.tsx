// The Menu screen's parts (interaction-spec: CategoryPills, MenuItemCard with AddPill, CartSummaryBar).
// v2 (U5): the design system's card (tinted art, the options hint, the menu-card slot for U6's marks).
import { Link } from 'react-router-dom';
import { optionsHint } from '../../../menu/optionsView.ts';
import { Slot } from '../../../slots/Slot.tsx';
import { money } from './format.ts';
import { addPillState, type Category, type MenuItem } from './menuView.ts';

/** BR1.2: the sticky pill bar; a pill scrolls to its category, and the one on screen is filled. */
export function CategoryPills({
  categories,
  activeIndex,
  onSelect,
}: {
  categories: Array<Pick<Category, 'id' | 'name'>>;
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  return (
    <nav className="pills" aria-label="Menu categories" data-testid="category-pills">
      {categories.map((category, index) => (
        <a
          key={category.id}
          className="pill"
          href={`#cat-${category.id}`}
          aria-current={index === activeIndex ? 'true' : 'false'}
          data-testid={`pill-${category.id}`}
          onClick={(event) => {
            event.preventDefault();
            onSelect(index);
          }}
        >
          {category.name}
        </a>
      ))}
    </nav>
  );
}

export function SkeletonPills() {
  return (
    <div className="pills" aria-hidden="true" data-testid="category-pills-loading">
      {[88, 72, 90, 72].map((width, index) => (
        <span key={index} className="skel u2-skel-pill" style={{ width }} />
      ))}
    </div>
  );
}

/** BR1.1, BR1.4, BR1.5: image left, then name, description, price, and the "+ Add" pill at the far right. */
export function MenuItemCard({
  item,
  inCart,
  locked = false,
  onAdd,
  tableId = 0,
}: {
  item: MenuItem;
  inCart: number;
  /** v2: passed to the menu-card slot (C15). */
  tableId?: number;
  /** BR2.8: an order is being sent from this table's cart. */
  locked?: boolean;
  onAdd: (item: MenuItem) => void;
}) {
  const pill = addPillState(item, inCart, locked);
  const noteId = `note-${item.id}`;
  const hint = item.soldOut ? null : optionsHint(item.optionGroups);
  return (
    <article className={`item${item.soldOut ? ' soldout' : ''}`} data-testid={`menu-item-${item.id}`} data-sold-out={item.soldOut ? 'true' : 'false'}>
      <div className={`art ${item.categoryId}`} role="img" aria-label={item.name}>
        {item.image}
      </div>
      <div className="body">
        <h3>{item.name}</h3>
        <p className="desc">{item.description}</p>
        <div className="marks">
          <Slot name="menu-card" tableId={tableId} item={item} />
        </div>
        {hint && (
          <p className="opts-hint" data-testid={`opts-hint-${item.id}`}>
            {hint}
          </p>
        )}
        <div className="price-row">
          <span className="price">{money(item.priceCents)}</span>
          {pill.note && (
            <span className="incart" id={noteId} data-testid={`in-cart-${item.id}`}>
              {pill.note}
            </span>
          )}
          <button
            className="add"
            type="button"
            disabled={pill.disabled}
            aria-label={pill.ariaLabel}
            aria-describedby={pill.disabled && pill.note ? noteId : undefined}
            data-testid={`add-${item.id}`}
            onClick={() => onAdd(item)}
          >
            {pill.soldOut ? (
              <>
                <span aria-hidden="true">⊘</span> {pill.text}
              </>
            ) : (
              pill.text
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

export function SkeletonCards({ count = 3 }: { count?: number }) {
  const widths = [60, 50, 66, 55];
  return (
    <>
      <div className="skel u2-skel-heading" aria-hidden="true" />
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="item" aria-hidden="true">
          <div className="art skel" />
          <div className="body">
            <div className="skel" style={{ height: 16, width: `${widths[index % widths.length]}%` }} />
            <div className="skel" style={{ height: 12, width: '85%', marginTop: 8 }} />
            <div className="skel" style={{ height: 32, width: '100%', marginTop: 12, borderRadius: 999 }} />
          </div>
        </div>
      ))}
    </>
  );
}

/** BR1.6: "View cart · N items · $x.xx", just above the tab bar. */
export function CartSummaryBar({ tableId, meta }: { tableId: number; meta: string }) {
  return (
    <div className="summary" data-testid="cart-summary">
      <Link className="btn btn-primary" to={`/table/${tableId}/cart`} data-testid="view-cart">
        <span>View cart</span>
        <span className="meta num" data-testid="cart-summary-meta">
          {meta}
        </span>
      </Link>
    </div>
  );
}
