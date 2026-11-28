import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  DEFAULT_PAYMENT_ADDRESSES,
  DEFAULT_SUPPORTED_NETWORKS,
  DEFAULT_SUPPORTED_TOKENS,
  DEFAULT_WEBSITE_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_SUBCATEGORIES,
} from './constants/catalog';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ClaimRankView } from './components/ClaimRankView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { HowItWorksAndLegalView } from './components/HowItWorksAndLegalView';
import { LeaderboardView } from './components/LeaderboardView';
import { Navbar } from './components/Navbar';
import { UserDashboardView } from './components/UserDashboardView';
import { OperationType, auth, db, handleFirestoreError } from './lib/firebase';
import { bootstrapCatalogInFirestore, upsertUserProfile } from './lib/rankingService';
import type {
  Category,
  LiveFeedEvent,
  PageView,
  PaymentAddressConfig,
  RankingHistoryItem,
  RankingPosition,
  Subcategory,
  SupportedNetwork,
  SupportedToken,
  UserProfile,
  WebsiteSettings,
} from './types';

function RankInWorldApp() {
  const [currentView, setCurrentView] = useState<PageView>('home');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('crypto');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string>('crypto_projects');
  const [claimRankNumber, setClaimRankNumber] = useState<number>(1);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [subcategories, setSubcategories] = useState<Subcategory[]>(INITIAL_SUBCATEGORIES);
  const [positions, setPositions] = useState<RankingPosition[]>([]);
  const [history, setHistory] = useState<RankingHistoryItem[]>([]);
  const [paymentAddresses, setPaymentAddresses] = useState<PaymentAddressConfig[]>(
    DEFAULT_PAYMENT_ADDRESSES
  );
  const [supportedNetworks, setSupportedNetworks] = useState<SupportedNetwork[]>(
    DEFAULT_SUPPORTED_NETWORKS
  );
  const [supportedTokens, setSupportedTokens] = useState<SupportedToken[]>(
    DEFAULT_SUPPORTED_TOKENS
  );
  const [websiteSettings, setWebsiteSettings] = useState<WebsiteSettings>(
    DEFAULT_WEBSITE_SETTINGS
  );

  const [liveEvents, setLiveEvents] = useState<LiveFeedEvent[]>([]);
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  // Firebase Auth listener & admin bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUserProfile(null);
        setIsAdmin(false);
        setUnreadNotifications(0);
        return;
      }

      const email = fbUser.email || '';
      const adminMatch =
        email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase() && fbUser.emailVerified;
      setIsAdmin(adminMatch);

      try {
        const profile = await upsertUserProfile(
          fbUser.uid,
          email,
          fbUser.displayName || email.split('@')[0] || 'Participant'
        );
        setUserProfile(profile);
        if (profile.role === 'admin') {
          setIsAdmin(true);
        }
        if (adminMatch) {
          await bootstrapCatalogInFirestore(fbUser.uid, email);
        }
      } catch (err) {
        console.error('Auth profile sync issue:', err);
      }
    });
    return () => unsub();
  }, []);

  // Real-time Firestore subscriptions for public leaderboards & config
  useEffect(() => {
    const unsubCats = onSnapshot(
      query(collection(db, 'categories'), orderBy('sortOrder', 'asc')),
      (snap) => {
        if (!snap.empty) {
          setCategories(snap.docs.map((d) => d.data() as Category));
        }
      },
      (err) => console.warn('Categories listener:', err.message)
    );

    const unsubSubs = onSnapshot(
      collection(db, 'subcategories'),
      (snap) => {
        if (!snap.empty) {
          setSubcategories(snap.docs.map((d) => d.data() as Subcategory));
        }
      },
      (err) => console.warn('Subcategories listener:', err.message)
    );

    const unsubPositions = onSnapshot(
      query(collection(db, 'ranking_positions'), where('status', '==', 'occupied'), limit(500)),
      (snap) => {
        setPositions(snap.docs.map((d) => d.data() as RankingPosition));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'ranking_positions')
    );

    const unsubHistory = onSnapshot(
      query(collection(db, 'ranking_history'), orderBy('createdAt', 'desc'), limit(25)),
      (snap) => {
        setHistory(snap.docs.map((d) => d.data() as RankingHistoryItem));
      },
      (err) => console.warn('History listener:', err.message)
    );

    const unsubAddrs = onSnapshot(
      collection(db, 'payment_addresses'),
      (snap) => {
        if (!snap.empty) {
          setPaymentAddresses(snap.docs.map((d) => d.data() as PaymentAddressConfig));
        }
      },
      (err) => console.warn('Payment addresses listener:', err.message)
    );

    const unsubNets = onSnapshot(
      collection(db, 'supported_networks'),
      (snap) => {
        if (!snap.empty) {
          setSupportedNetworks(snap.docs.map((d) => d.data() as SupportedNetwork));
        }
      },
      (err) => console.warn('Networks listener:', err.message)
    );

    const unsubTokens = onSnapshot(
      collection(db, 'supported_tokens'),
      (snap) => {
        if (!snap.empty) {
          setSupportedTokens(snap.docs.map((d) => d.data() as SupportedToken));
        }
      },
      (err) => console.warn('Tokens listener:', err.message)
    );

    const unsubSettings = onSnapshot(
      collection(db, 'website_settings'),
      (snap) => {
        const globalDoc = snap.docs.find((d) => d.id === 'global');
        if (globalDoc) {
          setWebsiteSettings(globalDoc.data() as WebsiteSettings);
        }
      },
      (err) => console.warn('Settings listener:', err.message)
    );

    return () => {
      unsubCats();
      unsubSubs();
      unsubPositions();
      unsubHistory();
      unsubAddrs();
      unsubNets();
      unsubTokens();
      unsubSettings();
    };
  }, []);

  // User unread notification counter
  useEffect(() => {
    if (!userProfile) return;
    const unsub = onSnapshot(
      query(
        collection(db, 'notifications'),
        where('recipientUid', '==', userProfile.uid),
        where('read', '==', false)
      ),
      (snap) => setUnreadNotifications(snap.size),
      (err) => console.warn('Notifications listener:', err.message)
    );
    return () => unsub();
  }, [userProfile]);

  // Real-time WebSocket connection for instant rank replacement broadcasts
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    function connectWs() {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        if (!disposed) {
          reconnectTimer = setTimeout(connectWs, 4000);
        }
      };
      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.type === 'rank:replaced' || parsed.type === 'rank:claimed') {
            setLiveEvents((prev) => [
              {
                id: `${Date.now()}_${Math.random()}`,
                type: parsed.type,
                categoryId: parsed.categoryId,
                subcategoryId: parsed.subcategoryId,
                rankNumber: parsed.rankNumber,
                projectName: parsed.projectName,
                previousProjectName: parsed.previousProjectName,
                amount: parsed.amount,
                timestamp: parsed.timestamp || new Date().toISOString(),
              },
              ...prev.slice(0, 14),
            ]);
          }
        } catch {
          // Ignore malformed frame
        }
      };
    }

    connectWs();
    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  function navigateTo(view: PageView) {
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectCategory(catId: string) {
    setSelectedCategoryId(catId);
    const firstSub = subcategories.find((s) => s.categoryId === catId && s.enabled);
    if (firstSub) {
      setSelectedSubcategoryId(firstSub.id);
    }
  }

  function handleSelectSubcategory(catId: string, subId: string) {
    setSelectedCategoryId(catId);
    setSelectedSubcategoryId(subId);
    navigateTo('leaderboard');
  }

  function handleQuickClaim(catId: string, subId: string, rank: number) {
    setSelectedCategoryId(catId);
    setSelectedSubcategoryId(subId);
    setClaimRankNumber(rank);
    navigateTo('claim');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#070709] text-[#F4F4F6]">
      <Navbar
        currentView={currentView}
        onNavigate={navigateTo}
        isAdmin={isAdmin}
        unreadNotifications={unreadNotifications}
      />

      <main className="flex-1">
        {currentView === 'home' && (
          <HomeView
            categories={categories}
            subcategories={subcategories}
            positions={positions}
            history={history}
            liveEvents={liveEvents}
            wsConnected={wsConnected}
            onNavigate={navigateTo}
            onSelectSubcategory={handleSelectSubcategory}
            onQuickClaim={handleQuickClaim}
          />
        )}

        {(currentView === 'categories' || currentView === 'leaderboard') && (
          <LeaderboardView
            mode={currentView}
            categories={categories}
            subcategories={subcategories}
            positions={positions}
            selectedCategoryId={selectedCategoryId}
            selectedSubcategoryId={selectedSubcategoryId}
            currentUserUid={userProfile?.uid}
            onSelectCategory={handleSelectCategory}
            onSelectSubcategory={handleSelectSubcategory}
            onClaimRank={handleQuickClaim}
          />
        )}

        {currentView === 'claim' && (
          <ClaimRankView
            user={userProfile}
            categories={categories}
            subcategories={subcategories}
            paymentAddresses={paymentAddresses}
            supportedNetworks={supportedNetworks}
            websiteSettings={websiteSettings}
            initialCategoryId={selectedCategoryId}
            initialSubcategoryId={selectedSubcategoryId}
            initialRankNumber={claimRankNumber}
            onNavigate={navigateTo}
            onClaimSuccess={(catId, subId) => {
              setSelectedCategoryId(catId);
              setSelectedSubcategoryId(subId);
              navigateTo('leaderboard');
            }}
          />
        )}

        {currentView === 'dashboard' && (
          <UserDashboardView
            user={userProfile}
            onProfileUpdated={setUserProfile}
            onNavigate={navigateTo}
          />
        )}

        {currentView === 'admin' && (
          <AdminDashboardView
            user={userProfile}
            isAdmin={isAdmin}
            categories={categories}
            subcategories={subcategories}
            positions={positions}
            paymentAddresses={paymentAddresses}
            supportedNetworks={supportedNetworks}
            supportedTokens={supportedTokens}
            websiteSettings={websiteSettings}
          />
        )}

        {(currentView === 'how-it-works' || currentView === 'legal') && (
          <HowItWorksAndLegalView mode={currentView} onNavigate={navigateTo} />
        )}
      </main>

      <Footer onNavigate={navigateTo} isAdmin={isAdmin} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RankInWorldApp />
    </ErrorBoundary>
  );
}
