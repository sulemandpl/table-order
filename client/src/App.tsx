// The screen routes (contract C6). Each screen is its own file, so each Unit edits only its own.
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { DinerShell } from './shell/DinerShell.tsx';
import { StaffShell } from './shell/StaffShell.tsx';
import MenuScreen from './screens/diner/MenuScreen.tsx';
import CartScreen from './screens/diner/CartScreen.tsx';
import MyOrdersScreen from './screens/diner/MyOrdersScreen.tsx';
import KitchenBoardScreen from './screens/staff/KitchenBoardScreen.tsx';
import TableBillScreen from './screens/staff/TableBillScreen.tsx';
import { staffTabs } from './staff/staffTabs.ts';

function NotFoundPage() {
  return (
    <main className="empty" id="main" data-testid="page-not-found">
      <div className="art" aria-hidden="true">🔎</div>
      <h1 className="not-found-title">Page not found</h1>
      <p>Diners open their table's link; staff open the kitchen board.</p>
      <Link className="btn btn-secondary" to="/staff" data-testid="go-to-board">
        Kitchen board
      </Link>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/staff" replace />} />
        <Route path="/table/:tableId" element={<DinerShell screen="menu" Screen={MenuScreen} />} />
        <Route path="/table/:tableId/cart" element={<DinerShell screen="cart" Screen={CartScreen} />} />
        <Route path="/table/:tableId/orders" element={<DinerShell screen="orders" Screen={MyOrdersScreen} />} />
        <Route path="/staff" element={<StaffShell screen="board" Screen={KitchenBoardScreen} />} />
        <Route path="/staff/tables/:tableId" element={<StaffShell screen="bill" Screen={TableBillScreen} />} />
        {/* v2 (C15): every other staff tab, found in screens/staff/tabs/ (U6's Specials, U9's Sales and Ratings).
            U9 [Q1]: "<path>/*" matches the tab's own path and the paths under it (/staff/sales/2026-12-08), as one
            route, so moving between them keeps the shell; the Kitchen board keeps its exact route above. */}
        {staffTabs()
          .filter((tab) => tab.path !== '/staff')
          .map((tab) => (
            <Route key={tab.path} path={`${tab.path}/*`} element={<StaffShell screen="tab" Screen={tab.Screen} title={tab.label} />} />
          ))}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
