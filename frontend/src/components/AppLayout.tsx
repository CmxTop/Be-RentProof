import { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';

const NAV_LINKS = [
  { to: '/property/setup', label: 'Landlord: Register property' },
  { to: '/landlord', label: 'Landlord dashboard' },
  { to: '/tenant', label: 'Tenant: Pay rent' },
];

export function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="page-shell app-shell">
      <nav className="app-nav">
        <Link to="/" className="app-nav-brand">
          RentProof
        </Link>
        <div className="app-nav-links">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => (isActive ? 'app-nav-link active' : 'app-nav-link')}
            >
              {link.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <main className="app-card">{children}</main>
    </div>
  );
}
