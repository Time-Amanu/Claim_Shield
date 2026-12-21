import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Mail,
  MessageSquare,
  FileText,
  Upload,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  User,
  UserCheck,
  Briefcase,
  LogOut,
  Plus,
  Trash2,
  Eye,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Bell,
  X,
  FileCheck,
  AlertCircle,
  History,
  KeyRound,
  Scale,
  Info,
  ArrowRight,
  Award,
  Gavel,
} from 'lucide-react';

// ============================================================================
// CONSTANTS & CONFIGURATION
// ============================================================================
const STORAGE_KEY = 'claimshield_sprint1_state_v1';

const ETHIOPIAN_INSURERS = [
  'Ethiopian Insurance Corporation (EIC)',
  'Nib Insurance Company S.C.',
  'Awash Insurance Company S.C.',
  'Nyala Insurance S.C.',
  'Nile Insurance Company S.C.',
  'Lucy Insurance S.C.',
  'Oromia Insurance S.C.',
  'United Insurance Company S.C.',
  'Africa Insurance Company S.C.',
];

const WORKING_LANGUAGES = ['Amharic', 'English', 'Afaan Oromo', 'Tigrigna'];

const ATTORNEY_SPECIALIZATIONS = [
  'Motor Third-Party Liability',
  'Comprehensive Auto Claims',
  'Total Loss Valuation',
  'Denial Appeals',
];

const DOCUMENT_SLOTS = [
  {
    key: 'policy_copy',
    label: 'Insurance Policy Copy',
    required: true,
    sampleName: 'nib_motor_policy_88412.pdf',
    sampleType: 'application/pdf',
    sampleSize: 1240500,
    description: 'Full motor insurance policy schedule & certificate.',
  },
  {
    key: 'denial_notice',
    label: 'Claim Denial / Offer Notice',
    required: true,
    sampleName: 'insurer_denial_letter.jpg',
    sampleType: 'image/jpeg',
    sampleSize: 842100,
    description: 'Written rejection letter or underpaid settlement offer.',
  },
  {
    key: 'police_report',
    label: 'Traffic Police Accident Report',
    required: false,
    sampleName: 'addis_traffic_police_report.pdf',
    sampleType: 'application/pdf',
    sampleSize: 2150400,
    description: 'Official police accident record (Reg. No. 557/2024).',
  },
  {
    key: 'garage_proforma',
    label: 'Garage Repair Proforma / Damage Photos',
    required: false,
    sampleName: 'garage_repair_proforma.png',
    sampleType: 'image/png',
    sampleSize: 1580300,
    description: 'Itemized repair estimate or vehicle damage photographs.',
  },
];

// Helper to get YYYY-MM-DD offset by days from today in local time
function getDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Helper to calculate days remaining until a YYYY-MM-DD deadline
function getDaysRemaining(deadlineStr) {
  if (!deadlineStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(deadlineStr + 'T00:00:00');
  const diffMs = target.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

// Helper to format ETB currency cleanly
function formatETB(val) {
  const num = Number(val);
  if (Number.isNaN(num)) return 'ETB 0';
  return `ETB ${num.toLocaleString('en-US')}`;
}

// Helper to format file size
function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// Strip large base64 dataUrl payloads if localStorage quota is exceeded
function stripDataUrlsForStorage(state) {
  return {
    ...state,
    users: state.users.map((u) =>
      u.licenceDoc?.dataUrl
        ? { ...u, licenceDoc: { ...u.licenceDoc, dataUrl: null } }
        : u
    ),
    disputes: state.disputes.map((d) => ({
      ...d,
      documents: Object.fromEntries(
        Object.entries(d.documents || {}).map(([slotKey, docs]) => [
          slotKey,
          (docs || []).map((doc) => (doc.dataUrl ? { ...doc, dataUrl: null } : doc)),
        ])
      ),
    })),
  };
}

// ============================================================================
// INITIAL PRE-SEEDED DEMO DATA
// ============================================================================
function createInitialState() {
  const nowIso = new Date().toISOString();
  return {
    users: [
      {
        id: 'usr-admin-1',
        role: 'admin',
        fullName: 'Dr. Dawit Bekele (Admin)',
        email: 'admin@claimshield.et',
        phone: '0911000001',
        password: 'Admin2026!',
        emailVerified: true,
        failedAttempts: 0,
        lockoutUntil: null,
        createdAt: nowIso,
      },
      {
        id: 'usr-ph-1',
        role: 'policyholder',
        fullName: 'Abebe Bikila',
        email: 'abebe.test@claimshield.et',
        phone: '0911223344',
        password: 'Claim2026!',
        emailVerified: true,
        failedAttempts: 0,
        lockoutUntil: null,
        createdAt: nowIso,
      },
      {
        id: 'usr-att-1',
        role: 'attorney',
        fullName: 'Selamawit Tadesse',
        email: 'selamawit.law@claimshield.et',
        phone: '0912334455',
        password: 'Law2026!',
        emailVerified: true,
        failedAttempts: 0,
        lockoutUntil: null,
        attorneyStatus: 'Pending', // Pending | Verified | Rejected
        rejectionReason: '',
        licenceNumber: 'MOJ-4482',
        yearsOfPractice: 6,
        languages: ['Amharic', 'English'],
        specializations: ['Motor Third-Party Liability', 'Comprehensive Auto Claims'],
        licenceDoc: {
          fileName: 'MOJ_Advocate_Licence_4482.pdf',
          fileType: 'application/pdf',
          fileSize: 942100,
          uploadedAt: nowIso,
          encrypted: true,
          previewNote: 'Federal Ministry of Justice — Advocate Practice Licence #MOJ-4482 (Valid through 2027)',
        },
        createdAt: nowIso,
      },
    ],
    disputes: [
      {
        id: 'draft-seed-1',
        caseId: null,
        ownerId: 'usr-ph-1',
        ownerName: 'Abebe Bikila',
        status: 'Draft', // Draft | Submitted
        insurer: 'Nib Insurance Company S.C.',
        policyNumber: 'NIB-MTR-88412',
        incidentDate: getDateOffset(-25),
        denialDate: getDateOffset(-10),
        claimedAmount: '85000',
        offeredAmount: '20000',
        appealDeadline: getDateOffset(5), // 5 days remaining -> triggers Urgent (<=7d)
        description:
          'Rear-end collision near Bole Medhanialem. Traffic police report confirmed third-party fault, but the insurer offered only ETB 20,000 against an itemized ETB 85,000 garage repair proforma.',
        urgent: true,
        documents: {
          policy_copy: [
            {
              id: 'doc-seed-1',
              version: 1,
              fileName: 'nib_motor_policy_88412.pdf',
              fileType: 'application/pdf',
              fileSize: 1240500,
              uploadedAt: nowIso,
              encrypted: true,
              dataUrl: null,
            },
          ],
          denial_notice: [],
          police_report: [],
          garage_proforma: [],
        },
        createdAt: nowIso,
        updatedAt: nowIso,
        submittedAt: null,
      },
    ],
    notifications: [
      {
        id: 'notif-welcome-1',
        channel: 'Email',
        to: 'admin@claimshield.et',
        subject: 'New Attorney Application Pending Verification — Selamawit Tadesse',
        body: 'Advocate Selamawit Tadesse (Licence #MOJ-4482) has registered and uploaded a Ministry of Justice licence copy. Please review in UI-12 Admin Verification.',
        timestamp: nowIso,
        read: false,
        actionType: null,
        actionToken: null,
      },
    ],
    caseCounter: 1,
  };
}

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  const [appState, setAppState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (err) {
      console.error('Failed to parse localStorage state:', err);
    }
    return createInitialState();
  });

  // Active session & navigation state
  const [currentUserId, setCurrentUserId] = useState(null);
  const [activeView, setActiveView] = useState('login'); // login | register | dashboard | wizard | case_detail | attorney_home | admin | forbidden
  const [registerTab, setRegisterTab] = useState('policyholder'); // policyholder | attorney
  const [activeDisputeId, setActiveDisputeId] = useState(null);
  const [wizardStep, setWizardStep] = useState(1); // 1 | 2 | 3 | 4 (Confirmation)

  // UI overlays & helpers
  const [demoBarOpen, setDemoBarOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [signedPreviewDoc, setSignedPreviewDoc] = useState(null);
  const [forgotPwdOpen, setForgotPwdOpen] = useState(false);
  const [resetPwdTargetEmail, setResetPwdTargetEmail] = useState(null);

  // Sync appState to localStorage (with quota fallback for large base64 files)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch (err) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stripDataUrlsForStorage(appState)));
      } catch (fallbackErr) {
        console.error('Failed to save state to localStorage:', fallbackErr);
      }
    }
  }, [appState]);

  const currentUser = useMemo(
    () => appState.users.find((u) => u.id === currentUserId) || null,
    [appState.users, currentUserId]
  );

  const unreadCount = useMemo(
    () => appState.notifications.filter((n) => !n.read).length,
    [appState.notifications]
  );

  const showToast = (message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const addNotification = (notif) => {
    setAppState((prev) => ({
      ...prev,
      notifications: [
        {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
          read: false,
          ...notif,
        },
        ...prev.notifications,
      ],
    }));
  };

  const routeToRoleHome = (user) => {
    if (user.role === 'admin') {
      setActiveView('admin');
    } else if (user.role === 'attorney') {
      setActiveView('attorney_home');
    } else {
      setActiveView('dashboard');
    }
  };

  const handleQuickLogin = (email) => {
    const user = appState.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      showToast('Demo user not found. Try resetting demo data.', 'error');
      return;
    }
    setCurrentUserId(user.id);
    routeToRoleHome(user);
    showToast(`Signed in as ${user.fullName} (${user.role})`, 'success');
  };

  const handleResetDemo = () => {
    const fresh = createInitialState();
    setAppState(fresh);
    setCurrentUserId(null);
    setActiveView('login');
    setActiveDisputeId(null);
    setWizardStep(1);
    setInboxOpen(false);
    showToast('Demo data reset to Sprint 1 defaults.', 'info');
  };

  const handleLogout = () => {
    setCurrentUserId(null);
    setActiveView('login');
    setActiveDisputeId(null);
    showToast('You have been logged out securely.', 'info');
  };

  const handleVerifyEmailLink = (email, notifId) => {
    setAppState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.email.toLowerCase() === email.toLowerCase() ? { ...u, emailVerified: true } : u
      ),
      notifications: prev.notifications.map((n) => (n.id === notifId ? { ...n, read: true } : n)),
    }));
    showToast(`Email verified for ${email}! You can now log in.`, 'success');
    setInboxOpen(false);
    setActiveView('login');
  };

  const handleOpenResetPassword = (email, notifId) => {
    setAppState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === notifId ? { ...n, read: true } : n)),
    }));
    setInboxOpen(false);
    setResetPwdTargetEmail(email);
  };

  const markAllRead = () => {
    setAppState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  };

  const navigateToAdmin = () => {
    if (!currentUser || currentUser.role !== 'admin') {
      setActiveView('forbidden');
      return;
    }
    setActiveView('admin');
  };

  const isLandingView = activeView === 'login';

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 flex flex-col font-sans">
      {/* ==================== REFINED SPRINT 1 DEMO UTILITY STRIP ==================== */}
      <div className="bg-[#071120] text-slate-300 border-b border-white/10 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[#C89D4C] font-semibold tracking-wide uppercase text-[10px]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Sprint 1 Prototype Controls
            </span>
            <button
              onClick={() => setDemoBarOpen(!demoBarOpen)}
              className="text-slate-300 hover:text-white inline-flex items-center gap-1 transition"
            >
              {demoBarOpen ? 'Hide Quick Logins' : 'Quick Demo Logins'}
              {demoBarOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setInboxOpen(true)}
              className="relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 transition"
            >
              <Bell className="w-3.5 h-3.5 text-[#C89D4C]" />
              <span>Inbox</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-[1px] rounded-full bg-[#B91C1C] text-white text-[10px] font-bold">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition"
              title="Reset all localStorage data to initial Sprint 1 demo state"
            >
              <RefreshCw className="w-3 h-3" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>
          </div>
        </div>

        {demoBarOpen && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center gap-2 border-t border-white/10 bg-[#0A172B]">
            <span className="text-slate-400 text-[11px] mr-1">1-Click Role Switch:</span>
            <button
              onClick={() => handleQuickLogin('abebe.test@claimshield.et')}
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white border border-white/10 transition"
            >
              Policyholder (Abebe)
            </button>
            <button
              onClick={() => handleQuickLogin('selamawit.law@claimshield.et')}
              className="px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/25 transition"
            >
              Pending Attorney (Selamawit)
            </button>
            <button
              onClick={() => handleQuickLogin('admin@claimshield.et')}
              className="px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-400/25 transition"
            >
              Admin (Dr. Dawit)
            </button>
            <button
              onClick={navigateToAdmin}
              className="ml-auto px-2.5 py-1 rounded bg-white/5 hover:bg-white/15 text-slate-300 border border-white/10 transition"
              title="Test RBAC HTTP 403 when not logged in as Admin"
            >
              Test Admin RBAC (UI-12)
            </button>
          </div>
        )}
      </div>

      {/* ==================== MAIN NAVIGATION HEADER ==================== */}
      <header className="bg-[#0B1A30] text-white border-b border-white/10 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => (currentUser ? routeToRoleHome(currentUser) : setActiveView('login'))}
            className="flex items-center gap-3 text-left focus:outline-none group"
          >
            <div className="w-9 h-9 rounded-lg border border-[#C89D4C]/40 bg-[#122645] flex items-center justify-center group-hover:border-[#C89D4C] transition">
              <Scale className="w-5 h-5 text-[#C89D4C]" />
            </div>
            <div>
              <div className="font-serif font-bold text-lg tracking-wide text-white leading-none">
                CLAIMSHIELD
              </div>
              <div className="text-[10px] text-[#C89D4C] uppercase tracking-[0.18em] font-medium mt-1 hidden sm:block">
                Motor Insurance Advocacy
              </div>
            </div>
          </button>

          <nav className="flex items-center gap-2 sm:gap-3">
            {!currentUser ? (
              <>
                <button
                  onClick={() => setActiveView('login')}
                  className={`px-3.5 py-1.5 rounded text-sm font-medium transition ${activeView === 'login' ? 'text-[#C89D4C]' : 'text-slate-200 hover:text-white'
                    }`}
                >
                  Client Sign In
                </button>
                <button
                  onClick={() => {
                    setRegisterTab('attorney');
                    setActiveView('register');
                  }}
                  className="hidden sm:inline-flex px-3.5 py-1.5 rounded text-sm font-medium text-slate-200 hover:text-white transition"
                >
                  For Attorneys
                </button>
                <button
                  onClick={() => {
                    setRegisterTab('policyholder');
                    setActiveView('register');
                  }}
                  className="px-4 py-2 rounded bg-[#C89D4C] hover:bg-[#B58938] text-[#0B1A30] text-xs font-bold uppercase tracking-wider transition shadow-sm"
                >
                  Start a Dispute
                </button>
              </>
            ) : (
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="hidden md:flex flex-col items-end">
                  <span className="text-sm font-semibold text-white leading-tight">{currentUser.fullName}</span>
                  <span className="text-[10px] text-[#C89D4C] uppercase tracking-[0.14em] font-semibold">
                    {currentUser.role}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold uppercase tracking-wider text-slate-200 transition"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#C89D4C]" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            )}
          </nav>
        </div>
      </header>

      {/* ==================== TOAST FEEDBACK ==================== */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100%-2.5rem)] transition-all">
          <div
            className={`rounded-lg shadow-xl p-3.5 border flex items-start gap-2.5 text-sm font-medium ${toast.type === 'error'
                ? 'bg-red-50 text-red-950 border-red-300'
                : toast.type === 'info'
                  ? 'bg-[#0B1A30] text-white border-[#C89D4C]/40'
                  : 'bg-emerald-50 text-emerald-950 border-emerald-300'
              }`}
          >
            {toast.type === 'error' ? (
              <XCircle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
            ) : toast.type === 'info' ? (
              <Info className="w-5 h-5 text-[#C89D4C] shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-[#0D7A5F] shrink-0 mt-0.5" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== MAIN CONTENT ROUTER ==================== */}
      <main className={isLandingView ? 'flex-1' : 'flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10'}>
        {activeView === 'login' && (
          <LoginView
            users={appState.users}
            setAppState={setAppState}
            onLoginSuccess={(user) => {
              setCurrentUserId(user.id);
              routeToRoleHome(user);
              showToast(`Welcome back, ${user.fullName}!`, 'success');
            }}
            onGoRegister={(tab) => {
              setRegisterTab(tab || 'policyholder');
              setActiveView('register');
            }}
            onOpenForgotPwd={() => setForgotPwdOpen(true)}
            onOpenInbox={() => setInboxOpen(true)}
          />
        )}

        {activeView === 'register' && (
          <RegisterView
            initialTab={registerTab}
            users={appState.users}
            setAppState={setAppState}
            addNotification={addNotification}
            showToast={showToast}
            onGoLogin={() => setActiveView('login')}
            onOpenInbox={() => setInboxOpen(true)}
          />
        )}

        {activeView === 'dashboard' && currentUser?.role === 'policyholder' && (
          <PolicyholderDashboard
            user={currentUser}
            disputes={appState.disputes.filter((d) => d.ownerId === currentUser.id)}
            onStartNew={() => {
              const newId = `draft-${Date.now()}`;
              const nowIso = new Date().toISOString();
              const blankDispute = {
                id: newId,
                caseId: null,
                ownerId: currentUser.id,
                ownerName: currentUser.fullName,
                status: 'Draft',
                insurer: '',
                policyNumber: '',
                incidentDate: '',
                denialDate: '',
                claimedAmount: '',
                offeredAmount: '',
                appealDeadline: '',
                description: '',
                urgent: false,
                documents: {
                  policy_copy: [],
                  denial_notice: [],
                  police_report: [],
                  garage_proforma: [],
                },
                createdAt: nowIso,
                updatedAt: nowIso,
                submittedAt: null,
              };
              setAppState((prev) => ({
                ...prev,
                disputes: [blankDispute, ...prev.disputes],
              }));
              setActiveDisputeId(newId);
              setWizardStep(1);
              setActiveView('wizard');
            }}
            onResumeDraft={(id) => {
              setActiveDisputeId(id);
              setWizardStep(1);
              setActiveView('wizard');
            }}
            onViewCase={(id) => {
              setActiveDisputeId(id);
              setActiveView('case_detail');
            }}
            onDeleteDraft={(id) => {
              setAppState((prev) => ({
                ...prev,
                disputes: prev.disputes.filter((d) => d.id !== id),
              }));
              showToast('Draft dispute deleted.', 'info');
            }}
          />
        )}

        {activeView === 'wizard' && currentUser?.role === 'policyholder' && (
          <DisputeWizard
            user={currentUser}
            dispute={appState.disputes.find((d) => d.id === activeDisputeId)}
            allUserDisputes={appState.disputes.filter((d) => d.ownerId === currentUser.id)}
            caseCounter={appState.caseCounter}
            step={wizardStep}
            setStep={setWizardStep}
            setAppState={setAppState}
            addNotification={addNotification}
            showToast={showToast}
            onPreviewDoc={(doc) => setSignedPreviewDoc(doc)}
            onExit={() => setActiveView('dashboard')}
          />
        )}

        {activeView === 'case_detail' && currentUser?.role === 'policyholder' && (
          <CaseDetailView
            dispute={appState.disputes.find((d) => d.id === activeDisputeId)}
            onBack={() => setActiveView('dashboard')}
            onPreviewDoc={(doc) => setSignedPreviewDoc(doc)}
          />
        )}

        {activeView === 'attorney_home' && currentUser?.role === 'attorney' && (
          <AttorneyHomeView user={currentUser} onPreviewDoc={(doc) => setSignedPreviewDoc(doc)} />
        )}

        {activeView === 'admin' && currentUser?.role === 'admin' && (
          <AdminVerificationView
            users={appState.users}
            disputes={appState.disputes}
            setAppState={setAppState}
            addNotification={addNotification}
            showToast={showToast}
            onPreviewDoc={(doc) => setSignedPreviewDoc(doc)}
          />
        )}

        {activeView === 'forbidden' && (
          <ForbiddenView
            currentUser={currentUser}
            onReturn={() => (currentUser ? routeToRoleHome(currentUser) : setActiveView('login'))}
          />
        )}
      </main>

      {/* ==================== FOOTER ==================== */}
      <footer className="bg-[#0B1A30] text-slate-400 border-t border-white/10 py-5 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            <strong className="text-white font-serif tracking-wide">CLAIMSHIELD</strong> · Motor Insurance Dispute & Legal Consultation · Addis Ababa, Ethiopia
          </span>
          <span>Proclamation No. 799/2013 & NBE Directive FCP/01/2020 Compliant Intake</span>
        </div>
      </footer>

      {/* ==================== MODALS ==================== */}
      {inboxOpen && (
        <NotificationsInboxModal
          notifications={appState.notifications}
          onClose={() => setInboxOpen(false)}
          onMarkAllRead={markAllRead}
          onVerifyEmail={handleVerifyEmailLink}
          onOpenResetPwd={handleOpenResetPassword}
        />
      )}

      {signedPreviewDoc && (
        <SignedUrlPreviewModal
          doc={signedPreviewDoc}
          onClose={() => setSignedPreviewDoc(null)}
        />
      )}

      {forgotPwdOpen && (
        <ForgotPasswordModal
          users={appState.users}
          addNotification={addNotification}
          showToast={showToast}
          onClose={() => setForgotPwdOpen(false)}
          onOpenInbox={() => {
            setForgotPwdOpen(false);
            setInboxOpen(true);
          }}
        />
      )}

      {resetPwdTargetEmail && (
        <ResetPasswordModal
          email={resetPwdTargetEmail}
          setAppState={setAppState}
          showToast={showToast}
          onClose={() => setResetPwdTargetEmail(null)}
        />
      )}
    </div>
  );
}

// ============================================================================
// UI-1: EDITORIAL LANDING & LOGIN SCREEN (US-01)
// ============================================================================
function LoginView({ users, setAppState, onLoginSuccess, onGoRegister, onOpenForgotPwd, onOpenInbox }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const matchedUser = useMemo(
    () => users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()),
    [users, email]
  );

  const lockoutRemainingSec = useMemo(() => {
    if (!matchedUser?.lockoutUntil) return 0;
    const diff = Math.ceil((matchedUser.lockoutUntil - nowTick) / 1000);
    return diff > 0 ? diff : 0;
  }, [matchedUser, nowTick]);

  const formatCountdown = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setUnverifiedEmail(null);

    const user = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user) {
      setError('No account found with that email address. Please check your spelling or register.');
      return;
    }

    if (user.lockoutUntil && user.lockoutUntil > Date.now()) {
      setError('This account is temporarily locked due to 5 failed login attempts.');
      return;
    }

    if (!user.emailVerified) {
      setUnverifiedEmail(user.email);
      setError('Your email address is not yet verified. Open the 24-hour verification link in the Inbox.');
      return;
    }

    if (user.password !== password) {
      const nextAttempts = (user.failedAttempts || 0) + 1;
      const shouldLock = nextAttempts >= 5;
      const lockoutUntil = shouldLock ? Date.now() + 15 * 60 * 1000 : null;

      setAppState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === user.id
            ? { ...u, failedAttempts: shouldLock ? 0 : nextAttempts, lockoutUntil }
            : u
        ),
      }));

      if (shouldLock) {
        setError('5 failed login attempts reached. Your account has been locked for 15 minutes for security.');
      } else {
        setError(`Incorrect password. ${5 - nextAttempts} attempt(s) remaining before 15-minute lockout.`);
      }
      return;
    }

    setAppState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === user.id ? { ...u, failedAttempts: 0, lockoutUntil: null } : u
      ),
    }));
    onLoginSuccess(user);
  };

  return (
    <div>
      {/* ==================== DARK NAVY HERO SECTION ==================== */}
      <section className="bg-[#0B1A30] text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Editorial Legal Copy */}
          <div className="lg:col-span-7 space-y-6">
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C89D4C]">
              Defending Policyholders. Enforcing Fair Settlements.
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold leading-[1.12] tracking-tight text-white">
              Unwavering Counsel for Denied Motor Claims.
            </h1>
            <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-2xl">
              ClaimShield connects Ethiopian motorists with Ministry of Justice-verified advocates through a structured, AES-256 encrypted intake channel—eliminating paperwork delays and protecting critical statutory deadlines.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => onGoRegister('policyholder')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded bg-[#C89D4C] hover:bg-[#B58938] text-[#0B1A30] text-xs font-bold uppercase tracking-wider transition shadow-md"
              >
                File a Claim Dispute
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onGoRegister('attorney')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded border border-white/25 hover:border-[#C89D4C] hover:text-[#C89D4C] text-white text-xs font-bold uppercase tracking-wider transition"
              >
                Attorney Application
              </button>
            </div>

            {/* Trust Credentials Row */}
            <div className="pt-4 flex flex-wrap items-center gap-x-8 gap-y-3 text-xs text-slate-300 border-t border-white/10">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#C89D4C]" />
                <span>Proclamation No. 799/2013</span>
              </div>
              <div className="flex items-center gap-2">
                <Gavel className="w-4 h-4 text-[#C89D4C]" />
                <span>NBE Directive FCP/01/2020</span>
              </div>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#C89D4C]" />
                <span>AES-256 Evidence Vault</span>
              </div>
            </div>
          </div>

          {/* Right: UI-1 Sign-In Card */}
          <div className="lg:col-span-5">
            <div className="bg-white text-slate-900 rounded-xl shadow-2xl border border-[#E5E2DA] p-6 sm:p-8">
              <div className="mb-6">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C89D4C]">
                  Client & Counsel Portal
                </div>
                <h2 className="font-serif text-2xl font-bold text-[#0B1A30] mt-1">Sign in to ClaimShield</h2>
                <p className="text-xs text-slate-500 mt-1">Access your dispute workspace, attorney portal, or admin console.</p>
              </div>

              {lockoutRemainingSec > 0 && (
                <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-sm flex items-start gap-2.5">
                  <Lock className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-xs uppercase tracking-wide">Account Locked (15-Min Security Hold)</div>
                    <p className="text-xs mt-0.5">
                      Too many failed login attempts. Try again in{' '}
                      <span className="font-mono font-bold text-[#B91C1C]">{formatCountdown(lockoutRemainingSec)}</span>.
                    </p>
                  </div>
                </div>
              )}

              {error && lockoutRemainingSec === 0 && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                  <div className="flex-1 leading-relaxed">
                    <span>{error}</span>
                    {unverifiedEmail && (
                      <button
                        type="button"
                        onClick={onOpenInbox}
                        className="block mt-1.5 font-semibold text-[#0B1A30] underline hover:text-[#C89D4C]"
                      >
                        Open Notifications Inbox →
                      </button>
                    )}
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="abebe.test@claimshield.et"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D8D4CA] focus:ring-2 focus:ring-[#C89D4C]/40 focus:border-[#0B1A30] text-sm outline-none transition"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={onOpenForgotPwd}
                      className="text-xs font-semibold text-[#0B1A30] hover:text-[#C89D4C] transition"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D8D4CA] focus:ring-2 focus:ring-[#C89D4C]/40 focus:border-[#0B1A30] text-sm outline-none transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={lockoutRemainingSec > 0}
                  className="w-full py-3 px-4 rounded-lg bg-[#0B1A30] hover:bg-[#122645] disabled:bg-slate-400 text-white font-semibold text-sm tracking-wide transition shadow-sm"
                >
                  Sign In
                </button>
              </form>

              <div className="mt-6 pt-5 border-t border-[#E5E2DA] space-y-2.5">
                <p className="text-[11px] text-center uppercase tracking-wider text-slate-400 font-semibold">
                  New to ClaimShield?
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => onGoRegister('policyholder')}
                    className="py-2 px-3 rounded-lg border border-[#D8D4CA] hover:border-[#0B1A30] hover:bg-[#FAF9F6] text-xs font-semibold text-[#0B1A30] transition"
                  >
                    Register Policyholder
                  </button>
                  <button
                    onClick={() => onGoRegister('attorney')}
                    className="py-2 px-3 rounded-lg border border-[#D8D4CA] hover:border-[#0B1A30] hover:bg-[#FAF9F6] text-xs font-semibold text-[#0B1A30] transition"
                  >
                    Register Attorney
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Stats Bar inside Hero */}
        <div className="bg-[#081324] border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 md:grid-cols-4 gap-6 text-center md:text-left">
            <div>
              <div className="font-serif text-2xl sm:text-3xl font-bold text-[#C89D4C]">&lt; 10 Min</div>
              <div className="text-xs text-slate-400 mt-0.5">Structured Attorney Screening</div>
            </div>
            <div>
              <div className="font-serif text-2xl sm:text-3xl font-bold text-[#C89D4C]">AES-256</div>
              <div className="text-xs text-slate-400 mt-0.5">Encrypted Evidence Vault</div>
            </div>
            <div>
              <div className="font-serif text-2xl sm:text-3xl font-bold text-[#C89D4C]">≤ 7 Days</div>
              <div className="text-xs text-slate-400 mt-0.5">Automated Urgent Deadline Flagging</div>
            </div>
            <div>
              <div className="font-serif text-2xl sm:text-3xl font-bold text-[#C89D4C]">100%</div>
              <div className="text-xs text-slate-400 mt-0.5">MOJ-Verified Legal Counsel</div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== FOCUSED PRACTICE AREAS SECTION ==================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C89D4C]">
            Areas of Advocacy
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#0B1A30] mt-1.5">
            Focused Motor Insurance Dispute Resolution
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: Scale,
              title: 'Third-Party Liability',
              desc: 'Enforce statutory compensation under Proclamation No. 799/2013 when at-fault insurers delay or deny.',
            },
            {
              icon: Shield,
              title: 'Underpaid Settlements',
              desc: 'Challenge lowball repair offers with itemized garage proformas and versioned photographic evidence.',
            },
            {
              icon: Clock,
              title: 'Statutory Deadlines',
              desc: 'Automatic urgency detection for appeals within 7 days, plus remedies for elapsed complaint windows.',
            },
            {
              icon: UserCheck,
              title: 'NBE Escalation',
              desc: 'Prepare complete, attorney-reviewed dossiers ready for National Bank of Ethiopia FCPED review.',
            },
          ].map((item) => {
            const IconComp = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white rounded-xl border border-[#E5E2DA] border-t-2 border-t-[#C89D4C] p-6 shadow-sm hover:shadow-md transition"
              >
                <div className="w-10 h-10 rounded-lg bg-[#FAF9F6] border border-[#E5E2DA] flex items-center justify-center mb-4">
                  <IconComp className="w-5 h-5 text-[#C89D4C]" />
                </div>
                <h3 className="font-serif font-bold text-lg text-[#0B1A30]">{item.title}</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// UI-2: REGISTRATION (POLICYHOLDER US-01 & ATTORNEY US-02)
// ============================================================================
function RegisterView({ initialTab, users, setAppState, addNotification, showToast, onGoLogin, onOpenInbox }) {
  const [tab, setTab] = useState(initialTab);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [licenceNumber, setLicenceNumber] = useState('');
  const [yearsOfPractice, setYearsOfPractice] = useState('');
  const [languages, setLanguages] = useState(['Amharic', 'English']);
  const [specializations, setSpecializations] = useState([]);
  const [licenceDoc, setLicenceDoc] = useState(null);

  const [errors, setErrors] = useState({});
  const [submittedEmail, setSubmittedEmail] = useState(null);

  const toggleItem = (list, setList, val) => {
    setList(list.includes(val) ? list.filter((i) => i !== val) : [...list, val]);
  };

  const handleLicenceUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowed.includes(file.type)) {
      setErrors((prev) => ({ ...prev, licenceDoc: 'Only PDF, JPG, or PNG files are accepted.' }));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, licenceDoc: 'File exceeds the 10 MB maximum size limit.' }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLicenceDoc({
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        uploadedAt: new Date().toISOString(),
        encrypted: true,
        dataUrl: reader.result,
      });
      setErrors((prev) => ({ ...prev, licenceDoc: undefined }));
    };
    reader.readAsDataURL(file);
  };

  const handleUseSampleLicence = () => {
    setLicenceDoc({
      fileName: `MOJ_Licence_${licenceNumber || '9910'}.pdf`,
      fileType: 'application/pdf',
      fileSize: 892400,
      uploadedAt: new Date().toISOString(),
      encrypted: true,
      previewNote: `Sample Federal Ministry of Justice Advocate Licence (${licenceNumber || 'MOJ-9910'})`,
    });
    setErrors((prev) => ({ ...prev, licenceDoc: undefined }));
  };

  const validate = () => {
    const errs = {};
    if (!fullName.trim() || fullName.trim().length < 3) {
      errs.fullName = 'Please enter your full name (at least 3 characters).';
    }
    if (!/^(09|07)\d{8}$/.test(phone.trim())) {
      errs.phone = 'Enter a valid 10-digit Ethiopian phone number starting with 09 or 07 (e.g., 0911223344).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Please enter a valid email address.';
    } else if (users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
      errs.email = 'An account with this email address already exists.';
    }
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      errs.password = 'Password must be at least 8 characters and include both letters and numbers.';
    }

    if (tab === 'attorney') {
      if (!licenceNumber.trim()) {
        errs.licenceNumber = 'Ministry of Justice licence number is required (e.g., MOJ-4482).';
      }
      const yrs = Number(yearsOfPractice);
      if (!yearsOfPractice || Number.isNaN(yrs) || yrs < 0 || yrs > 60) {
        errs.yearsOfPractice = 'Enter valid years of legal practice (0–60).';
      }
      if (languages.length === 0) {
        errs.languages = 'Select at least one working language.';
      }
      if (specializations.length === 0) {
        errs.specializations = 'Select at least one motor insurance specialization.';
      }
      if (!licenceDoc) {
        errs.licenceDoc = 'Please upload your Ministry of Justice licence copy (PDF/JPG/PNG ≤10 MB).';
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const newUser = {
      id: `usr-${Date.now()}`,
      role: tab,
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim().toLowerCase(),
      password,
      emailVerified: false,
      failedAttempts: 0,
      lockoutUntil: null,
      createdAt: new Date().toISOString(),
      ...(tab === 'attorney'
        ? {
          attorneyStatus: 'Pending',
          rejectionReason: '',
          licenceNumber: licenceNumber.trim(),
          yearsOfPractice: Number(yearsOfPractice),
          languages,
          specializations,
          licenceDoc,
        }
        : {}),
    };

    setAppState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
    }));

    addNotification({
      channel: 'Email',
      to: newUser.email,
      subject: 'Verify Your ClaimShield Account (24-Hour Link)',
      body: `Hello ${newUser.fullName}, please click the button below within 24 hours to activate your ClaimShield ${tab} account.`,
      actionType: 'verify_email',
      actionToken: newUser.email,
    });

    if (tab === 'attorney') {
      addNotification({
        channel: 'Email',
        to: 'admin@claimshield.et',
        subject: `Pending Attorney Licence Review — ${newUser.fullName}`,
        body: `Advocate ${newUser.fullName} (Licence #${newUser.licenceNumber}) registered in Pending status. Review their licence in UI-12.`,
        actionType: null,
      });
    }

    setSubmittedEmail(newUser.email);
    showToast('Registration submitted! Open the Inbox to verify your email.', 'success');
  };

  if (submittedEmail) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-xl shadow-md border border-[#E5E2DA] border-t-4 border-t-[#C89D4C] p-8 text-center">
        <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-[#0D7A5F] flex items-center justify-center mx-auto mb-4">
          <Mail className="w-7 h-7" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-[#0B1A30]">Verify Your Email Address</h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          We sent a <strong>24-hour verification link</strong> to <strong className="text-slate-900">{submittedEmail}</strong>.
          {tab === 'attorney' && (
            <span className="block mt-3 text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs">
              Your attorney account is in <strong>Pending</strong> status and will not receive case offers until a ClaimShield Administrator verifies your MOJ licence copy.
            </span>
          )}
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={onOpenInbox}
            className="px-5 py-2.5 rounded-lg bg-[#0B1A30] hover:bg-[#122645] text-white text-sm font-semibold transition"
          >
            Open Inbox & Verify
          </button>
          <button
            onClick={onGoLogin}
            className="px-5 py-2.5 rounded-lg border border-[#D8D4CA] hover:bg-[#FAF9F6] text-slate-700 text-sm font-semibold transition"
          >
            Back to Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-md border border-[#E5E2DA] overflow-hidden">
      <div className="bg-[#0B1A30] text-white p-6 sm:p-7 border-b border-white/10">
        <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C89D4C]">
          Account Onboarding
        </span>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold mt-1">Create Your ClaimShield Account</h1>
        <p className="text-sm text-slate-300 mt-1">Select your role below. Email verification is required prior to sign-in.</p>
      </div>

      {/* Role Tabs */}
      <div className="grid grid-cols-2 border-b border-[#E5E2DA] bg-[#FAF9F6]">
        <button
          type="button"
          onClick={() => {
            setTab('policyholder');
            setErrors({});
          }}
          className={`py-3.5 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition ${tab === 'policyholder'
              ? 'border-[#C89D4C] text-[#0B1A30] bg-white'
              : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          <User className="w-4 h-4 text-[#C89D4C]" />
          Policyholder
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('attorney');
            setErrors({});
          }}
          className={`py-3.5 text-sm font-semibold flex items-center justify-center gap-2 border-b-2 transition ${tab === 'attorney'
              ? 'border-[#C89D4C] text-[#0B1A30] bg-white'
              : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          <Briefcase className="w-4 h-4 text-[#C89D4C]" />
          Independent Attorney
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">Full Name *</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={tab === 'attorney' ? 'e.g., Selamawit Tadesse' : 'e.g., Abebe Bikila'}
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none ${errors.fullName ? 'border-[#B91C1C] bg-red-50/30' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                }`}
            />
            {errors.fullName && <p className="text-xs text-[#B91C1C] mt-1">{errors.fullName}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">Ethiopian Phone (09/07) *</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0911223344"
              maxLength={10}
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none ${errors.phone ? 'border-[#B91C1C] bg-red-50/30' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                }`}
            />
            {errors.phone && <p className="text-xs text-[#B91C1C] mt-1">{errors.phone}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">Email Address *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.et"
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none ${errors.email ? 'border-[#B91C1C] bg-red-50/30' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                }`}
            />
            {errors.email && <p className="text-xs text-[#B91C1C] mt-1">{errors.email}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">Password (≥8 alphanumeric) *</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 chars, letters + numbers"
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none ${errors.password ? 'border-[#B91C1C] bg-red-50/30' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                }`}
            />
            {errors.password && <p className="text-xs text-[#B91C1C] mt-1">{errors.password}</p>}
          </div>
        </div>

        {tab === 'attorney' && (
          <div className="pt-5 border-t border-[#E5E2DA] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">MOJ Licence Number *</label>
                <input
                  type="text"
                  value={licenceNumber}
                  onChange={(e) => setLicenceNumber(e.target.value)}
                  placeholder="e.g., MOJ-4482"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none ${errors.licenceNumber ? 'border-[#B91C1C] bg-red-50/30' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                    }`}
                />
                {errors.licenceNumber && <p className="text-xs text-[#B91C1C] mt-1">{errors.licenceNumber}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">Years of Practice *</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={yearsOfPractice}
                  onChange={(e) => setYearsOfPractice(e.target.value)}
                  placeholder="e.g., 6"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none ${errors.yearsOfPractice ? 'border-[#B91C1C] bg-red-50/30' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                    }`}
                />
                {errors.yearsOfPractice && <p className="text-xs text-[#B91C1C] mt-1">{errors.yearsOfPractice}</p>}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">Working Languages *</label>
              <div className="flex flex-wrap gap-2">
                {WORKING_LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => toggleItem(languages, setLanguages, lang)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${languages.includes(lang)
                        ? 'bg-[#0B1A30] text-white border-[#0B1A30]'
                        : 'bg-white text-slate-700 border-[#D8D4CA] hover:bg-[#FAF9F6]'
                      }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
              {errors.languages && <p className="text-xs text-[#B91C1C] mt-1">{errors.languages}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
                Motor Insurance Specializations (Select ≥1) *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ATTORNEY_SPECIALIZATIONS.map((spec) => (
                  <label
                    key={spec}
                    className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition ${specializations.includes(spec)
                        ? 'bg-[#FAF9F6] border-[#C89D4C] text-[#0B1A30]'
                        : 'bg-white border-[#E5E2DA] text-slate-700 hover:bg-[#FAF9F6]'
                      }`}
                  >
                    <input
                      type="checkbox"
                      checked={specializations.includes(spec)}
                      onChange={() => toggleItem(specializations, setSpecializations, spec)}
                      className="rounded accent-[#0B1A30]"
                    />
                    {spec}
                  </label>
                ))}
              </div>
              {errors.specializations && <p className="text-xs text-[#B91C1C] mt-1">{errors.specializations}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
                Ministry of Justice Licence Copy (PDF/JPG/PNG ≤10 MB) *
              </label>
              <div className="border-2 border-dashed border-[#D8D4CA] rounded-xl p-4 bg-[#FAF9F6]">
                {licenceDoc ? (
                  <div className="flex items-center justify-between gap-2 bg-white p-3 rounded-lg border border-emerald-200">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileCheck className="w-5 h-5 text-[#0D7A5F] shrink-0" />
                      <div className="truncate">
                        <div className="text-xs font-semibold text-slate-900 truncate">{licenceDoc.fileName}</div>
                        <div className="text-[11px] text-slate-500">{formatBytes(licenceDoc.fileSize)} · AES-256 Ready</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLicenceDoc(null)}
                      className="text-xs text-[#B91C1C] font-semibold hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#D8D4CA] hover:border-[#0B1A30] text-xs font-semibold text-[#0B1A30] shadow-sm">
                      <Upload className="w-4 h-4 text-[#C89D4C]" />
                      Choose File
                      <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={handleLicenceUpload} className="hidden" />
                    </label>
                    <button
                      type="button"
                      onClick={handleUseSampleLicence}
                      className="text-xs font-semibold text-[#0B1A30] hover:text-[#C89D4C] underline underline-offset-2"
                    >
                      + Attach Sample MOJ Licence PDF (Demo)
                    </button>
                  </div>
                )}
              </div>
              {errors.licenceDoc && <p className="text-xs text-[#B91C1C] mt-1">{errors.licenceDoc}</p>}
            </div>
          </div>
        )}

        <div className="pt-3 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#E5E2DA]">
          <button
            type="button"
            onClick={onGoLogin}
            className="text-xs font-semibold text-slate-600 hover:text-[#0B1A30]"
          >
            Already have an account? Sign In
          </button>
          <button
            type="submit"
            className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-[#C89D4C] hover:bg-[#B58938] text-[#0B1A30] font-bold text-xs uppercase tracking-wider transition shadow-sm"
          >
            {tab === 'attorney' ? 'Submit Attorney Application' : 'Create Policyholder Account'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ============================================================================
// UI-3: POLICYHOLDER DASHBOARD (US-04)
// ============================================================================
function PolicyholderDashboard({ user, disputes, onStartNew, onResumeDraft, onViewCase, onDeleteDraft }) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const activeCount = disputes.filter((d) => d.status === 'Draft' || d.status === 'Submitted').length;
  const draftCount = disputes.filter((d) => d.status === 'Draft').length;
  const urgentCount = disputes.filter((d) => d.urgent).length;
  const atMaxLimit = activeCount >= 3;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C89D4C]">
            Policyholder Workspace
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0B1A30] mt-0.5">
            Welcome, {user.fullName}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage your motor insurance disputes, encrypted evidence, and appeal deadlines.
          </p>
        </div>
        <button
          onClick={onStartNew}
          disabled={atMaxLimit}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C89D4C] hover:bg-[#B58938] disabled:bg-slate-300 disabled:text-slate-500 text-[#0B1A30] text-xs font-bold uppercase tracking-wider shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          New Dispute
        </button>
      </div>

      {atMaxLimit && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0" />
          <span>
            <strong>Maximum Active Disputes Reached (3/3):</strong> You can hold up to 3 active disputes at once. Delete an unused draft or wait for a case to close before starting another.
          </span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-5 border border-[#E5E2DA] border-t-2 border-t-[#0B1A30] shadow-sm">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Disputes</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-3xl font-bold text-[#0B1A30]">{activeCount}</span>
            <span className="text-sm text-slate-500">/ 3 max</span>
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[#E5E2DA] border-t-2 border-t-[#C89D4C] shadow-sm">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Saved Drafts</div>
          <div className="mt-2 font-serif text-3xl font-bold text-[#B45309]">{draftCount}</div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[#E5E2DA] border-t-2 border-t-[#B91C1C] shadow-sm">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Urgent Cases (≤7 Days)</div>
          <div className="mt-2 font-serif text-3xl font-bold text-[#B91C1C]">{urgentCount}</div>
        </div>
      </div>

      {/* Disputes List */}
      <div className="bg-white rounded-xl border border-[#E5E2DA] shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E2DA] bg-[#FAF9F6] flex items-center justify-between">
          <h2 className="font-serif font-bold text-lg text-[#0B1A30]">Your Motor Insurance Disputes</h2>
          <span className="text-xs font-medium text-slate-500">{disputes.length} total</span>
        </div>

        {disputes.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="font-serif font-bold text-slate-800 text-lg">No disputes yet</h3>
            <p className="text-sm text-slate-500 mt-1">Click “New Dispute” to begin your guided 3-step intake.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E2DA]">
            {disputes.map((d) => {
              const gap = Math.max(0, (Number(d.claimedAmount) || 0) - (Number(d.offeredAmount) || 0));
              const daysLeft = getDaysRemaining(d.appealDeadline);
              return (
                <div key={d.id} className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#FAF9F6]/70 transition">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm text-[#0B1A30]">
                        {d.caseId || `DRAFT-${d.id.slice(-4).toUpperCase()}`}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${d.status === 'Submitted'
                            ? 'bg-emerald-50 text-[#0D7A5F] border border-emerald-200'
                            : 'bg-amber-50 text-[#B45309] border border-amber-200'
                          }`}
                      >
                        {d.status}
                      </span>
                      {d.urgent && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-[#B91C1C] border border-red-200 inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          URGENT
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-slate-900">
                      {d.insurer || 'Insurer not selected yet'}{' '}
                      {d.policyNumber && <span className="text-slate-500 font-normal">· Policy #{d.policyNumber}</span>}
                    </div>
                    <div className="text-xs text-slate-600 flex flex-wrap gap-x-5 gap-y-1">
                      <span>Disputed Gap: <strong className="text-[#0B1A30]">{formatETB(gap)}</strong></span>
                      {d.appealDeadline && (
                        <span>
                          Appeal Deadline: <strong>{d.appealDeadline}</strong>{' '}
                          {daysLeft !== null && (
                            <span className={daysLeft <= 7 ? 'text-[#B91C1C] font-semibold' : 'text-slate-500'}>
                              ({daysLeft < 0 ? `${Math.abs(daysLeft)}d overdue` : `${daysLeft}d left`})
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {d.status === 'Draft' ? (
                      <>
                        <button
                          onClick={() => onResumeDraft(d.id)}
                          className="px-4 py-2 rounded-lg bg-[#0B1A30] hover:bg-[#122645] text-white text-xs font-semibold transition"
                        >
                          Resume Draft
                        </button>
                        {confirmDeleteId === d.id ? (
                          <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-lg">
                            <span className="text-xs text-red-900 font-medium">Delete?</span>
                            <button
                              onClick={() => {
                                onDeleteDraft(d.id);
                                setConfirmDeleteId(null);
                              }}
                              className="text-xs font-bold text-[#B91C1C] hover:underline"
                            >
                              Yes
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-xs text-slate-600 hover:underline"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(d.id)}
                            className="p-2 rounded-lg border border-[#D8D4CA] hover:bg-red-50 hover:border-red-300 text-slate-600 hover:text-[#B91C1C] transition"
                            title="Delete Draft"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        onClick={() => onViewCase(d.id)}
                        className="px-4 py-2 rounded-lg border border-[#D8D4CA] hover:border-[#0B1A30] hover:bg-[#FAF9F6] text-[#0B1A30] text-xs font-semibold transition"
                      >
                        View Case Details
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// UI-4, UI-5, UI-6: GUIDED 3-STEP DISPUTE INTAKE WIZARD (US-04, US-05, US-06)
// ============================================================================
function DisputeWizard({
  user,
  dispute,
  allUserDisputes,
  caseCounter,
  step,
  setStep,
  setAppState,
  addNotification,
  showToast,
  onPreviewDoc,
  onExit,
}) {
  const [form, setForm] = useState(() => ({
    insurer: dispute?.insurer || '',
    policyNumber: dispute?.policyNumber || '',
    incidentDate: dispute?.incidentDate || '',
    denialDate: dispute?.denialDate || '',
    claimedAmount: dispute?.claimedAmount || '',
    offeredAmount: dispute?.offeredAmount || '',
    appealDeadline: dispute?.appealDeadline || '',
    description: dispute?.description || '',
  }));

  const [step1Errors, setStep1Errors] = useState({});
  const [autoSaveTime, setAutoSaveTime] = useState(null);
  const [autoSaveCountdown, setAutoSaveCountdown] = useState(60);
  const [expandedSlotHistory, setExpandedSlotHistory] = useState({});
  const [vaultError, setVaultError] = useState('');
  const [submittedRecord, setSubmittedRecord] = useState(null);

  const formRef = useRef(form);
  formRef.current = form;

  const totalFilesCount = useMemo(() => {
    if (!dispute?.documents) return 0;
    return Object.values(dispute.documents).reduce((sum, arr) => sum + arr.length, 0);
  }, [dispute?.documents]);

  const saveDraftToState = (silent = false) => {
    if (!dispute || dispute.status === 'Submitted') return;
    const f = formRef.current;
    const daysLeft = getDaysRemaining(f.appealDeadline);
    const isUrgent = daysLeft !== null && daysLeft <= 7;

    setAppState((prev) => ({
      ...prev,
      disputes: prev.disputes.map((d) =>
        d.id === dispute.id
          ? { ...d, ...f, urgent: isUrgent, updatedAt: new Date().toISOString() }
          : d
      ),
    }));
    setAutoSaveTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    setAutoSaveCountdown(60);
    if (!silent) showToast('Draft saved successfully.', 'success');
  };

  useEffect(() => {
    if (!dispute || dispute.status === 'Submitted' || step === 4) return;
    const interval = setInterval(() => {
      setAutoSaveCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [dispute?.id, dispute?.status, step]);

  useEffect(() => {
    if (autoSaveCountdown === 0 && dispute && dispute.status !== 'Submitted' && step !== 4) {
      saveDraftToState(true);
    }
  }, [autoSaveCountdown, dispute?.id, dispute?.status, step]);

  if (!dispute && step !== 4) {
    return (
      <div className="bg-white p-8 rounded-xl border border-[#E5E2DA] text-center">
        <p className="text-slate-600">Dispute not found.</p>
        <button onClick={onExit} className="mt-3 text-sm font-semibold text-[#0B1A30] underline">
          Return to Dashboard
        </button>
      </div>
    );
  }

  const hasDuplicatePolicy =
    form.policyNumber.trim().length > 0 &&
    allUserDisputes.some(
      (d) =>
        d.id !== dispute?.id &&
        d.policyNumber.trim().toLowerCase() === form.policyNumber.trim().toLowerCase()
    );

  const validateStep1 = () => {
    const errs = {};
    if (!form.insurer) errs.insurer = 'Please select your Ethiopian insurance company.';
    if (!form.policyNumber.trim()) errs.policyNumber = 'Policy number is required.';
    if (!form.incidentDate) errs.incidentDate = 'Incident date is required.';
    if (!form.denialDate) {
      errs.denialDate = 'Denial or offer date is required.';
    } else if (form.incidentDate && form.denialDate < form.incidentDate) {
      errs.denialDate = 'Denial/offer date cannot be earlier than the incident date.';
    }

    const claimed = Number(form.claimedAmount);
    const offered = Number(form.offeredAmount || 0);
    if (!form.claimedAmount || Number.isNaN(claimed) || claimed <= 0) {
      errs.claimedAmount = 'Enter a valid claimed amount greater than 0 ETB.';
    }
    if (form.offeredAmount === '' || Number.isNaN(offered) || offered < 0) {
      errs.offeredAmount = 'Enter 0 if fully denied, or the insurer’s offered amount in ETB.';
    } else if (!Number.isNaN(claimed) && offered > claimed) {
      errs.offeredAmount = 'Insurer offered amount cannot exceed your claimed amount.';
    }

    if (!form.appealDeadline) errs.appealDeadline = 'Appeal deadline date is required.';
    if (form.description.trim().length < 20) {
      errs.description = `Please provide at least 20 characters describing the incident and denial (${form.description.trim().length}/20).`;
    }

    setStep1Errors(errs);
    return Object.keys(errs).length === 0;
  };

  const addFileToSlot = (slotKey, fileObj) => {
    setVaultError('');
    if (totalFilesCount >= 15) {
      setVaultError('Maximum limit of 15 files per case reached.');
      return;
    }

    setAppState((prev) => ({
      ...prev,
      disputes: prev.disputes.map((d) => {
        if (d.id !== dispute.id) return d;
        const existing = d.documents[slotKey] || [];
        const nextVersion = existing.length + 1;
        const newDoc = {
          id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          version: nextVersion,
          fileName: fileObj.fileName,
          fileType: fileObj.fileType,
          fileSize: fileObj.fileSize,
          uploadedAt: new Date().toISOString(),
          encrypted: true,
          dataUrl: fileObj.dataUrl || null,
        };
        return {
          ...d,
          documents: {
            ...d.documents,
            [slotKey]: [newDoc, ...existing],
          },
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
    showToast(`Encrypted & uploaded ${fileObj.fileName} (AES-256).`, 'success');
  };

  const handleRealFileUpload = (slotKey, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowed.includes(file.type)) {
      setVaultError('Invalid file type. Only PDF, JPG, and PNG files are allowed.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setVaultError('File exceeds the 10 MB maximum size limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      addFileToSlot(slotKey, {
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        dataUrl: reader.result,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDeleteDoc = (slotKey, docId) => {
    if (dispute.status !== 'Draft') return;
    setAppState((prev) => ({
      ...prev,
      disputes: prev.disputes.map((d) => {
        if (d.id !== dispute.id) return d;
        return {
          ...d,
          documents: {
            ...d.documents,
            [slotKey]: (d.documents[slotKey] || []).filter((doc) => doc.id !== docId),
          },
        };
      }),
    }));
    showToast('Document removed from draft vault.', 'info');
  };

  const handleFinalSubmit = () => {
    const hasPolicy = (dispute.documents.policy_copy || []).length > 0;
    const hasDenial = (dispute.documents.denial_notice || []).length > 0;
    if (!hasPolicy || !hasDenial) {
      showToast('Both Insurance Policy Copy and Claim Denial Notice are required before submitting.', 'error');
      return;
    }

    const daysLeft = getDaysRemaining(form.appealDeadline);
    const isUrgent = daysLeft !== null && daysLeft <= 7;
    const nowIso = new Date().toISOString();
    const finalId = `CS-2026-${String(caseCounter).padStart(5, '0')}`;

    setAppState((prev) => ({
      ...prev,
      caseCounter: prev.caseCounter + 1,
      disputes: prev.disputes.map((d) =>
        d.id === dispute.id
          ? {
            ...d,
            ...form,
            caseId: finalId,
            status: 'Submitted',
            urgent: isUrgent,
            submittedAt: nowIso,
            updatedAt: nowIso,
          }
          : d
      ),
    }));

    addNotification({
      channel: 'Email',
      to: user.email,
      subject: `Dispute Submitted — Case ${finalId}${isUrgent ? ' [URGENT]' : ''}`,
      body: `Your motor insurance dispute against ${form.insurer} (Policy #${form.policyNumber}) has been submitted with Case ID ${finalId}. Status: Submitted & queued for verified attorney matching.`,
      actionType: null,
    });
    addNotification({
      channel: 'SMS',
      to: user.phone,
      subject: `ClaimShield SMS Alert (${finalId})`,
      body: `ClaimShield: Case ${finalId} received.${isUrgent ? ' Flagged URGENT (<=7d deadline).' : ''} Queued for verified attorney review.`,
      actionType: null,
    });

    setSubmittedRecord({
      caseId: finalId,
      insurer: form.insurer,
      policyNumber: form.policyNumber,
      gap: Math.max(0, Number(form.claimedAmount) - Number(form.offeredAmount || 0)),
      daysLeft,
      isUrgent,
    });
    setStep(4);
    showToast(`Dispute ${finalId} submitted! Email & SMS confirmations dispatched.`, 'success');
  };

  if (step === 4 && submittedRecord) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-md border border-[#E5E2DA] border-t-4 border-t-[#C89D4C] p-6 sm:p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-[#0D7A5F] flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C89D4C]">
          Submission Confirmed
        </span>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0B1A30] mt-1">
          Dispute Submitted Successfully
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Your encrypted evidence vault is locked and your case is queued for verified attorney matching.
        </p>

        <div className="mt-6 bg-[#FAF9F6] rounded-xl border border-[#E5E2DA] p-5 text-left space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">Unique Case ID</span>
            <span className="font-mono text-lg font-bold text-[#0B1A30]">{submittedRecord.caseId}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">Status</span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-[#0D7A5F] border border-emerald-200">
              Submitted · Queued for Matching
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">Deadline Assessment</span>
            {submittedRecord.isUrgent ? (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-50 text-[#B91C1C] border border-red-200">
                URGENT ({submittedRecord.daysLeft < 0 ? 'Expired Deadline' : `${submittedRecord.daysLeft} days left`})
              </span>
            ) : (
              <span className="text-xs font-semibold text-slate-700">{submittedRecord.daysLeft} days remaining</span>
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase">Disputed Amount</span>
            <span className="text-sm font-bold text-[#0B1A30]">{formatETB(submittedRecord.gap)}</span>
          </div>
        </div>

        <p className="text-xs text-slate-500 mt-4">
          Email and SMS confirmations have been sent to your Notifications Inbox.
        </p>

        <button
          onClick={onExit}
          className="mt-6 px-6 py-2.5 rounded-lg bg-[#0B1A30] hover:bg-[#122645] text-white text-sm font-semibold transition"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const daysRemaining = getDaysRemaining(form.appealDeadline);
  const disputedGap = Math.max(0, (Number(form.claimedAmount) || 0) - (Number(form.offeredAmount) || 0));
  const hasRequiredPolicy = (dispute.documents.policy_copy || []).length > 0;
  const hasRequiredDenial = (dispute.documents.denial_notice || []).length > 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Bar + Auto-Save Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button onClick={onExit} className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-[#0B1A30]">
          <ChevronLeft className="w-4 h-4" />
          Back to Dashboard
        </button>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-500 inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#0D7A5F]" />
            {autoSaveTime ? `Auto-saved at ${autoSaveTime}` : 'Auto-save active'} (next in {autoSaveCountdown}s)
          </span>
          <button
            type="button"
            onClick={() => saveDraftToState(false)}
            className="px-3 py-1.5 rounded-lg border border-[#D8D4CA] bg-white hover:border-[#0B1A30] font-semibold text-[#0B1A30]"
          >
            Save Draft
          </button>
        </div>
      </div>

      {/* 3-Step Wizard Stepper */}
      <div className="bg-white rounded-xl border border-[#E5E2DA] p-3.5 shadow-sm">
        <div className="grid grid-cols-3 gap-2">
          {[
            { num: 1, label: '1. Claim Details', sub: 'Policy & Figures' },
            { num: 2, label: '2. Document Vault', sub: 'AES-256 Evidence' },
            { num: 3, label: '3. Review & Submit', sub: 'Deadline Check' },
          ].map((s) => (
            <div
              key={s.num}
              className={`p-2.5 rounded-lg border text-center transition ${step === s.num
                  ? 'bg-[#0B1A30] text-white border-[#0B1A30]'
                  : step > s.num
                    ? 'bg-emerald-50 text-[#0D7A5F] border-emerald-200'
                    : 'bg-[#FAF9F6] text-slate-500 border-[#E5E2DA]'
                }`}
            >
              <div className={`text-[10px] uppercase font-bold ${step === s.num ? 'text-[#C89D4C]' : 'opacity-75'}`}>
                {s.sub}
              </div>
              <div className="text-xs sm:text-sm font-semibold">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ==================== STEP 1: CLAIM DETAILS (UI-4) ==================== */}
      {step === 1 && (
        <div className="bg-white rounded-xl border border-[#E5E2DA] shadow-sm p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#0B1A30]">Step 1: Motor Claim & Denial Details</h2>
            <p className="text-sm text-slate-600 mt-0.5">Enter accurate policy, date, and ETB payout figures.</p>
          </div>

          {hasDuplicatePolicy && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
              <span>
                <strong>Duplicate Policy Warning:</strong> You already have another dispute referencing policy number{' '}
                <strong>{form.policyNumber}</strong>. Verify this is a separate incident.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Ethiopian Insurance Company *
              </label>
              <select
                value={form.insurer}
                onChange={(e) => setForm({ ...form, insurer: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm bg-white outline-none ${step1Errors.insurer ? 'border-[#B91C1C]' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                  }`}
              >
                <option value="">-- Select Insurer --</option>
                {ETHIOPIAN_INSURERS.map((ins) => (
                  <option key={ins} value={ins}>
                    {ins}
                  </option>
                ))}
              </select>
              {step1Errors.insurer && <p className="text-xs text-[#B91C1C] mt-1">{step1Errors.insurer}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Policy Number *
              </label>
              <input
                type="text"
                value={form.policyNumber}
                onChange={(e) => setForm({ ...form, policyNumber: e.target.value })}
                placeholder="e.g., NIB-MTR-88412"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none ${step1Errors.policyNumber ? 'border-[#B91C1C]' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                  }`}
              />
              {step1Errors.policyNumber && <p className="text-xs text-[#B91C1C] mt-1">{step1Errors.policyNumber}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Incident Date *
              </label>
              <input
                type="date"
                value={form.incidentDate}
                onChange={(e) => setForm({ ...form, incidentDate: e.target.value })}
                className={`w-full px-3 py-2.5 rounded-lg border text-sm outline-none ${step1Errors.incidentDate ? 'border-[#B91C1C]' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                  }`}
              />
              {step1Errors.incidentDate && <p className="text-xs text-[#B91C1C] mt-1">{step1Errors.incidentDate}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Denial / Offer Date *
              </label>
              <input
                type="date"
                value={form.denialDate}
                onChange={(e) => setForm({ ...form, denialDate: e.target.value })}
                className={`w-full px-3 py-2.5 rounded-lg border text-sm outline-none ${step1Errors.denialDate ? 'border-[#B91C1C]' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                  }`}
              />
              {step1Errors.denialDate && <p className="text-xs text-[#B91C1C] mt-1">{step1Errors.denialDate}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Appeal Deadline Date *
              </label>
              <input
                type="date"
                value={form.appealDeadline}
                onChange={(e) => setForm({ ...form, appealDeadline: e.target.value })}
                className={`w-full px-3 py-2.5 rounded-lg border text-sm outline-none ${step1Errors.appealDeadline ? 'border-[#B91C1C]' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                  }`}
              />
              {step1Errors.appealDeadline && <p className="text-xs text-[#B91C1C] mt-1">{step1Errors.appealDeadline}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Claimed Amount (ETB) *
              </label>
              <input
                type="number"
                min={0}
                value={form.claimedAmount}
                onChange={(e) => setForm({ ...form, claimedAmount: e.target.value })}
                placeholder="e.g., 85000"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none ${step1Errors.claimedAmount ? 'border-[#B91C1C]' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                  }`}
              />
              {step1Errors.claimedAmount && <p className="text-xs text-[#B91C1C] mt-1">{step1Errors.claimedAmount}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Insurer Offered Amount (ETB) *
              </label>
              <input
                type="number"
                min={0}
                value={form.offeredAmount}
                onChange={(e) => setForm({ ...form, offeredAmount: e.target.value })}
                placeholder="0 if fully denied"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none ${step1Errors.offeredAmount ? 'border-[#B91C1C]' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                  }`}
              />
              {step1Errors.offeredAmount && <p className="text-xs text-[#B91C1C] mt-1">{step1Errors.offeredAmount}</p>}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Incident & Denial Summary (≥20 chars) *
              </label>
              <span
                className={`text-xs font-mono ${form.description.trim().length >= 20 ? 'text-[#0D7A5F]' : 'text-slate-500'
                  }`}
              >
                {form.description.trim().length} / 20 min
              </span>
            </div>
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Summarize what happened, the insurer's stated reason for denial/underpayment, and any key evidence..."
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none ${step1Errors.description ? 'border-[#B91C1C]' : 'border-[#D8D4CA] focus:border-[#0B1A30]'
                }`}
            />
            {step1Errors.description && <p className="text-xs text-[#B91C1C] mt-1">{step1Errors.description}</p>}
          </div>

          <div className="pt-3 flex justify-end border-t border-[#E5E2DA]">
            <button
              type="button"
              onClick={() => {
                if (validateStep1()) {
                  saveDraftToState(true);
                  setStep(2);
                }
              }}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-[#0B1A30] hover:bg-[#122645] text-white text-sm font-semibold transition"
            >
              Next: Document Vault
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 2: ENCRYPTED DOCUMENT VAULT (UI-5) ==================== */}
      {step === 2 && (
        <div className="bg-white rounded-xl border border-[#E5E2DA] shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#0B1A30]">Step 2: Encrypted Evidence Vault</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Upload PDF, JPG, or PNG files (≤10 MB each). Re-uploading into a slot creates a new version automatically.
              </p>
            </div>
            <div className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#FAF9F6] text-[#0B1A30] border border-[#E5E2DA]">
              {totalFilesCount} / 15 Files Used
            </div>
          </div>

          {vaultError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-900 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" />
              {vaultError}
            </div>
          )}

          <div className="space-y-4">
            {DOCUMENT_SLOTS.map((slot) => {
              const versions = dispute.documents[slot.key] || [];
              const latest = versions[0];
              const isExpanded = !!expandedSlotHistory[slot.key];

              return (
                <div key={slot.key} className="rounded-xl border border-[#E5E2DA] p-4 bg-[#FAF9F6]/70">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-sm text-[#0B1A30]">{slot.label}</h3>
                        {slot.required ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-50 text-[#B91C1C] border border-red-200 uppercase">
                            Required
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-200/70 text-slate-600 uppercase">
                            Optional
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{slot.description}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#D8D4CA] hover:border-[#0B1A30] text-xs font-semibold text-[#0B1A30] shadow-sm">
                        <Upload className="w-3.5 h-3.5 text-[#C89D4C]" />
                        {latest ? `Upload v${versions.length + 1}` : 'Upload File'}
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => handleRealFileUpload(slot.key, e)}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          addFileToSlot(slot.key, {
                            fileName: slot.sampleName,
                            fileType: slot.sampleType,
                            fileSize: slot.sampleSize,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#0D7A5F] border border-emerald-200 text-xs font-semibold transition"
                      >
                        + Attach Sample
                      </button>
                    </div>
                  </div>

                  {latest && (
                    <div className="mt-3 bg-white rounded-lg border border-[#E5E2DA] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <FileCheck className="w-5 h-5 text-[#0D7A5F] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 truncate">{latest.fileName}</span>
                            <span className="px-1.5 py-0.5 rounded bg-[#0B1A30] text-white text-[10px] font-bold">
                              v{latest.version}
                            </span>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-[#0D7A5F] border border-emerald-200 text-[10px] font-semibold">
                              <Lock className="w-2.5 h-2.5" />
                              AES-256 Encrypted at Rest
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {formatBytes(latest.fileSize)} · Uploaded {new Date(latest.uploadedAt).toLocaleTimeString()}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onPreviewDoc(latest)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#FAF9F6] border border-[#D8D4CA] hover:border-[#0B1A30] text-xs font-semibold text-[#0B1A30]"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#C89D4C]" />
                          Preview (Signed Link)
                        </button>
                        {dispute.status === 'Draft' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteDoc(slot.key, latest.id)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-[#B91C1C] hover:bg-red-50"
                            title="Delete file (Draft only)"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {versions.length > 1 && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSlotHistory((prev) => ({ ...prev, [slot.key]: !isExpanded }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1A30] hover:text-[#C89D4C]"
                      >
                        <History className="w-3.5 h-3.5" />
                        {isExpanded ? 'Hide' : 'Show'} Previous Versions ({versions.length - 1})
                      </button>

                      {isExpanded && (
                        <div className="mt-2 space-y-1.5 pl-3 border-l-2 border-[#C89D4C]">
                          {versions.slice(1).map((oldDoc) => (
                            <div
                              key={oldDoc.id}
                              className="bg-white rounded p-2 border border-[#E5E2DA] flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-slate-500">v{oldDoc.version}</span>
                                <span className="text-slate-700">{oldDoc.fileName}</span>
                                <span className="text-slate-400">({formatBytes(oldDoc.fileSize)})</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => onPreviewDoc(oldDoc)}
                                className="text-[#0B1A30] font-semibold hover:underline"
                              >
                                Preview
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-3 flex items-center justify-between border-t border-[#E5E2DA]">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1 px-4 py-2.5 rounded-lg border border-[#D8D4CA] hover:bg-[#FAF9F6] text-sm font-semibold text-slate-700"
            >
              <ChevronLeft className="w-4 h-4" />
              Back to Step 1
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-[#0B1A30] hover:bg-[#122645] text-white text-sm font-semibold transition"
            >
              Next: Review & Submit
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STEP 3: REVIEW & SUBMIT (UI-6) ==================== */}
      {step === 3 && (
        <div className="bg-white rounded-xl border border-[#E5E2DA] shadow-sm p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#0B1A30]">Step 3: Review, Deadline Check & Submit</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Verify all details before locking your evidence vault and generating your Case ID.
            </p>
          </div>

          {daysRemaining !== null && daysRemaining < 0 ? (
            <div className="p-4 rounded-xl bg-red-50 border-2 border-[#B91C1C] text-red-950 flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-[#B91C1C] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-sm">Expired Appeal Deadline Warning (FR15)</div>
                <p className="text-xs mt-1 leading-relaxed">
                  The appeal deadline ({form.appealDeadline}) passed <strong>{Math.abs(daysRemaining)} day(s) ago</strong>. Statutory or NBE complaint windows may have elapsed, but <strong>ClaimShield still allows you to submit</strong> so a verified attorney can advise on alternative legal remedies.
                </p>
              </div>
            </div>
          ) : daysRemaining !== null && daysRemaining <= 7 ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-950 flex items-start gap-3">
              <Clock className="w-6 h-6 text-[#B91C1C] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-sm flex items-center gap-2">
                  <span>URGENT APPEAL DEADLINE (≤7 Days)</span>
                  <span className="px-2 py-0.5 rounded bg-[#B91C1C] text-white text-[10px]">
                    {daysRemaining} DAY{daysRemaining === 1 ? '' : 'S'} LEFT
                  </span>
                </div>
                <p className="text-xs mt-1">
                  This dispute will be automatically flagged <strong>Urgent</strong> upon submission for priority attorney matching.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#0D7A5F] shrink-0" />
              <span>
                Appeal deadline is <strong>{daysRemaining} days away</strong> ({form.appealDeadline}). Standard priority applies.
              </span>
            </div>
          )}

          {(!hasRequiredPolicy || !hasRequiredDenial) && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Required Evidence Missing</div>
                <p className="text-xs mt-0.5">
                  Please go back to Step 2 and upload:{' '}
                  {!hasRequiredPolicy && <strong>Insurance Policy Copy</strong>}
                  {!hasRequiredPolicy && !hasRequiredDenial && ' and '}
                  {!hasRequiredDenial && <strong>Claim Denial / Offer Notice</strong>}.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAF9F6] p-5 rounded-xl border border-[#E5E2DA] text-sm">
            <div>
              <div className="text-xs text-slate-500">Insurer</div>
              <div className="font-semibold text-[#0B1A30]">{form.insurer}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Policy Number</div>
              <div className="font-semibold text-[#0B1A30]">{form.policyNumber}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Incident / Denial Dates</div>
              <div className="font-semibold text-[#0B1A30]">
                {form.incidentDate} → {form.denialDate}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Claimed vs. Offered</div>
              <div className="font-semibold text-[#0B1A30]">
                {formatETB(form.claimedAmount)} vs. {formatETB(form.offeredAmount)}
              </div>
            </div>
            <div className="sm:col-span-2 pt-3 border-t border-[#E5E2DA] flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-600">Calculated Disputed Gap</span>
              <span className="font-serif text-xl font-bold text-[#0B1A30]">{formatETB(disputedGap)}</span>
            </div>
          </div>

          <div className="text-sm">
            <div className="text-xs font-bold uppercase text-slate-500 mb-1.5">Incident & Denial Summary</div>
            <p className="bg-[#FAF9F6] p-3.5 rounded-lg border border-[#E5E2DA] text-slate-700 text-xs leading-relaxed">
              {form.description}
            </p>
          </div>

          <div>
            <div className="text-xs font-bold uppercase text-slate-500 mb-2">Uploaded Vault Documents ({totalFilesCount})</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DOCUMENT_SLOTS.map((slot) => {
                const docs = dispute.documents[slot.key] || [];
                const latest = docs[0];
                return (
                  <div key={slot.key} className="p-2.5 rounded-lg border border-[#E5E2DA] flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{slot.label}</span>
                    {latest ? (
                      <span className="text-[#0D7A5F] font-semibold">✓ v{latest.version} Uploaded</span>
                    ) : (
                      <span className={slot.required ? 'text-[#B91C1C] font-semibold' : 'text-slate-400'}>
                        {slot.required ? 'Missing' : 'None'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 flex items-center justify-between border-t border-[#E5E2DA]">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1 px-4 py-2.5 rounded-lg border border-[#D8D4CA] hover:bg-[#FAF9F6] text-sm font-semibold text-slate-700"
            >
              <ChevronLeft className="w-4 h-4" />
              Back to Vault
            </button>
            <button
              type="button"
              disabled={!hasRequiredPolicy || !hasRequiredDenial}
              onClick={handleFinalSubmit}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#C89D4C] hover:bg-[#B58938] disabled:bg-slate-300 disabled:text-slate-500 text-[#0B1A30] text-xs font-bold uppercase tracking-wider shadow-sm transition"
            >
              <ShieldCheck className="w-4 h-4" />
              Submit Dispute & Generate Case ID
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SUBMITTED CASE DETAIL VIEW (LOCKED VAULT)
// ============================================================================
function CaseDetailView({ dispute, onBack, onPreviewDoc }) {
  if (!dispute) return null;
  const gap = Math.max(0, (Number(dispute.claimedAmount) || 0) - (Number(dispute.offeredAmount) || 0));

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={onBack} className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-[#0B1A30]">
        <ChevronLeft className="w-4 h-4" />
        Back to Dashboard
      </button>

      <div className="bg-white rounded-xl border border-[#E5E2DA] border-t-4 border-t-[#C89D4C] shadow-sm p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DA] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-xl font-bold text-[#0B1A30]">{dispute.caseId}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-[#0D7A5F] border border-emerald-200">
                {dispute.status}
              </span>
              {dispute.urgent && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-50 text-[#B91C1C] border border-red-200">
                  URGENT
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Submitted on {new Date(dispute.submittedAt).toLocaleString()} · Queued for Verified Attorney Matching
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500">Disputed Gap</div>
            <div className="font-serif text-xl font-bold text-[#0B1A30]">{formatETB(gap)}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-xs text-slate-500 block">Insurer</span>
            <span className="font-semibold text-[#0B1A30]">{dispute.insurer}</span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Policy Number</span>
            <span className="font-semibold text-[#0B1A30]">{dispute.policyNumber}</span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Appeal Deadline</span>
            <span className="font-semibold text-[#0B1A30]">{dispute.appealDeadline}</span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Claimed / Offered</span>
            <span className="font-semibold text-[#0B1A30]">
              {formatETB(dispute.claimedAmount)} / {formatETB(dispute.offeredAmount)}
            </span>
          </div>
        </div>

        <div>
          <div className="text-xs font-bold uppercase text-slate-500 mb-2 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#0D7A5F]" />
            Locked Evidence Vault (Deletions Disabled Post-Submission)
          </div>
          <div className="space-y-2">
            {DOCUMENT_SLOTS.map((slot) => {
              const docs = dispute.documents[slot.key] || [];
              if (docs.length === 0) return null;
              return docs.map((doc) => (
                <div
                  key={doc.id}
                  className="p-3 rounded-lg border border-[#E5E2DA] bg-[#FAF9F6] flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900">{doc.fileName}</span>{' '}
                    <span className="text-[#0B1A30] font-mono font-bold">v{doc.version}</span>
                    <span className="text-slate-500 ml-2">({slot.label})</span>
                  </div>
                  <button
                    onClick={() => onPreviewDoc(doc)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-[#D8D4CA] hover:border-[#0B1A30] font-semibold text-[#0B1A30]"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#C89D4C]" />
                    15m Signed Link
                  </button>
                </div>
              ));
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper to build a preview payload for an attorney's MOJ licence document
function buildLicencePreviewDoc(attorney) {
  if (!attorney?.licenceDoc) return null;
  return {
    ...attorney.licenceDoc,
    isDemoLicence: true,
    holderName: attorney.fullName,
    licenceNumber: attorney.licenceNumber,
    yearsOfPractice: attorney.yearsOfPractice,
    languages: attorney.languages || [],
    specializations: attorney.specializations || [],
    attorneyStatus: attorney.attorneyStatus,
    email: attorney.email,
    phone: attorney.phone,
  };
}

// ============================================================================
// ATTORNEY PORTAL HOME (US-02 STATUS: PENDING / REJECTED / VERIFIED)
// ============================================================================
function AttorneyHomeView({ user, onPreviewDoc }) {
  const licencePreview = buildLicencePreviewDoc(user);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white rounded-xl border border-[#E5E2DA] shadow-sm overflow-hidden">
        <div
          className={`p-6 sm:p-7 text-white border-b border-white/10 ${user.attorneyStatus === 'Verified'
              ? 'bg-[#0D7A5F]'
              : user.attorneyStatus === 'Rejected'
                ? 'bg-[#B91C1C]'
                : 'bg-[#0B1A30]'
            }`}
        >
          <div className="flex items-center gap-3.5">
            {user.attorneyStatus === 'Verified' ? (
              <ShieldCheck className="w-8 h-8 text-emerald-200" />
            ) : user.attorneyStatus === 'Rejected' ? (
              <XCircle className="w-8 h-8 text-red-200" />
            ) : (
              <Clock className="w-8 h-8 text-[#C89D4C]" />
            )}
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] opacity-85">
                Attorney Verification Status
              </span>
              <h1 className="font-serif text-2xl font-bold mt-0.5">
                {user.attorneyStatus === 'Verified'
                  ? 'Verified Attorney — Ready for Sprint 2 Matching'
                  : user.attorneyStatus === 'Rejected'
                    ? 'Application Rejected'
                    : 'Pending Ministry of Justice Licence Verification'}
              </h1>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-4">
          {user.attorneyStatus === 'Pending' && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-sm">
              Your account is currently in <strong>Pending</strong> status. Per Ethiopian legal practice rules (BR-A4), you cannot receive motor insurance case offers until a ClaimShield Administrator inspects and approves your Ministry of Justice licence copy in <strong>UI-12</strong>.
            </div>
          )}

          {user.attorneyStatus === 'Rejected' && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-950 text-sm">
              <div className="font-bold mb-1">Administrator Rejection Reason:</div>
              <p>{user.rejectionReason || 'Licence document could not be verified.'}</p>
            </div>
          )}

          {user.attorneyStatus === 'Verified' && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-sm">
              Congratulations, <strong>Advocate {user.fullName}</strong>! Your Ministry of Justice licence (
              <strong>{user.licenceNumber}</strong>) has been verified. You are eligible to receive automated case offers in Sprint 2.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm">
            <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E5E2DA]">
              <div className="text-xs text-slate-500">MOJ Licence Number</div>
              <div className="font-bold text-[#0B1A30]">{user.licenceNumber}</div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E5E2DA]">
              <div className="text-xs text-slate-500">Years of Practice</div>
              <div className="font-bold text-[#0B1A30]">{user.yearsOfPractice} years</div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E5E2DA]">
              <div className="text-xs text-slate-500">Working Languages</div>
              <div className="font-semibold text-[#0B1A30]">{(user.languages || []).join(', ')}</div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E5E2DA]">
              <div className="text-xs text-slate-500">Specializations</div>
              <div className="font-semibold text-[#0B1A30]">{(user.specializations || []).join(', ')}</div>
            </div>
          </div>

          {licencePreview && (
            <button
              type="button"
              onClick={() => onPreviewDoc(licencePreview)}
              className="w-full text-left mt-2 flex items-center justify-between gap-3 p-3.5 rounded-lg border border-[#D8D4CA] bg-white hover:border-[#C89D4C] hover:bg-[#FAF9F6] transition group cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileCheck className="w-5 h-5 text-[#C89D4C] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0B1A30] truncate group-hover:underline">
                    {licencePreview.fileName}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {formatBytes(licencePreview.fileSize)} · Uploaded Licence Copy (Click to preview)
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#FAF9F6] border border-[#D8D4CA] group-hover:border-[#0B1A30] text-xs font-semibold text-[#0B1A30] shrink-0">
                <Eye className="w-3.5 h-3.5 text-[#C89D4C]" />
                Preview Licence
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// UI-12: ADMIN ATTORNEY VERIFICATION & METADATA-ONLY CASES OVERVIEW (US-03)
// ============================================================================
function AdminVerificationView({ users, disputes, setAppState, addNotification, showToast, onPreviewDoc }) {
  const [adminTab, setAdminTab] = useState('attorneys');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedAttorneyId, setSelectedAttorneyId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  const attorneys = useMemo(() => users.filter((u) => u.role === 'attorney'), [users]);
  const filteredAttorneys = useMemo(
    () =>
      statusFilter === 'All'
        ? attorneys
        : attorneys.filter((a) => a.attorneyStatus === statusFilter),
    [attorneys, statusFilter]
  );

  const selectedAttorney = attorneys.find((a) => a.id === selectedAttorneyId) || filteredAttorneys[0] || null;

  const handleDecision = (attorney, decision) => {
    setRejectError('');
    if (decision === 'Rejected' && !rejectReason.trim()) {
      setRejectError('A mandatory reason is required when rejecting an attorney application.');
      return;
    }

    setAppState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === attorney.id
          ? {
            ...u,
            attorneyStatus: decision,
            rejectionReason: decision === 'Rejected' ? rejectReason.trim() : '',
          }
          : u
      ),
    }));

    addNotification({
      channel: 'Email',
      to: attorney.email,
      subject:
        decision === 'Verified'
          ? 'ClaimShield Attorney Account Verified!'
          : 'ClaimShield Attorney Application Rejected',
      body:
        decision === 'Verified'
          ? `Hello ${attorney.fullName}, your Ministry of Justice licence (#${attorney.licenceNumber}) has been verified. Your account is now active and ready for Sprint 2 case matching.`
          : `Hello ${attorney.fullName}, your attorney application was rejected for the following reason: "${rejectReason.trim()}".`,
      actionType: null,
    });

    setRejectReason('');
    showToast(`Attorney ${attorney.fullName} marked as ${decision}. Email notification sent.`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C89D4C]">
            Administrator Console (RBAC Protected)
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0B1A30] mt-0.5">
            Governance & Verification
          </h1>
        </div>
        <div className="inline-flex rounded-lg border border-[#D8D4CA] bg-white p-1">
          <button
            onClick={() => setAdminTab('attorneys')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${adminTab === 'attorneys' ? 'bg-[#0B1A30] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            Attorney Verification ({attorneys.length})
          </button>
          <button
            onClick={() => setAdminTab('cases')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${adminTab === 'cases' ? 'bg-[#0B1A30] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            Cases Overview (Metadata Only)
          </button>
        </div>
      </div>

      {adminTab === 'attorneys' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-xl border border-[#E5E2DA] shadow-sm overflow-hidden">
            <div className="p-4 border-b border-[#E5E2DA] bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif font-bold text-base text-[#0B1A30]">Attorney Applications</h2>
              <div className="flex gap-1.5">
                {['All', 'Pending', 'Verified', 'Rejected'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold transition ${statusFilter === st
                        ? 'bg-[#0B1A30] text-white'
                        : 'bg-white border border-[#D8D4CA] text-slate-600 hover:bg-slate-50'
                      }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[#E5E2DA]">
              {filteredAttorneys.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">No attorneys match this filter.</div>
              ) : (
                filteredAttorneys.map((att) => (
                  <button
                    key={att.id}
                    onClick={() => {
                      setSelectedAttorneyId(att.id);
                      setRejectError('');
                      setRejectReason('');
                    }}
                    className={`w-full text-left p-4 flex items-center justify-between gap-3 transition ${selectedAttorney?.id === att.id ? 'bg-[#FAF9F6] border-l-2 border-l-[#C89D4C]' : 'hover:bg-[#FAF9F6]/60'
                      }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-[#0B1A30]">{att.fullName}</div>
                      <div className="text-xs text-slate-500">
                        Licence #{att.licenceNumber} · {att.yearsOfPractice} yrs · {att.email}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0 ${att.attorneyStatus === 'Verified'
                          ? 'bg-emerald-50 text-[#0D7A5F] border border-emerald-200'
                          : att.attorneyStatus === 'Rejected'
                            ? 'bg-red-50 text-[#B91C1C] border border-red-200'
                            : 'bg-amber-50 text-[#B45309] border border-amber-200'
                        }`}
                    >
                      {att.attorneyStatus}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl border border-[#E5E2DA] border-t-2 border-t-[#C89D4C] shadow-sm p-5 space-y-4">
            {selectedAttorney ? (
              <>
                <div className="border-b border-[#E5E2DA] pb-3">
                  <div className="text-[11px] font-bold text-[#C89D4C] uppercase tracking-wider">MOJ Licence Review</div>
                  <h3 className="font-serif text-xl font-bold text-[#0B1A30] mt-0.5">{selectedAttorney.fullName}</h3>
                  <p className="text-xs text-slate-600">
                    {selectedAttorney.email} · {selectedAttorney.phone}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded bg-[#FAF9F6] border border-[#E5E2DA]">
                    <span className="text-slate-500 block">MOJ Licence #</span>
                    <span className="font-bold text-[#0B1A30]">{selectedAttorney.licenceNumber}</span>
                  </div>
                  <div className="p-2.5 rounded bg-[#FAF9F6] border border-[#E5E2DA]">
                    <span className="text-slate-500 block">Experience</span>
                    <span className="font-bold text-[#0B1A30]">{selectedAttorney.yearsOfPractice} Years</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!selectedAttorney.licenceDoc}
                  onClick={() => {
                    const previewDoc = buildLicencePreviewDoc(selectedAttorney);
                    if (previewDoc) onPreviewDoc(previewDoc);
                  }}
                  className="w-full text-left rounded-xl border border-[#D8D4CA] hover:border-[#C89D4C] bg-[#FAF9F6] p-4 space-y-2 transition group cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
                  title="Click to open full licence preview"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0B1A30]">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <FileText className="w-4 h-4 text-[#C89D4C] shrink-0" />
                      <span className="truncate group-hover:underline">
                        {selectedAttorney.licenceDoc?.fileName || 'Licence Document'}
                      </span>
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-[#0D7A5F] border border-emerald-200 shrink-0">
                      AES-256
                    </span>
                  </div>
                  {selectedAttorney.licenceDoc?.dataUrl &&
                    selectedAttorney.licenceDoc.fileType?.startsWith('image/') ? (
                    <img
                      src={selectedAttorney.licenceDoc.dataUrl}
                      alt="MOJ Licence Preview"
                      className="w-full h-40 object-contain rounded border bg-white"
                    />
                  ) : (
                    <div className="bg-white rounded-lg border border-[#E5E2DA] group-hover:border-[#C89D4C]/60 p-4 text-center space-y-1.5 transition">
                      <Scale className="w-8 h-8 text-[#C89D4C] mx-auto" />
                      <div className="text-xs font-bold text-[#0B1A30]">
                        Federal Ministry of Justice — Ethiopia
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Advocate Practice Licence: <strong>{selectedAttorney.licenceNumber}</strong>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Holder: {selectedAttorney.fullName}
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] font-semibold text-[#0B1A30] group-hover:text-[#B58938]">
                    <Eye className="w-3.5 h-3.5 text-[#C89D4C]" />
                    <span>Click to open demo licence document</span>
                  </div>
                </button>

                <div className="space-y-3 pt-2 border-t border-[#E5E2DA]">
                  <button
                    onClick={() => handleDecision(selectedAttorney, 'Verified')}
                    className="w-full py-2.5 rounded-lg bg-[#0D7A5F] hover:bg-emerald-800 text-white text-sm font-bold transition flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Verify Attorney
                  </button>

                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Mandatory reason if rejecting (e.g., Expired licence or unreadable scan)..."
                      className="w-full px-3 py-2 rounded-lg border border-[#D8D4CA] text-xs outline-none focus:border-[#B91C1C]"
                    />
                    {rejectError && <p className="text-xs text-[#B91C1C]">{rejectError}</p>}
                    <button
                      onClick={() => handleDecision(selectedAttorney, 'Rejected')}
                      className="w-full py-2 rounded-lg bg-red-50 hover:bg-red-100 text-[#B91C1C] border border-red-300 text-xs font-bold transition"
                    >
                      Reject Application (Requires Reason)
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="text-center py-10 text-sm text-slate-500">Select an attorney to review their licence.</div>
            )}
          </div>
        </div>
      )}

      {adminTab === 'cases' && (
        <div className="bg-white rounded-xl border border-[#E5E2DA] shadow-sm overflow-hidden">
          <div className="p-4 bg-[#FAF9F6] border-b border-[#E5E2DA] flex items-center gap-2.5 text-xs text-slate-700">
            <Lock className="w-4 h-4 text-[#C89D4C] shrink-0" />
            <span>
              <strong>RBAC Privacy Guardrail:</strong> Administrators can monitor case metadata and urgency flags, but private evidence attachments remain strictly restricted to the Policyholder and Assigned Attorney.
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F6] text-slate-600 uppercase text-[11px] border-b border-[#E5E2DA]">
                <tr>
                  <th className="px-4 py-3">Case / Draft ID</th>
                  <th className="px-4 py-3">Insurer</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Urgency</th>
                  <th className="px-4 py-3">Evidence Vault</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2DA]">
                {disputes.map((d) => (
                  <tr key={d.id} className="hover:bg-[#FAF9F6]/60">
                    <td className="px-4 py-3 font-mono font-bold text-[#0B1A30]">
                      {d.caseId || `DRAFT-${d.id.slice(-4).toUpperCase()}`}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{d.insurer || '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${d.status === 'Submitted'
                            ? 'bg-emerald-50 text-[#0D7A5F] border border-emerald-200'
                            : 'bg-amber-50 text-[#B45309] border border-amber-200'
                          }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {d.urgent ? (
                        <span className="px-2 py-0.5 rounded-full bg-red-50 text-[#B91C1C] border border-red-200 font-bold">
                          URGENT
                        </span>
                      ) : (
                        <span className="text-slate-500">Standard</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-slate-500 bg-[#FAF9F6] px-2.5 py-1 rounded border border-[#E5E2DA]">
                        <Lock className="w-3 h-3 text-[#B91C1C]" />
                        RBAC Restricted — Policyholder & Assigned Attorney Only
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// HTTP 403 FORBIDDEN VIEW (STRICT RBAC)
// ============================================================================
function ForbiddenView({ currentUser, onReturn }) {
  return (
    <div className="max-w-lg mx-auto bg-white rounded-xl shadow-md border border-red-200 border-t-4 border-t-[#B91C1C] p-8 text-center">
      <div className="w-16 h-16 rounded-full bg-red-50 text-[#B91C1C] flex items-center justify-center mx-auto mb-4">
        <ShieldAlert className="w-9 h-9" />
      </div>
      <div className="font-mono text-xs font-bold text-[#B91C1C] uppercase tracking-widest">HTTP 403 · Forbidden</div>
      <h1 className="font-serif text-2xl font-bold text-[#0B1A30] mt-1">Administrator Access Required</h1>
      <p className="text-sm text-slate-600 mt-2">
        {currentUser
          ? `Your current role (${currentUser.role}) is not authorized to access UI-12 Admin Verification. This unauthorized attempt has been logged.`
          : 'You must sign in as a ClaimShield Administrator to access UI-12.'}
      </p>
      <button
        onClick={onReturn}
        className="mt-6 px-6 py-2.5 rounded-lg bg-[#0B1A30] hover:bg-[#122645] text-white text-sm font-semibold transition"
      >
        Return Safely
      </button>
    </div>
  );
}

// ============================================================================
// MODAL: SIMULATED EMAIL & SMS NOTIFICATIONS INBOX
// ============================================================================
function NotificationsInboxModal({ notifications, onClose, onMarkAllRead, onVerifyEmail, onOpenResetPwd }) {
  return (
    <div className="fixed inset-0 z-50 bg-[#0B1A30]/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-[#E5E2DA]">
        <div className="px-5 py-4 bg-[#0B1A30] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-[#C89D4C]" />
            <div>
              <h2 className="font-serif font-bold text-base leading-tight">Notifications Inbox</h2>
              <p className="text-[11px] text-slate-300">Click 24-hour verification or password reset links directly</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={onMarkAllRead} className="text-xs text-[#C89D4C] hover:text-white underline">
              Mark all read
            </button>
            <button onClick={onClose} className="p-1 rounded hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 flex-1 bg-[#FAF9F6]">
          {notifications.length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-500">No messages yet.</div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-xl border bg-white shadow-sm ${n.read ? 'border-[#E5E2DA]' : 'border-[#C89D4C] ring-1 ring-[#C89D4C]/25'
                  }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${n.channel === 'SMS'
                        ? 'bg-emerald-50 text-[#0D7A5F] border border-emerald-200'
                        : 'bg-[#FAF9F6] text-[#0B1A30] border border-[#D8D4CA]'
                      }`}
                  >
                    {n.channel === 'SMS' ? <MessageSquare className="w-3 h-3" /> : <Mail className="w-3 h-3" />}
                    {n.channel}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(n.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mb-0.5">To: <strong>{n.to}</strong></div>
                <div className="text-sm font-bold text-[#0B1A30]">{n.subject}</div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.body}</p>

                {n.actionType === 'verify_email' && (
                  <button
                    onClick={() => onVerifyEmail(n.actionToken, n.id)}
                    className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0D7A5F] hover:bg-emerald-800 text-white text-xs font-semibold transition"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Click 24h Verification Link
                  </button>
                )}

                {n.actionType === 'reset_password' && (
                  <button
                    onClick={() => onOpenResetPwd(n.actionToken, n.id)}
                    className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B1A30] hover:bg-[#122645] text-white text-xs font-semibold transition"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#C89D4C]" />
                    Open Password Reset Link
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MODAL: 15-MINUTE EXPIRING SIGNED URL PREVIEW (US-05)
// ============================================================================
function DemoMojLicencePreview({ doc }) {
  const uploadedYear = doc.uploadedAt ? new Date(doc.uploadedAt).getFullYear() : 2026;
  const statusBadge =
    doc.attorneyStatus === 'Verified'
      ? { label: 'Verified Active', cls: 'bg-emerald-50 text-[#0D7A5F] border-emerald-200' }
      : doc.attorneyStatus === 'Rejected'
        ? { label: 'Rejected', cls: 'bg-red-50 text-[#B91C1C] border-red-200' }
        : { label: 'Pending Review', cls: 'bg-amber-50 text-[#B45309] border-amber-200' };

  return (
    <div className="relative bg-[#FFFEFB] border-2 border-[#0B1A30] rounded-lg p-1.5 shadow-inner overflow-hidden">
      <div className="relative border border-[#C89D4C] rounded px-5 py-6 sm:px-7 sm:py-7 space-y-5">
        {/* Diagonal DEMO Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
        >
          <span className="-rotate-[24deg] text-4xl sm:text-5xl font-serif font-bold tracking-[0.22em] text-[#C89D4C]/15 uppercase whitespace-nowrap">
            Demo Specimen
          </span>
        </div>

        {/* Document Header */}
        <div className="relative text-center border-b border-[#E5E2DA] pb-4 space-y-1.5">
          <div className="w-12 h-12 rounded-full bg-[#0B1A30] border-2 border-[#C89D4C] flex items-center justify-center mx-auto">
            <Scale className="w-6 h-6 text-[#C89D4C]" />
          </div>
          <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#C89D4C]">
            Federal Democratic Republic of Ethiopia
          </div>
          <h3 className="font-serif text-lg sm:text-xl font-bold text-[#0B1A30] leading-tight">
            Ministry of Justice — Advocate Practice Licence
          </h3>
          <div className="text-[11px] text-slate-500">
            Federal Courts Representation Certificate · Motor &amp; Commercial Insurance Practice
          </div>
        </div>

        {/* Licence Details Grid */}
        <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded bg-[#FAF9F6] border border-[#E5E2DA]">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Advocate Full Name</div>
            <div className="font-serif text-sm font-bold text-[#0B1A30] mt-0.5">{doc.holderName || 'Advocate Name'}</div>
          </div>
          <div className="p-3 rounded bg-[#FAF9F6] border border-[#E5E2DA]">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Licence / Registration No.</div>
            <div className="font-mono text-sm font-bold text-[#0B1A30] mt-0.5">{doc.licenceNumber || 'MOJ-DEMO'}</div>
          </div>
          <div className="p-3 rounded bg-[#FAF9F6] border border-[#E5E2DA]">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Years of Practice</div>
            <div className="font-semibold text-[#0B1A30] mt-0.5">{doc.yearsOfPractice ?? '—'} Years (Good Standing)</div>
          </div>
          <div className="p-3 rounded bg-[#FAF9F6] border border-[#E5E2DA]">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Validity Period</div>
            <div className="font-semibold text-[#0B1A30] mt-0.5">Jan {uploadedYear} – Dec {uploadedYear + 1}</div>
          </div>
          <div className="p-3 rounded bg-[#FAF9F6] border border-[#E5E2DA]">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Working Languages</div>
            <div className="font-semibold text-[#0B1A30] mt-0.5">{(doc.languages || []).join(', ') || 'Amharic, English'}</div>
          </div>
          <div className="p-3 rounded bg-[#FAF9F6] border border-[#E5E2DA]">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Verification Status</div>
            <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge.cls}`}>
              {statusBadge.label}
            </span>
          </div>
        </div>

        {/* Practice Scope */}
        <div className="relative p-3 rounded bg-[#FAF9F6] border border-[#E5E2DA] text-xs space-y-1">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
            Authorized Specializations &amp; Contact
          </div>
          <div className="font-semibold text-[#0B1A30]">
            {(doc.specializations || []).join(' · ') || 'Motor Insurance Disputes'}
          </div>
          {(doc.email || doc.phone) && (
            <div className="text-[11px] text-slate-500">
              {doc.email}{doc.email && doc.phone ? ' · ' : ''}{doc.phone}
            </div>
          )}
        </div>

        {/* Certification Footer & Seal */}
        <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-3 border-t border-[#E5E2DA]">
          <div className="text-[11px] text-slate-600 leading-relaxed max-w-sm">
            This specimen certifies that the named advocate is recorded in the Federal Advocacy Registry for demo review purposes within ClaimShield.
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <div className="font-serif italic text-sm font-semibold text-[#0B1A30]">Registrar Office</div>
              <div className="text-[10px] text-slate-500 uppercase tracking-wider">Licensing Directorate</div>
            </div>
            <div className="w-14 h-14 rounded-full border-2 border-dashed border-[#C89D4C] bg-[#C89D4C]/10 flex flex-col items-center justify-center text-center leading-none">
              <Award className="w-4 h-4 text-[#B58938] mb-0.5" />
              <span className="text-[8px] font-bold uppercase text-[#0B1A30]">MOJ</span>
              <span className="text-[7px] font-semibold uppercase text-[#B58938]">Sample</span>
            </div>
          </div>
        </div>

        <div className="relative text-center text-[10px] text-slate-400 font-mono">
          REF: ET-MOJ-{doc.licenceNumber || 'DEMO'} · FILE: {doc.fileName} ({formatBytes(doc.fileSize)}) · DEMO DOCUMENT ONLY
        </div>
      </div>
    </div>
  );
}

function SignedUrlPreviewModal({ doc, onClose }) {
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const tokenRef = useRef(Math.random().toString(36).slice(2, 12));

  useEffect(() => {
    const t = setInterval(() => setSecondsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const isWide = Boolean(doc.isDemoLicence || (doc.dataUrl && doc.fileType === 'application/pdf'));

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1A30]/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className={`bg-white rounded-xl shadow-2xl ${isWide ? 'max-w-2xl' : 'max-w-lg'} w-full max-h-[90vh] flex flex-col overflow-hidden border border-[#E5E2DA]`}>
        <div className="px-5 py-3.5 bg-[#0B1A30] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-4 h-4 text-[#C89D4C] shrink-0" />
            <span className="font-bold text-sm truncate">{doc.fileName}</span>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E2DA] text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#0B1A30]">Temporary Signed URL (AES-256)</span>
              <span className="font-mono font-bold text-[#B91C1C]">Expires in {mm}:{ss}</span>
            </div>
            <div className="font-mono text-[10px] text-slate-500 break-all">
              https://vault.claimshield.et/signed/{tokenRef.current}/{encodeURIComponent(doc.fileName)}?exp=900
            </div>
          </div>

          {doc.dataUrl && doc.fileType?.startsWith('image/') ? (
            <img src={doc.dataUrl} alt={doc.fileName} className="w-full max-h-96 object-contain rounded-lg border bg-[#FAF9F6]" />
          ) : doc.dataUrl && doc.fileType === 'application/pdf' ? (
            <iframe
              src={doc.dataUrl}
              title={doc.fileName}
              className="w-full h-96 rounded-lg border border-[#E5E2DA] bg-white"
            />
          ) : doc.isDemoLicence ? (
            <DemoMojLicencePreview doc={doc} />
          ) : (
            <div className="p-8 rounded-xl border-2 border-dashed border-[#D8D4CA] bg-[#FAF9F6] text-center space-y-2">
              <FileText className="w-10 h-10 text-[#C89D4C] mx-auto" />
              <div className="text-sm font-bold text-[#0B1A30]">{doc.fileName}</div>
              <div className="text-xs text-slate-500">
                {doc.previewNote || `Decrypted ${doc.fileType || 'document'} preview (${formatBytes(doc.fileSize)})`}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#0B1A30] text-white text-xs font-semibold hover:bg-[#122645]"
            >
              Close Preview
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MODALS: FORGOT PASSWORD & RESET PASSWORD (US-01)
// ============================================================================
function ForgotPasswordModal({ users, addNotification, showToast, onClose, onOpenInbox }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const handleSend = (e) => {
    e.preventDefault();
    const user = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (user) {
      addNotification({
        channel: 'Email',
        to: user.email,
        subject: 'ClaimShield Password Reset Request',
        body: `Hello ${user.fullName}, click below to set a new alphanumeric password for your ClaimShield account.`,
        actionType: 'reset_password',
        actionToken: user.email,
      });
    }
    setSent(true);
    showToast('If an account exists for that email, a reset link was sent to the Inbox.', 'info');
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1A30]/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 border border-[#E5E2DA]">
        <div className="flex items-center justify-between">
          <h3 className="font-serif font-bold text-xl text-[#0B1A30]">Reset Your Password</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>
        {sent ? (
          <div className="space-y-4 text-sm text-slate-600">
            <p>Check the Notifications Inbox to open your password reset link.</p>
            <button
              onClick={onOpenInbox}
              className="w-full py-2.5 rounded-lg bg-[#0B1A30] text-white font-semibold text-sm"
            >
              Open Notifications Inbox
            </button>
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-4">
            <p className="text-xs text-slate-600">
              Enter your registered email address and we will send a password reset link to the Notifications Inbox.
            </p>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="abebe.test@claimshield.et"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D8D4CA] text-sm outline-none focus:border-[#0B1A30]"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#0B1A30] hover:bg-[#122645] text-white font-semibold text-sm"
            >
              Send Reset Link
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function ResetPasswordModal({ email, setAppState, showToast, onClose }) {
  const [newPwd, setNewPwd] = useState('');
  const [err, setErr] = useState('');

  const handleReset = (e) => {
    e.preventDefault();
    if (newPwd.length < 8 || !/[a-zA-Z]/.test(newPwd) || !/\d/.test(newPwd)) {
      setErr('Password must be at least 8 characters and include letters and numbers.');
      return;
    }
    setAppState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.email.toLowerCase() === email.toLowerCase()
          ? { ...u, password: newPwd, failedAttempts: 0, lockoutUntil: null }
          : u
      ),
    }));
    showToast(`Password updated for ${email}. You can now sign in.`, 'success');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1A30]/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 border border-[#E5E2DA]">
        <div className="flex items-center justify-between">
          <h3 className="font-serif font-bold text-xl text-[#0B1A30]">Set New Password</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-slate-600">
          Updating password for <strong>{email}</strong>
        </p>
        <form onSubmit={handleReset} className="space-y-3">
          <input
            type="password"
            value={newPwd}
            onChange={(e) => setNewPwd(e.target.value)}
            placeholder="New ≥8-char alphanumeric password"
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#D8D4CA] text-sm outline-none focus:border-[#0B1A30]"
          />
          {err && <p className="text-xs text-[#B91C1C]">{err}</p>}
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#C89D4C] hover:bg-[#B58938] text-[#0B1A30] font-bold text-sm"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
