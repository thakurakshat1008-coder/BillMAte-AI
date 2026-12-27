import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Sun, Moon, ArrowRight } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { ScrollProgressBar } from './MotionEffects';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Smoothly scroll to hash target after route change (accounting for lazy 3D hero pin spacer)
  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.slice(1);
    let cancelled = false;
    let userInteracted = false;
    const cancelOnInput = () => {
      userInteracted = true;
    };
    window.addEventListener('wheel', cancelOnInput, { passive: true, once: true });
    window.addEventListener('touchstart', cancelOnInput, { passive: true, once: true });

    const scrollToTarget = (behavior: ScrollBehavior) => {
      if (cancelled || userInteracted) return;
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior, block: 'start' });
    };

    const t1 = window.setTimeout(() => scrollToTarget('smooth'), 120);
    const t2 = window.setTimeout(() => {
      if (cancelled || userInteracted) return;
      const el = document.getElementById(id);
      if (el && Math.abs(el.getBoundingClientRect().top) > 220) {
        scrollToTarget('instant');
      }
    }, 650);

    return () => {
      cancelled = true;
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('wheel', cancelOnInput);
      window.removeEventListener('touchstart', cancelOnInput);
    };
  }, [location.pathname, location.hash]);

  const handleHashNav = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    const [, hash] = to.split('#');
    if (!hash) return;
    e.preventDefault();
    setMobileOpen(false);
    if (location.pathname === '/') {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      navigate(`/#${hash}`);
    }
  };

  const navLinks = [
    { label: 'Studio', to: '/studio' },
    { label: 'Features', to: '/features' },
    { label: 'Pricing', to: '/pricing' },
    { label: 'About', to: '/#about' },
    { label: user ? 'Dashboard' : 'Login', to: user ? '/app/dashboard' : '/login' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] dark:bg-[#0B1220] text-[#172437] dark:text-[#E8EEF7] overflow-x-clip">
      <ScrollProgressBar />

      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/90 bg-white/85 dark:bg-[#0B1220]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="shrink-0 focus-visible:outline-2 rounded-lg" aria-label="BillMate AI home">
            <BrandLogo size={30} />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 text-sm font-medium text-[#475569] dark:text-slate-300"
          >
            {navLinks.map((item) => {
              const active = item.to === location.pathname;
              const cls = `px-3.5 py-2 rounded-lg whitespace-nowrap shrink-0 transition-all hover:text-[#14243A] dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/60 ${
                active ? 'text-[#14243A] dark:text-white font-semibold bg-slate-100/80 dark:bg-slate-800/60' : ''
              }`;
              return item.to.includes('#') ? (
                <a
                  key={item.label}
                  href={item.to}
                  onClick={(e) => handleHashNav(e, item.to)}
                  className={cls}
                >
                  {item.label}
                </a>
              ) : (
                <Link key={item.label} to={item.to} className={cls}>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="hidden sm:inline-flex items-center justify-center h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700/80 text-[#475569] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all active:scale-95"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to={user ? '/app/dashboard' : '/signup'}
              className="btn-sheen hidden sm:inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] shadow-sm transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              {user ? 'Open Workspace' : 'Start Free'}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="md:hidden inline-flex items-center justify-center h-10 w-10 rounded-lg border border-slate-200 dark:border-slate-700 text-[#172437] dark:text-slate-200 transition-transform active:scale-95"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-4 space-y-1.5 animate-page-in">
            {navLinks.map((item) =>
              item.to.includes('#') ? (
                <a
                  key={item.label}
                  href={item.to}
                  onClick={(e) => handleHashNav(e, item.to)}
                  className="block py-2.5 px-3 text-sm font-medium text-[#172437] dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="block py-2.5 px-3 text-sm font-medium text-[#172437] dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {item.label}
                </Link>
              )
            )}
            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#172437] dark:text-slate-200"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                {theme === 'dark' ? 'Light' : 'Dark'}
              </button>
              <Link
                to={user ? '/app/dashboard' : '/signup'}
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2.5 px-4 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold"
              >
                {user ? 'Open Workspace' : 'Start Free'}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main
        key={location.pathname}
        className={`flex-1 min-w-0 ${location.pathname === '/' ? '' : 'animate-page-in-3d'}`}
      >
        {children}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-5">
              <BrandLogo size={28} />
              <p className="mt-3.5 text-sm text-[#718096] dark:text-slate-400 max-w-sm leading-relaxed">
                Invoices. Payments. Business under control. Now 100% free during open access — built for Indian freelancers, agencies, retailers, wholesalers, and growing small businesses.
              </p>
              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#475569] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  {theme === 'dark' ? 'Light theme' : 'Dark theme'}
                </button>
              </div>
            </div>

            <div className="md:col-span-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#14243A] dark:text-white mb-3.5">
                Product
              </h3>
              <ul className="space-y-2.5 text-sm text-[#718096] dark:text-slate-400">
                <li><Link to="/features" className="hover:text-[#14243A] dark:hover:text-white transition-colors">Features</Link></li>
                <li><Link to="/pricing" className="hover:text-[#14243A] dark:hover:text-white transition-colors">Free Access</Link></li>
                <li><Link to="/signup" className="hover:text-[#14243A] dark:hover:text-white transition-colors">Create account</Link></li>
                <li><Link to="/login" className="hover:text-[#14243A] dark:hover:text-white transition-colors">Sign in</Link></li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#14243A] dark:text-white mb-3.5">
                Solutions
              </h3>
              <ul className="space-y-2.5 text-sm text-[#718096] dark:text-slate-400">
                <li><a href="/#solutions" onClick={(e) => handleHashNav(e, '/#solutions')} className="hover:text-[#14243A] dark:hover:text-white transition-colors">Freelancers</a></li>
                <li><a href="/#solutions" onClick={(e) => handleHashNav(e, '/#solutions')} className="hover:text-[#14243A] dark:hover:text-white transition-colors">Agencies</a></li>
                <li><a href="/#solutions" onClick={(e) => handleHashNav(e, '/#solutions')} className="hover:text-[#14243A] dark:hover:text-white transition-colors">Retail & POS</a></li>
                <li><a href="/#calculator" onClick={(e) => handleHashNav(e, '/#calculator')} className="hover:text-[#14243A] dark:hover:text-white transition-colors">GST Calculator</a></li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#14243A] dark:text-white mb-3.5">
                Legal & Contact
              </h3>
              <ul className="space-y-2.5 text-sm text-[#718096] dark:text-slate-400">
                <li><Link to="/privacy" className="hover:text-[#14243A] dark:hover:text-white transition-colors">Privacy Policy</Link></li>
                <li><Link to="/terms" className="hover:text-[#14243A] dark:hover:text-white transition-colors">Terms of Service</Link></li>
                <li><a href="mailto:support@billmateai.example" className="hover:text-[#14243A] dark:hover:text-white transition-colors">support@billmateai.example</a></li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#718096] dark:text-slate-400">
            <p>© {new Date().getFullYear()} BillMate AI. All rights reserved.</p>
            <p>Built with zero demo data — your workspace starts with your own records.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
