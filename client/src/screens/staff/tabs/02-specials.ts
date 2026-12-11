// The Specials tab (C15 StaffTabs; U6; BR15.1 [Q7]): "★ Specials" at /staff/specials, right after the Kitchen board
// (order 1); U9 uses 3 and 4. Like every staff page it shows the PIN screen until signed in.
import SpecialsScreen from '../specials/SpecialsScreen.tsx';

export default { label: '★ Specials', path: '/staff/specials', order: 2, Screen: SpecialsScreen };
