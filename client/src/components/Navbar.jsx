import { Link } from 'react-router-dom';

const Navbar = ({ pageTitle, onMenuClick }) => {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 shadow-sm sm:px-6">
      {/* Left side: Mobile Hamburger + Current Page Title */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
          aria-label="Open navigation menu"
        >
          <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <h1 className="text-lg font-semibold text-slate-800 sm:text-xl">
          {pageTitle}
        </h1>
      </div>

      {/* Right side: Quick Add CTA & Operator Pill */}
      <div className="flex items-center gap-3">
        <Link
          to="/leads/new"
          className="hidden items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 sm:inline-flex"
        >
          <span>+ Add Lead</span>
        </Link>

        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-700">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold text-white">
            OP
          </span>
          <span className="hidden font-medium sm:inline">LMS Operator</span>
        </div>
      </div>
    </header>
  );
};

export default Navbar;