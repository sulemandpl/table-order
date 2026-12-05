// The run-once menu seed (BR1.3): 4 categories, 12 items, USD prices in cents.
// Names, descriptions and emoji come from the refined mockup menu.html.

export const SEED_CATEGORIES = [
  { id: 'starters', name: 'Starters', position: 1 },
  { id: 'mains', name: 'Mains', position: 2 },
  { id: 'desserts', name: 'Desserts', position: 3 },
  { id: 'drinks', name: 'Drinks', position: 4 },
] as const;

export const SEED_ITEMS = [
  { id: 'tomato-bruschetta', categoryId: 'starters', position: 1, name: 'Tomato Bruschetta', description: 'Grilled bread, ripe tomatoes, basil and olive oil.', priceCents: 650, image: '🍅' },
  { id: 'crispy-calamari', categoryId: 'starters', position: 2, name: 'Crispy Calamari', description: 'Lightly fried squid with lemon and garlic mayo.', priceCents: 800, image: '🦑' },
  { id: 'garden-soup', categoryId: 'starters', position: 3, name: 'Garden Soup', description: 'Seasonal vegetables, slow-cooked, with warm bread.', priceCents: 550, image: '🥣' },
  { id: 'margherita-pizza', categoryId: 'mains', position: 1, name: 'Margherita Pizza', description: 'Tomato, mozzarella and fresh basil on a thin crust.', priceCents: 1200, image: '🍕' },
  { id: 'chicken-burger', categoryId: 'mains', position: 2, name: 'Chicken Burger', description: 'Grilled chicken, lettuce and house sauce, with fries.', priceCents: 1350, image: '🍔' },
  { id: 'mushroom-risotto', categoryId: 'mains', position: 3, name: 'Mushroom Risotto', description: 'Creamy arborio rice with wild mushrooms and parmesan.', priceCents: 1400, image: '🍄' },
  { id: 'chocolate-lava-cake', categoryId: 'desserts', position: 1, name: 'Chocolate Lava Cake', description: 'Warm chocolate cake with a molten centre.', priceCents: 700, image: '🍫' },
  { id: 'lemon-cheesecake', categoryId: 'desserts', position: 2, name: 'Lemon Cheesecake', description: 'Baked cheesecake with a zesty lemon top.', priceCents: 650, image: '🍰' },
  { id: 'vanilla-ice-cream', categoryId: 'desserts', position: 3, name: 'Vanilla Ice Cream', description: 'Two scoops with a crisp wafer.', priceCents: 450, image: '🍨' },
  { id: 'fresh-lemonade', categoryId: 'drinks', position: 1, name: 'Fresh Lemonade', description: 'Squeezed to order, lightly sweet.', priceCents: 400, image: '🍋' },
  { id: 'iced-coffee', categoryId: 'drinks', position: 2, name: 'Iced Coffee', description: 'Cold brew over ice, with milk if you like.', priceCents: 450, image: '☕' },
  { id: 'sparkling-water', categoryId: 'drinks', position: 3, name: 'Sparkling Water', description: 'Chilled, with a slice of lime.', priceCents: 300, image: '💧' },
] as const;
