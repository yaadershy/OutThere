import { Compass, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthProvider.jsx';
import { Button, ButtonLink } from './ui.jsx';

const landingLinks = [
  ['How it works', '/#how-it-works'],
  ['Side quests', '/#side-quests'],
  ['Passport', '/#passport'],
];
const adventureLinks = [['Dashboard', '/dashboard'], ['Discover', '/discover'], ['Journal', '/journal'], ['Passport', '/passport']];

function Brand({ onClick }) {
  return (
    <Link to="/" onClick={onClick} className="brand">
      <span className="brand-mark"><Compass aria-hidden="true" size={22} strokeWidth={1.65} /></span>
      <span>OutThere</span>
    </Link>
  );
}

function Header() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const menuButton = useRef(null);
  const close = () => setOpen(false);

  function handleEscape(event) {
    if (event.key === 'Escape' && open) {
      close();
      menuButton.current?.focus();
    }
  }

  return (
    <header className="site-header">
      <nav aria-label="Main navigation" className="ot-container nav-layout" onKeyDown={handleEscape}>
        <Brand onClick={close} />
        <Button
          ref={menuButton} variant="outline" className="nav-toggle"
          aria-expanded={open} aria-controls="site-menu" aria-label={open ? 'Close navigation' : 'Open navigation'}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
        </Button>
        <div id="site-menu" className="site-menu" data-open={open}>
          <ul className="nav-links">
            {user ? adventureLinks.map(([label, url]) => (
              <li key={url}><NavLink onClick={close} to={url}>{label}</NavLink></li>
            )) : (
              <>
                <li><NavLink onClick={close} to="/discover">Discover</NavLink></li>
                {landingLinks.map(([label, url]) => <li key={url}><Link onClick={close} to={url}>{label}</Link></li>)}
              </>
            )}
          </ul>
          <div className="nav-account">
            {user ? <ButtonLink onClick={close} to="/account">My account</ButtonLink> : (
              <>
                <Link className="nav-login" onClick={close} to="/login">Log in</Link>
                <ButtonLink onClick={close} to="/register">Sign up</ButtonLink>
              </>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="ot-container flex flex-wrap items-center justify-between gap-x-12 gap-y-5">
        <div>
          <Brand />
          <p className="mt-2 text-sm text-muted">Life beyond the usual.</p>
        </div>
        <nav aria-label="Footer navigation">
          <ul className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
            {[...landingLinks, ['Categories', '/#categories']].map(([label, url]) => (
              <li key={url}><Link to={url}>{label}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}

export default function AppLayout() {
  const { pathname, hash } = useLocation();
  const main = useRef(null);
  const previousPath = useRef(pathname);

  useEffect(() => {
    const pageTitles = {
      '/login': 'Log in', '/register': 'Create your account', '/account': 'Your account',
      '/discover': 'Discover quests', '/dashboard': 'Your adventures', '/journal': 'Adventure journal', '/passport': 'Adventure Passport',
    };
    document.title = pageTitles[pathname] ? `${pageTitles[pathname]} | OutThere` : 'OutThere | Life beyond the usual.';

    if (hash) {
      const section = document.getElementById(hash.slice(1));
      section?.focus({ preventScroll: true });
      section?.scrollIntoView();
    } else if (previousPath.current !== pathname) {
      main.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    previousPath.current = pathname;
  }, [pathname, hash]);

  return (
    <div className="flex min-h-screen flex-col">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Header key={pathname} />
      <main id="main-content" ref={main} tabIndex={-1} className="grow">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
