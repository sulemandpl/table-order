// Placeholder for the Kitchen board screen. Owned by U3 (u3-kitchen-board), which replaces this file (contract C6).
import type { ScreenProps } from '../../shell/DinerShell.tsx';
import './KitchenBoardScreen.css';

export default function KitchenBoardScreen(_props: ScreenProps) {
  return (
    <section className="screen-placeholder" data-testid="screen-board" aria-labelledby="board-screen-heading">
      <h2 id="board-screen-heading">Kitchen board</h2>
    </section>
  );
}
