import React, { useEffect, useState, useRef, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import Navigation from './components/layout/Navigation';
import SyncConflictModal from './components/reflection/SyncConflictModal';
import OnboardingTour from './components/layout/OnboardingTour';
import UpdateModal from './components/layout/UpdateModal';
import CriticalUpdateBanner from './components/layout/CriticalUpdateBanner';
import { VoidEventHorizon } from './components/void-protocol/VoidEventHorizon';
import { SupernovaEffect } from './components/reflection/SupernovaEffect';
import { useTrackStore } from './store/useTrackStore';
import { motion, AnimatePresence } from 'framer-motion';
import { Award } from 'lucide-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { initDb } from './db/init';
import { purgeDatabase } from './db/client';
import { getStoredTheme, applyThemeToDocument, getStoredColorMode, applyColorModeToDocument } from './utils/theme';

// Lazy-loaded screen modules for code-splitting and rapid initial load
const MomentumEngine = React.lazy(() => import('./components/dashboard/MomentumEngine'));
const NebulaMap = React.lazy(() => import('./components/nebula/NebulaMap'));
const OrbitScheduler = React.lazy(() => import('./components/orbit/OrbitScheduler'));
const CalendarShell = React.lazy(() => import('./components/horizon/CalendarShell'));
const TrajectoryHorizon = React.lazy(() => import('./components/horizon/TrajectoryHorizon'));
const SkillsMatrix = React.lazy(() => import('./components/skills/SkillsMatrix'));
const OracleDashboard = React.lazy(() => import('./components/oracle/OracleDashboard').then(m => ({ default: m.OracleDashboard })));
const SettingsDashboard = React.lazy(() => import('./components/settings/SettingsDashboard'));
const ProfileDashboard = React.lazy(() => import('./components/profile/ProfileDashboard'));
const TransmissionDashboard = React.lazy(() => import('./components/transmission/TransmissionDashboard'));
const SharedTransmission = React.lazy(() => import('./components/transmission/SharedTransmission'));
const IdentitySelectionMatrix = React.lazy(() => import('./components/onboarding/IdentitySelectionMatrix'));
const LandingPage = React.lazy(() => import('./components/marketing/LandingPage'));
const DocsHub = React.lazy(() => import('./components/docs/DocsHub'));
const LegalHub = React.lazy(() => import('./components/legal/LegalHub'));
const NotFoundPage = React.lazy(() => import('./components/common/NotFoundPage'));

const ScreenLoader = () => (
  <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4 p-8">
    <div className="w-8 h-8 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
    <span className="text-[10px] font-black uppercase tracking-[0.25em] text-on-surface-variant animate-pulse">
      Calibrating Sector...
    </span>
  </div>
);

const AmbientThemeGlow = () => (
  <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
    <div 
      className="absolute -top-[15%] -left-[10%] w-[55vw] h-[55vw] rounded-full blur-[140px] opacity-40 transition-all duration-700 pointer-events-none"
      style={{ background: 'var(--ambient-orb-1, radial-gradient(circle, rgba(0,242,255,0.2) 0%, transparent 70%))' }}
    />
    <div 
      className="absolute -bottom-[15%] -right-[10%] w-[55vw] h-[55vw] rounded-full blur-[140px] opacity-35 transition-all duration-700 pointer-events-none"
      style={{ background: 'var(--ambient-orb-2, radial-gradient(circle, rgba(218,185,255,0.15) 0%, transparent 70%))' }}
    />
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
    },
  },
});

const AppContent = () => {
  const { pathname } = useLocation();
  const { initialize, checkSync, performPull, oracleConfig, updateAvailable, profile, showSyncModal, setShowSyncModal, cognitiveState, preferences } = useTrackStore();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [dbStatus, setDbStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [prevLevel, setPrevLevel] = useState<number | null>(null);
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [dbError, setDbError] = useState<any>(null);
  const startupInitiated = useRef(false);

  const isMarketingDomain = window.location.hostname === 'spaceclocker.com' || window.location.hostname === 'www.spaceclocker.com';
  
  const KNOWN_APP_ROUTES = [
    '/', '/nebula', '/orbit', '/timeline', '/horizon', 
    '/skills', '/oracle', '/transmission', '/settings', 
    '/profile', '/identity'
  ];
  
  const isKnownAppRoute = KNOWN_APP_ROUTES.some(p => pathname === p || pathname.startsWith(p + '/'));
  
  const isPublicRoute = 
    ['/about', '/landing', '/docs', '/legal'].some(p => pathname.startsWith(p)) || 
    (isMarketingDomain && pathname === '/') || 
    !isKnownAppRoute;

  useEffect(() => {
    if (isPublicRoute) {
      setDbStatus('ready');
      return;
    }

    if (startupInitiated.current) return;
    startupInitiated.current = true;
    
    // Explicitly reset the status to loading when transitioning back to an app route
    setDbStatus('loading');

    const startup = async () => {
      try {
        console.log('[System] Initiating neural link...');
        await initDb();
        console.log('[System] Database online.');
        const { migrateFromZustand } = await import('./db/migrate');
        await migrateFromZustand();
        console.log('[System] Neural pathways synchronized.');
        await initialize();
        console.log('[App] Store initialized.');

        const hasSeenOnboarding = localStorage.getItem('hasSeenOnboarding');
        if (!hasSeenOnboarding) {
          setShowOnboarding(true);
        }

        if (oracleConfig.syncEnabled && oracleConfig.clientId) {
          const { syncService } = await import('./services/SyncService');
          await syncService.authorize(oracleConfig.clientId);
          const { hadRemote } = await syncService.syncBidirectional();
          if (hadRemote) {
            await initialize();
          }
        }
        setDbStatus('ready');
      } catch (err) {
        console.error('[Critical] Neural Link Failure:', err);
        setDbError(err);
        setDbStatus('error');
      }
    };
    startup();
  }, [initialize, checkSync, oracleConfig.syncEnabled, isPublicRoute]);

  useEffect(() => {
    if (dbStatus !== 'ready' || profile?.level === undefined) return;

    if (prevLevel === null) {
      setPrevLevel(profile.level);
    } else if (profile.level > prevLevel) {
      setShowLevelUp(true);
      import('./utils/SoundManager').then(({ SoundManager }) => {
        SoundManager.playSyncSuccess();
      });
      setPrevLevel(profile.level);
    } else if (profile.level < prevLevel) {
      setPrevLevel(profile.level);
    }
  }, [profile?.level, prevLevel, dbStatus]);

  // Sync Aura & Theme State to CSS
  useEffect(() => {
    if (cognitiveState?.auraState) {
      document.body.dataset.aura = cognitiveState.auraState;
    } else {
      delete document.body.dataset.aura;
    }
  }, [cognitiveState?.auraState]);

  useEffect(() => {
    const currentTheme = preferences?.theme || getStoredTheme();
    applyThemeToDocument(currentTheme);
    const currentColorMode = preferences?.colorMode || getStoredColorMode();
    applyColorModeToDocument(currentColorMode);
  }, [preferences?.theme, preferences?.colorMode]);

  const handleResolveConflict = async (strategy: 'local' | 'remote') => {
    if (strategy === 'remote') {
      await performPull();
    }
    setShowSyncModal(false);
  };

  const handleCompleteOnboarding = () => {
    localStorage.setItem('hasSeenOnboarding', 'true');
    setShowOnboarding(false);
  };

  if (isMarketingDomain && (pathname === '/' || pathname === '/about')) {
    return (
      <main className="min-h-screen bg-surface-lowest text-on-surface">
        <LandingPage />
      </main>
    );
  }

  // If the path is exactly /about, load the About page immediately with no delays or sidebar
  if (pathname === '/about') {
    return (
      <main className="min-h-screen bg-surface-lowest text-on-surface">
        <Routes>
          <Route path="/about" element={<LandingPage />} />
        </Routes>
      </main>
    );
  }

  // Diagnostics for loading / error UI
  const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const isSecure = window.isSecureContext;

  // STRICT BARRIER: Ensure we show the loading screen if we need the DB and it hasn't finished initializing
  const isDbLoading = !isPublicRoute && (!startupInitiated.current || dbStatus === 'loading');

  if (isDbLoading) {
    return (
      <div style={{ 
        minHeight: '100dvh', 
        display: 'flex', 
        flexDirection: 'column', 
        alignItems: 'center', 
        justifyContent: 'center',
        background: '#0b0e14',
        color: '#00f2ff',
        fontFamily: 'system-ui, sans-serif'
      }}>
        <div style={{ fontSize: '1.2rem', fontWeight: 'bold', letterSpacing: '0.2em' }}>ESTABLISHING NEURAL LINK...</div>
        <div style={{ marginTop: '1rem', width: '200px', height: '2px', background: 'rgba(0,242,255,0.2)', position: 'relative', overflow: 'hidden' }}>
          <div style={{ 
            position: 'absolute', 
            width: '50%', 
            height: '100%', 
            background: '#00f2ff', 
            animation: 'shuttle 1.5s infinite linear' 
          }}></div>
        </div>
        <style>{`
          @keyframes shuttle {
            0% { left: -50%; }
            100% { left: 100%; }
          }
        `}</style>
      </div>
    );
  }

  if (dbStatus === 'error') {
    return (
      <div style={{ 
        minHeight: '100dvh', 
        display: 'flex', 
        flexDirection: 'column', 
        alignItems: 'center', 
        justifyContent: 'center', 
        padding: '2rem',
        backgroundColor: '#0b0e14',
        color: '#ffb4ab',
        fontFamily: 'sans-serif',
        textAlign: 'center',
        overflowY: 'auto'
      }}>
        <h1 style={{ color: '#00f2ff', marginBottom: '0.5rem', fontSize: '2.5rem', fontWeight: '900', letterSpacing: '-0.05em' }}>NEURAL LINK FAILURE</h1>
        <p style={{ marginBottom: '2rem', opacity: 0.8, maxWidth: '500px' }}>The Chronos Core encountered a temporal anomaly during synchronization.</p>
        
        <div style={{ width: '100%', maxWidth: '600px' }}>
          {!isSecure && !isLocal && (
            <div style={{ 
              backgroundColor: 'rgba(255, 84, 77, 0.1)', 
              padding: '1.25rem', 
              borderRadius: '16px', 
              fontSize: '0.9rem',
              marginBottom: '1rem',
              border: '1px solid #ffb4ab',
              color: '#ffdad6',
              textAlign: 'left'
            }}>
              <b style={{ display: 'block', marginBottom: '0.25rem' }}>SECURE CONTEXT ERROR</b>
              Your browser has blocked the neural link. Local-first storage (PGlite) requires <b>HTTPS</b> or <i>localhost</i>. 
              If you are on Vercel, ensure you are using the <b>https://</b> protocol.
            </div>
          )}

          <div style={{ 
            backgroundColor: '#1d2026', 
            padding: '1.25rem', 
            borderRadius: '16px', 
            fontSize: '0.85rem',
            textAlign: 'left',
            border: '1px solid #3a494b',
            boxShadow: '0 10px 30px rgba(0,0,0,0.3)'
          }}>
            <div style={{ color: '#00f2ff', fontWeight: 'bold', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '0.7rem' }}>Error Log</div>
            <code style={{ wordBreak: 'break-word', color: '#ffb4ab' }}>{dbError?.toString() || 'Unknown anomaly'}</code>
            
            <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #3a494b' }}>
              <div style={{ color: '#00f2ff', fontWeight: 'bold', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '0.7rem' }}>System Diagnostics</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.75rem', opacity: 0.7 }}>
                <div>Host: {window.location.hostname}</div>
                <div>Secure: {isSecure ? 'YES' : 'NO'}</div>
                <div>Platform: {navigator.platform}</div>
                <div>User Agent: {navigator.userAgent.split(' ')[0]}</div>
              </div>
            </div>

            {dbError?.stack && (
              <details style={{ marginTop: '1rem', cursor: 'pointer' }}>
                <summary style={{ fontSize: '0.75rem', opacity: 0.5, outline: 'none' }}>View Trace Stack</summary>
                <pre style={{ 
                  marginTop: '0.5rem', 
                  fontSize: '0.7rem', 
                  backgroundColor: '#0b0e14', 
                  padding: '1rem', 
                  borderRadius: '8px',
                  overflowX: 'auto',
                  opacity: 0.6
                }}>{dbError.stack}</pre>
              </details>
            )}
          </div>
        </div>

        <div style={{ marginTop: '2.5rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '1rem' }}>
          <button 
            onClick={() => window.location.reload()} 
            style={{ 
              padding: '1rem 2rem', 
              backgroundColor: '#00f2ff', 
              color: '#00373a', 
              border: 'none', 
              borderRadius: '12px',
              fontWeight: '900',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              cursor: 'pointer'
            }}
          >
            Retry Neural Link
          </button>
          <button 
            onClick={() => {
              const data = {
                error: dbError?.toString(),
                stack: dbError?.stack,
                diagnostics: {
                  host: window.location.hostname,
                  secure: isSecure,
                  ua: navigator.userAgent
                }
              };
              const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `neural-link-failure-${Date.now()}.json`;
              a.click();
            }} 
            style={{ 
              padding: '1rem 1.5rem', 
              backgroundColor: 'transparent', 
              color: '#00f2ff', 
              border: '2px solid #00f2ff', 
              borderRadius: '12px',
              fontWeight: '900',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              cursor: 'pointer'
            }}
          >
            Dump Logs
          </button>
          <button 
            onClick={async () => {
              if (confirm('CRITICAL: This will permanently delete all local trajectory data and reset the Chronos Core. Proceed with Temporal Purge?')) {
                await purgeDatabase();
                window.location.reload();
              }
            }} 
            style={{ 
              padding: '1rem 1.5rem', 
              backgroundColor: 'rgba(255, 84, 77, 0.1)', 
              color: '#ffb4ab', 
              border: '2px solid #ffb4ab', 
              borderRadius: '12px',
              fontWeight: '900',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              cursor: 'pointer'
            }}
          >
            Temporal Purge
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-dvh bg-surface-lowest text-on-surface relative overflow-x-hidden ${updateAvailable && !showOnboarding ? 'pt-16 sm:pt-12' : ''}`}>
      <AmbientThemeGlow />
      {!showOnboarding && <CriticalUpdateBanner />}
      <Navigation />

      {showOnboarding ? (
        <OnboardingTour onComplete={handleCompleteOnboarding} />
      ) : (
        <UpdateModal />
      )}

      <VoidEventHorizon />
      <SupernovaEffect />

      <main className="pb-24 lg:pb-0 relative z-10">
        <Suspense fallback={<ScreenLoader />}>
          <Routes>
            <Route path="/" element={<MomentumEngine />} />
            <Route path="/nebula" element={<NebulaMap />} />
            <Route path="/orbit" element={<OrbitScheduler />} />
            <Route path="/timeline" element={<CalendarShell />} />
            <Route path="/horizon" element={<TrajectoryHorizon />} />
            <Route path="/skills" element={<SkillsMatrix />} />
            <Route path="/oracle" element={<OracleDashboard onClose={() => window.history.back()} />} />
            <Route path="/transmission" element={<TransmissionDashboard />} />
            <Route path="/transmission/share" element={<SharedTransmission />} />
            <Route path="/settings" element={<SettingsDashboard />} />
            <Route path="/profile" element={<ProfileDashboard />} />
            <Route path="/docs" element={<DocsHub />} />
            <Route path="/docs/*" element={<DocsHub />} />
            <Route path="/legal" element={<LegalHub />} />
            <Route path="/legal/*" element={<LegalHub />} />
            <Route path="/identity" element={<IdentitySelectionMatrix />} />
            <Route path="/about" element={<LandingPage />} />
            <Route path="/landing" element={<LandingPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>

      <SyncConflictModal 
        isOpen={showSyncModal}
        onClose={() => setShowSyncModal(false)}
        onResolve={handleResolveConflict}
      />

      {/* Level Up Celebration Modal */}
      <AnimatePresence>
        {showLevelUp && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="modal-backdrop z-[300] bg-surface-lowest/90 backdrop-blur-2xl"
          >
            <div className="modal-center-frame">
              <motion.div
                initial={{ scale: 0.9, y: 20, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.9, y: -20, opacity: 0 }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="modal-dialog-scroll max-w-md glass-panel border-2 border-primary p-6 sm:p-8 text-center space-y-6 relative"
              >
                {/* Decorative radial glows */}
                <div className="absolute -top-24 -left-24 w-48 h-48 bg-primary/20 blur-3xl rounded-full pointer-events-none" />
                <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-secondary/20 blur-3xl rounded-full pointer-events-none" />
                
                <div className="relative z-10 flex flex-col items-center space-y-6">
                  <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center text-primary border border-primary/20 shadow-[0_0_30px_rgba(var(--color-primary-rgb),0.3)]">
                    <Award size={40} className="animate-bounce" />
                  </div>

                  <div className="space-y-2">
                    <h2 className="type-overline font-black tracking-[0.4em] text-secondary">
                      Momentum Shift Achieved
                    </h2>
                    <h1 className="type-display font-black text-on-surface uppercase tracking-tighter">
                      Rank Ascended!
                    </h1>
                    <div className="text-6xl font-black text-primary font-mono tracking-tighter my-4 drop-shadow-[0_0_20px_rgba(var(--color-primary-rgb),0.4)]">
                      LVL {profile?.level}
                    </div>
                    <p className="text-on-surface-variant type-body-sm leading-relaxed max-w-xs mx-auto">
                      Your neural trajectory efficiency has unlocked a new rank. The Momentum Engine is now calibrated for high-level operations.
                    </p>
                  </div>

                  <button
                    onClick={async () => {
                      const { SoundManager } = await import('./utils/SoundManager');
                      SoundManager.playPop();
                      setShowLevelUp(false);
                    }}
                    className="w-full min-h-[48px] px-6 py-2 bg-primary text-on-primary rounded-2xl font-black uppercase tracking-widest hover:bg-primary-container transition-colors shadow-lg hover:shadow-primary/20 cursor-pointer border-none outline-none touch-target"
                  >
                    Continue Mission
                  </button>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <AppContent />
      </Router>
    </QueryClientProvider>
  );
};

export default App;
