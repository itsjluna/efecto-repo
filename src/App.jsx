import React, { Suspense, useState, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import './App.css';
import WaveBackground from './components/WaveBackground';
import Cursor from './components/Cursor';
import Header from './components/Header';
import LanguageToggle from './components/LanguageToggle';
import Landing from './pages/Landing';
import { useLanguage } from './context/LanguageContext';
import { usePageSEO } from './hooks/usePageSEO';

// Lazy load routes for optimal bundle splitting
const Photography = React.lazy(() => import('./pages/Photography'));
const PhotographyGallery = React.lazy(() => import('./pages/PhotographyGallery'));
const Marketing = React.lazy(() => import('./pages/Marketing'));
const Portfolio = React.lazy(() => import('./pages/Portfolio'));
const Weddings = React.lazy(() => import('./pages/Weddings'));
const Development = React.lazy(() => import('./pages/Development'));
const Admin = React.lazy(() => import('./pages/Admin'));
const NotFound = React.lazy(() => import('./pages/NotFound'));

// Component to handle scrolling to top on route change
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function App() {
  usePageSEO();
  const { t } = useLanguage();
  const location = useLocation();
  const validPaths = ['/', '/photography', '/photography/gallery', '/marketing', '/portfolio', '/weddings', '/development'];
  const isAdminRoute = location.pathname === '/admin';
  const isEditorialPhotoRoute =
    location.pathname === '/photography' || location.pathname === '/photography/gallery';
  const isValidRoute = validPaths.includes(location.pathname);

  const introSeen = sessionStorage.getItem('efecto_intro_seen') === 'true';
  const shouldSkipIntro = !isValidRoute || isAdminRoute || isEditorialPhotoRoute || introSeen;

  const [siteVisible, setSiteVisible] = useState(isEditorialPhotoRoute);
  // Skip the 'SEE BEYOND' intro if we are landing directly on a 404 page, editorial photo route, or if already seen this session
  const [isAppLoading, setIsAppLoading] = useState(!shouldSkipIntro);
  const [isMorphing, setIsMorphing] = useState(shouldSkipIntro);
  const [hasStarted, setHasStarted] = useState(shouldSkipIntro);

  const handleStart = () => {
    setIsMorphing(true);
    sessionStorage.setItem('efecto_intro_seen', 'true');
    setTimeout(() => {
      setIsAppLoading(false);
      setHasStarted(true);
    }, 800); // Allow morph animation to complete before revealing waves
  };

  return (
    <>
      <ScrollToTop />
      <div className={`app-container ${isEditorialPhotoRoute ? 'app-container--editorial-white' : ''}`}>
        {!isEditorialPhotoRoute && <Cursor />}

        {/* Loading Overlay (omitted on pure-white editorial photography routes) */}
        {!isEditorialPhotoRoute && (
          <div className={`loading-overlay ${!isAppLoading ? 'fade-out' : ''}`}>
            {!hasStarted && (
              <button
                className={`see-beyond-start-btn ${isMorphing ? 'morphing' : ''}`}
                onClick={handleStart}
              >
                {t.intro.cta}
              </button>
            )}
          </div>
        )}

        {/* Global Fixed Wave Background (hidden on pure-white editorial photography routes) */}
        {!isEditorialPhotoRoute && (
          <div className="wave-bg-layer">
            <Suspense fallback={<div style={{ width: '100%', height: '100%', background: '#f5f5f5' }}></div>}>
              <WaveBackground isAppLoading={isAppLoading} onRevealComplete={() => setSiteVisible(true)} />
            </Suspense>
          </div>
        )}

        {/* Main site content mounts after waves reveal (immediately on editorial photography routes) */}
        <div
          className="site-content-layer"
          style={{
            position: 'relative',
            minHeight: '100svh',
            width: '100%',
            maxWidth: '100%',
          }}
        >
          {(siteVisible || isEditorialPhotoRoute) && (
            <>
              {location.pathname !== '/' && isValidRoute && !isEditorialPhotoRoute && <Header />}
              {!isValidRoute && !isAdminRoute && <LanguageToggle variant="floating" showAudio />}
              <div key={location.pathname} className="page-transition-wrapper">
                <Suspense fallback={<div style={{ minHeight: '100svh', width: '100%', background: isEditorialPhotoRoute ? '#ffffff' : 'transparent' }} />}>
                  <Routes location={location}>
                    <Route path="/" element={<Landing />} />
                    <Route path="/photography" element={<Photography />} />
                    <Route path="/photography/gallery" element={<PhotographyGallery />} />
                    <Route path="/marketing" element={<Marketing />} />
                    <Route path="/portfolio" element={<Portfolio />} />
                    <Route path="/weddings" element={<Weddings />} />
                    <Route path="/development" element={<Development />} />
                    <Route path="/admin" element={<Admin />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}

export default App;
