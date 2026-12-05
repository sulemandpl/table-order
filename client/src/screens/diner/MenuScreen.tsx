// Placeholder for the Menu screen. Owned by U2 (u2-diner-screens), which replaces this file (contract C6).
import type { ScreenProps } from '../../shell/DinerShell.tsx';
import './MenuScreen.css';

export default function MenuScreen(_props: ScreenProps) {
  return (
    <section className="screen-placeholder" data-testid="screen-menu" aria-labelledby="menu-screen-heading">
      <h2 id="menu-screen-heading">Menu</h2>
    </section>
  );
}
