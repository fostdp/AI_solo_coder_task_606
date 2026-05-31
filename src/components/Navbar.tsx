import { NavLink } from 'react-router-dom';
import { Activity, History, HelpCircle, Atom } from 'lucide-react';

export default function Navbar() {
  const navLinks = [
    { path: '/', label: '模拟中心', icon: Activity },
    { path: '/history', label: '历史记录', icon: History },
    { path: '/help', label: '帮助说明', icon: HelpCircle },
  ];

  return (
    <nav className="glass-card mx-4 mt-4 px-6 py-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center glow-blue">
            <Atom className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-display font-bold text-white glow-text">
              磁热疗模拟
            </h1>
            <p className="text-xs text-gray-400">Magnetic Hyperthermia Simulator</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {navLinks.map(({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                `flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                  isActive
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/25'
                    : 'text-gray-400 hover:text-white hover:bg-dark-700'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span className="hidden sm:inline">{label}</span>
            </NavLink>
          ))}
        </div>
      </div>
    </nav>
  );
}
