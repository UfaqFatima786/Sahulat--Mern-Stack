import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Navbar from './components/Navbar';
import ParticlesBackground from './components/ParticlesBackground';
import ProtectedRoute, { home } from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Landing from './pages/Landing';
import Home from './pages/Home';
import BookingDetail from './pages/BookingDetail';
import Wallet from './pages/Wallet';
import Receipt from './pages/Receipt';
import Track from './pages/Track';
import ProviderProfile from './pages/ProviderProfile';
import ProviderJobs from './pages/ProviderJobs';
import AdminProviders from './pages/AdminProviders';
import AdminBookings from './pages/AdminBookings';
import AdminServices from './pages/AdminServices';
import Profile from './pages/Profile';
import { Spinner } from './components/ui';

gsap.registerPlugin(ScrollTrigger);

const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const P = ({ roles, children }) => <ProtectedRoute roles={roles}>{children}</ProtectedRoute>;

function getInitialTheme() {
  const savedTheme = window.localStorage.getItem('sahulat-theme');
  if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const { user } = useSelector((s) => s.auth);
  const location = useLocation();
  const mainRef = useRef(null);
  const [theme, setTheme] = useState(getInitialTheme);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('sahulat-theme', theme);
  }, [theme]);

  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const revealed = new Set();
    const animations = [];
    let observer;
    const revealElements = () => {
      main.querySelectorAll('.card, [data-reveal]').forEach((element) => {
        if (revealed.has(element)) return;
        revealed.add(element);
        animations.push(gsap.fromTo(element, { autoAlpha: 0, y: 24 }, {
          autoAlpha: 1,
          y: 0,
          duration: 0.65,
          ease: 'power2.out',
          scrollTrigger: { trigger: element, start: 'top 92%', once: true },
        }));
      });
    };

    const introElements = main.querySelectorAll('.auth-story, .auth-form-panel, .home-hero');
    if (introElements.length) {
      animations.push(gsap.fromTo(introElements, {
        autoAlpha: 0,
        y: 30,
      }, {
        autoAlpha: 1,
        y: 0,
        duration: 0.85,
        ease: 'power3.out',
        stagger: 0.12,
      }));
    }

    main.querySelectorAll('.hero-ring, .visual-orbit').forEach((element, index) => {
      animations.push(gsap.to(element, {
        rotation: `+=${index % 2 ? -12 : 12}`,
        duration: 7 + index * 1.5,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true,
      }));
    });

    const floatingServices = main.querySelectorAll('.floating-service, .hero-float');
    if (floatingServices.length) {
      animations.push(gsap.fromTo(floatingServices, { y: 8 }, {
        y: -8,
        duration: 2.8,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true,
        stagger: 0.4,
      }));
    }

    revealElements();
    observer = new MutationObserver(revealElements);
    observer.observe(main, { childList: true, subtree: true });

    return () => {
      observer?.disconnect();
      animations.forEach((animation) => {
        animation.scrollTrigger?.kill();
        animation.kill();
      });
      revealed.clear();
    };
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <ParticlesBackground
        theme={theme}
        enabled={location.pathname !== '/login' && !(location.pathname === '/' && !user)}
      />
      <Navbar
        theme={theme}
        onToggleTheme={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
      />
      <main ref={mainRef} className="relative z-10 mx-auto max-w-6xl px-4 py-8">
        <Routes>
          <Route path="/login" element={user ? <Navigate to={home(user.role)} /> : <Login theme={theme} />} />
          <Route path="/register" element={user ? <Navigate to={home(user.role)} /> : <Register />} />
          <Route path="/track/:trackingNo" element={<Track />} />
          <Route path="/" element={user ? <P roles={['customer']}><Home /></P> : <Landing theme={theme} />} />
          <Route path="/wallet" element={<P roles={['customer']}><Wallet /></P>} />
          <Route path="/profile" element={<P roles={['customer', 'provider', 'admin']}><Profile /></P>} />
          <Route path="/bookings/:id" element={<P roles={['customer', 'provider', 'admin']}><BookingDetail /></P>} />
          <Route path="/receipt/:id" element={<P roles={['customer', 'provider', 'admin']}><Receipt /></P>} />
          <Route path="/provider/profile" element={<P roles={['provider']}><ProviderProfile /></P>} />
          <Route path="/provider/jobs" element={<P roles={['provider']}><ProviderJobs /></P>} />
          <Route path="/admin" element={<Suspense fallback={<Spinner />}><P roles={['admin']}><AdminDashboard /></P></Suspense>} />
          <Route path="/admin/providers" element={<P roles={['admin']}><AdminProviders /></P>} />
          <Route path="/admin/bookings" element={<P roles={['admin']}><AdminBookings /></P>} />
          <Route path="/admin/services" element={<P roles={['admin']}><AdminServices /></P>} />
          <Route path="*" element={<Navigate to={user ? home(user.role) : '/'} replace />} />
        </Routes>
      </main>
    </div>
  );
}
