import { NavLink, Outlet } from 'react-router-dom';
import { navigation, sections } from '../data/navigation';

export default function Layout() {
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <h1>React Lab</h1>
        <div className="subtitle">React + TypeScript · interactive demos</div>
        {sections.map((section) => (
          <div className="nav-section" key={section}>
            <div className="nav-section-title">{section}</div>
            {navigation
              .filter((n) => n.section === section)
              .map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                >
                  {item.label}
                </NavLink>
              ))}
          </div>
        ))}
      </aside>
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
