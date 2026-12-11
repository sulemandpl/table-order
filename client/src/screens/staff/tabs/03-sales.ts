// The Sales tab (C15 StaffTabs; U9; BR30.1): "Sales" at /staff/sales, after ★ Specials (order 2). A day's visits
// open at /staff/sales/<YYYY-MM-DD> (BR30.2). Like every staff page it shows the PIN screen until signed in.
import SalesScreen from '../sales/SalesScreen.tsx';

export default { label: 'Sales', path: '/staff/sales', order: 3, Screen: SalesScreen };
