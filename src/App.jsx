import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, BarChart3, Bell, BriefcaseBusiness, CalendarDays, Check,
  ChevronLeft, CircleHelp, FilePlus2, FileText, FileUp, FolderArchive,
  LayoutDashboard, LogOut, Menu, Moon, Plus, Search, Settings, ShieldCheck,
  Sparkles, Sun, Trash2, UserRound, Users, Wallet, X
} from 'lucide-react';
import {
  EmailAuthProvider, linkWithCredential, onAuthStateChanged,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut
} from 'firebase/auth';
import {
  addDoc, collection, deleteDoc, doc, getDocs, onSnapshot, setDoc, updateDoc, writeBatch
} from 'firebase/firestore';
import { auth, db, firebaseReady, LEGACY_APP_ID } from './firebase';
import {
  addJalaliDays, calculateLegalDeadline, daysUntil, isoToJalali, jalaliToISO, todayISO, todayJalali,
  toEnglishDigits, toPersianDigits
} from './dateUtils';
import {
  CASE_STAGES, CLIENT_ROLES, DEADLINE_PRESETS, EVENT_TYPES, suggestionsForEvent
} from './legalSuggestions';
import { getCasePhases, normalizePhaseId } from './utils/adliranParser';
import {
  authError, CASE_STATUSES, CATEGORIES, DEFAULT_PROFILE, EMPTY_CASE,
  EMPTY_EVENT, EMPTY_TASK, EMPTY_TRANSACTION, eventTitle, formatSuccessFee, isUnmodifiedSeed,
  joinPartyNames, makeLegacyCase, money, OUTCOMES, PRIORITIES, sortTasks, splitPartyNames, TASK_TYPES,
  toNumber, TRANSACTION_TYPES
} from './utils/helpers';
import {
  BrandLogo, CommandPalette, ConfirmDialog, Field, IconButton, JalaliDateInput,
  LoginScreen, Modal, MoneyInput, SetupScreen, Toast
} from './components/UI';
import AdliranImportModal from './components/AdliranImportModal';
import ContractModal from './components/ContractModal';
import { CaseWonWorkflowModal, HearingOutcomeModal, LinkCaseModal } from './components/WorkflowPrompts';
import TopbarCalendarPopover from './components/TopbarCalendarPopover';
import CaseDetail from './components/CaseDetail';
import DashboardPage from './pages/DashboardPage';
import CasesPage from './pages/CasesPage';
import AnalyticsPage from './pages/AnalyticsPage';
import ActionsPage from './pages/ActionsPage';
import CalendarPage from './pages/CalendarPage';
import ClientsPage from './pages/ClientsPage';
import FinancePage from './pages/FinancePage';
import DraftsPage from './pages/DraftsPage';
import SettingsPage, { TrashPage } from './pages/SettingsPage';

function collectionRef(uid, name) {
  return collection(db, 'users', uid, name);
}
function documentRef(uid, name, id) {
  return doc(db, 'users', uid, name, id);
}

// Decodes Adliran case text sent locally via URL hash from the Tokan Chrome/Edge extension
async function decodeExtensionHash(hashStr = '') {
  const raw = String(hashStr || '');
  const isGz = raw.startsWith('#adliran-ext-gz=');
  const isPlain = raw.startsWith('#adliran-ext=');
  if (!isGz && !isPlain) return null;

  try {
    const b64url = raw.slice(raw.indexOf('=') + 1).trim();
    if (!b64url) return null;
    const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const binary = atob(b64 + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);

    let jsonStr = '';
    if (isGz && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('gzip');
      const stream = new Blob([bytes]).stream().pipeThrough(ds);
      jsonStr = await new Response(stream).text();
    } else {
      jsonStr = new TextDecoder('utf-8').decode(bytes);
    }

    const parsed = JSON.parse(jsonStr);
    if (parsed && typeof parsed.text === 'string' && parsed.text.trim()) {
      return parsed;
    }
  } catch (err) {
    console.error('Extension payload decode failed:', err);
  }
  return null;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [dbError, setDbError] = useState('');

  // Firestore collections
  const [cases, setCases] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [audit, setAudit] = useState([]);
  const [clientProfiles, setClientProfiles] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [profile, setProfile] = useState(DEFAULT_PROFILE);

  // Navigation & Filters
  const [activePage, setActivePage] = useState('dashboard');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('همه');
  const [categoryFilter, setCategoryFilter] = useState('همه');
  const [stageFilter, setStageFilter] = useState('همه');
  const [caseView, setCaseView] = useState('list');
  const [draftCaseId, setDraftCaseId] = useState('');

  // Modals & Interactive States
  const [selectedCaseId, setSelectedCaseId] = useState(null);
  const [caseModalOpen, setCaseModalOpen] = useState(false);
  const [editingCase, setEditingCase] = useState(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [quickTxModalOpen, setQuickTxModalOpen] = useState(false);
  const [quickTxForm, setQuickTxForm] = useState(EMPTY_TRANSACTION);
  const [adliranModalOpen, setAdliranModalOpen] = useState(false);
  const [adliranTargetCase, setAdliranTargetCase] = useState(null);
  const [adliranInitialText, setAdliranInitialText] = useState('');
  const [adliranFromExt, setAdliranFromExt] = useState(false);
  const [pendingExtensionText, setPendingExtensionText] = useState('');
  const [contractModalCase, setContractModalCase] = useState(null);
  const [hearingPrompt, setHearingPrompt] = useState(null);
  const [wonWorkflowCase, setWonWorkflowCase] = useState(null);
  const [linkModalCase, setLinkModalCase] = useState(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [confirmState, setConfirmState] = useState({ open: false });

  // Forms
  const [caseForm, setCaseForm] = useState(EMPTY_CASE);
  const [taskForm, setTaskForm] = useState(EMPTY_TASK);
  const [eventForm, setEventForm] = useState(EMPTY_EVENT);
  const [suggestionEvent, setSuggestionEvent] = useState(null);
  const [upgradeEmail, setUpgradeEmail] = useState('');
  const [upgradePassword, setUpgradePassword] = useState('');

  // UI flags
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('tokan-theme') === 'dark');
  const toastTimerRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4400);
  };

  const askConfirm = ({ title, message, confirmLabel = 'تأیید', danger = false }) =>
    new Promise((resolve) => {
      setConfirmState({
        open: true,
        title,
        message,
        confirmLabel,
        danger,
        onConfirm: () => {
          setConfirmState({ open: false });
          resolve(true);
        },
        onCancel: () => {
          setConfirmState({ open: false });
          resolve(false);
        }
      });
    });

  useEffect(() => {
    document.body.classList.toggle('theme-dark-body', darkMode);
  }, [darkMode]);

  // v1.3 Chrome/Edge Extension Bridge: capture #adliran-ext= / #adliran-ext-gz= locally & scrub URL immediately
  useEffect(() => {
    let active = true;
    const checkHash = async () => {
      if (!window.location.hash.startsWith('#adliran-ext')) return;
      const payload = await decodeExtensionHash(window.location.hash);
      // Immediately clear sensitive case text from URL bar & browser history
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      if (active && payload?.text) {
        setPendingExtensionText(payload.text);
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => {
      active = false;
      window.removeEventListener('hashchange', checkHash);
    };
  }, []);

  useEffect(() => {
    if (!user || dataLoading || !pendingExtensionText) return;
    setAdliranTargetCase(null);
    setAdliranInitialText(pendingExtensionText);
    setAdliranFromExt(true);
    setAdliranModalOpen(true);
    setPendingExtensionText('');
    showToast('متن پرونده از افزونه مرورگر توکان دریافت و تحلیل شد.');
  }, [user, dataLoading, pendingExtensionText]);

  useEffect(() => {
    const onGlobalKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  useEffect(() => {
    if (!firebaseReady || !auth) return undefined;
    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        setUser(currentUser);
        setAuthLoading(false);
      },
      (error) => {
        setDbError(error.message);
        setAuthLoading(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user || !db) {
      setCases([]);
      setTasks([]);
      setEvents([]);
      setTransactions([]);
      setAudit([]);
      setClientProfiles([]);
      setDrafts([]);
      setProfile(DEFAULT_PROFILE);
      setDataLoading(false);
      return undefined;
    }
    setDataLoading(true);
    setDbError('');
    let readyCount = 0;
    const markReady = () => {
      readyCount += 1;
      if (readyCount >= 8) setDataLoading(false);
    };
    const listeners = [
      onSnapshot(
        collectionRef(user.uid, 'cases'),
        (snap) => {
          setCases(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          markReady();
        },
        (err) => {
          setDbError(`دریافت پرونده‌ها ناموفق بود: ${err.message}`);
          markReady();
        }
      ),
      onSnapshot(
        collectionRef(user.uid, 'tasks'),
        (snap) => {
          setTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          markReady();
        },
        (err) => {
          setDbError(`دریافت اقدامات ناموفق بود: ${err.message}`);
          markReady();
        }
      ),
      onSnapshot(
        collectionRef(user.uid, 'events'),
        (snap) => {
          setEvents(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          markReady();
        },
        (err) => {
          setDbError(`دریافت رویدادها ناموفق بود: ${err.message}`);
          markReady();
        }
      ),
      onSnapshot(
        collectionRef(user.uid, 'transactions'),
        (snap) => {
          setTransactions(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          markReady();
        },
        (err) => {
          setDbError(`دریافت کاردکس مالی ناموفق بود: ${err.message}`);
          markReady();
        }
      ),
      onSnapshot(
        collectionRef(user.uid, 'audit'),
        (snap) => {
          setAudit(
            snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
              .slice(0, 60)
          );
          markReady();
        },
        (err) => {
          setDbError(`دریافت سوابق فعالیت ناموفق بود: ${err.message}`);
          markReady();
        }
      ),
      onSnapshot(
        collectionRef(user.uid, 'clients'),
        (snap) => {
          setClientProfiles(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          markReady();
        },
        () => markReady()
      ),
      onSnapshot(
        collectionRef(user.uid, 'drafts'),
        (snap) => {
          setDrafts(
            snap.docs
              .map((d) => ({ id: d.id, ...d.data() }))
              .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
          );
          markReady();
        },
        () => markReady()
      ),
      onSnapshot(
        doc(db, 'users', user.uid, 'profile', 'main'),
        (snap) => {
          if (snap.exists()) setProfile({ ...DEFAULT_PROFILE, ...snap.data() });
          else setProfile(DEFAULT_PROFILE);
          markReady();
        },
        () => markReady()
      )
    ];
    return () => listeners.forEach((unsub) => unsub());
  }, [user]);

  const logActivity = async (action, entityType, entityId, title, details = '') => {
    if (!user) return;
    try {
      await addDoc(collectionRef(user.uid, 'audit'), {
        action,
        entityType,
        entityId,
        title,
        details,
        actor: user.email || 'حساب ناشناس',
        createdAt: new Date().toISOString()
      });
    } catch (error) {
      console.error('Audit log error:', error);
    }
  };

  // Derived lists
  const activeCases = useMemo(() => cases.filter((item) => !item.deletedAt && !item.archivedAt), [cases]);
  const archivedCases = useMemo(() => cases.filter((item) => !item.deletedAt && item.archivedAt), [cases]);
  const trashedCases = useMemo(() => cases.filter((item) => item.deletedAt), [cases]);

  const activeTasks = useMemo(() => {
    const visibleCaseIds = new Set(activeCases.map((item) => item.id));
    return tasks.filter((task) => visibleCaseIds.has(task.caseId) && task.status !== 'انجام‌شده');
  }, [tasks, activeCases]);

  const overdueTasks = useMemo(() => activeTasks.filter((task) => task.dueDate && daysUntil(task.dueDate) < 0), [activeTasks]);
  const dueTodayTasks = useMemo(() => activeTasks.filter((task) => task.dueDate === todayISO()), [activeTasks]);
  const upcomingTasks = useMemo(
    () => sortTasks(activeTasks).filter((task) => !task.dueDate || daysUntil(task.dueDate) >= 0),
    [activeTasks]
  );

  const selectedCase = cases.find((item) => item.id === selectedCaseId) || null;
  const selectedTasks = useMemo(
    () => (selectedCase ? sortTasks(tasks.filter((item) => item.caseId === selectedCase.id)) : []),
    [tasks, selectedCase]
  );
  const selectedEvents = useMemo(
    () =>
      selectedCase
        ? events
            .filter((item) => item.caseId === selectedCase.id)
            .sort(
              (a, b) =>
                (b.occurredOn || '').localeCompare(a.occurredOn || '') ||
                (Number(b.seq) || 0) - (Number(a.seq) || 0) ||
                (b.createdAt || '').localeCompare(a.createdAt || '')
            )
        : [],
    [events, selectedCase]
  );

  const filteredCases = useMemo(
    () =>
      activeCases
        .filter((item) => {
          const query = search.trim().toLocaleLowerCase('fa');
          const haystack = [
            item.title, item.clientName, item.opponentName, item.caseNumber,
            item.archiveNumber, item.uniqueCaseNumber, item.complexName,
            item.judgeName, item.branch, item.tags
          ]
            .join(' ')
            .toLocaleLowerCase('fa');
          const matchSearch = !query || haystack.includes(query);
          const matchStatus = statusFilter === 'همه' || item.status === statusFilter;
          const matchCategory = categoryFilter === 'همه' || item.category === categoryFilter;
          const matchStage = stageFilter === 'همه' || (item.stage || 'بدوی') === stageFilter;
          return matchSearch && matchStatus && matchCategory && matchStage;
        })
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')),
    [activeCases, search, statusFilter, categoryFilter, stageFilter]
  );

  const clientsIndex = useMemo(() => {
    const map = new Map();
    for (const p of clientProfiles) {
      if (p.name) map.set(p.name.trim(), { name: p.name.trim(), phone: p.phone || '', nationalId: p.nationalId || '', caseCount: 0 });
    }
    for (const c of activeCases) {
      const k = (c.clientName || '').trim();
      if (!k) continue;
      if (!map.has(k)) map.set(k, { name: k, phone: '', nationalId: '', caseCount: 0 });
      map.get(k).caseCount += 1;
    }
    return [...map.values()];
  }, [activeCases, clientProfiles]);

  const stats = useMemo(() => {
    const closed = activeCases.filter((item) => item.status === 'مختومه').length;
    const decided = activeCases.filter(
      (item) => item.outcome === 'برد' || item.outcome === 'باخت' || item.outcome === 'صلح و سازش'
    );
    const successful = decided.filter((item) => item.outcome !== 'باخت').length;
    return {
      total: activeCases.length,
      inProgress: activeCases.length - closed,
      closed,
      urgent: overdueTasks.length + dueTodayTasks.length,
      openTasks: activeTasks.length,
      wonRate: decided.length ? Math.round((successful / decided.length) * 100) : 0
    };
  }, [activeCases, activeTasks, overdueTasks, dueTodayTasks]);

  // Auth handlers
  const login = async (email, password) => {
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      showToast('ورود با موفقیت انجام شد.');
    } catch (error) {
      showToast(authError(error), 'error');
    } finally {
      setBusy(false);
    }
  };
  const resetPassword = async (email) => {
    try {
      await sendPasswordResetEmail(auth, email);
      showToast('پیوند بازیابی گذرواژه به ایمیل ارسال شد.');
    } catch (error) {
      showToast(authError(error), 'error');
    }
  };
  const logout = async () => {
    try {
      await signOut(auth);
      setActivePage('dashboard');
      setSelectedCaseId(null);
      showToast('از حساب خارج شدی.');
    } catch (error) {
      showToast(authError(error), 'error');
    }
  };

  const copyText = async (text, msg = 'در کلیپ‌بورد کپی شد.') => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(msg);
    } catch {
      showToast('کپی کردن ناموفق بود.', 'error');
    }
  };

  // Adliran PDF / Extension Import & Sync Handler
  const openAdliranModal = (targetCase = null) => {
    setAdliranTargetCase(targetCase);
    setAdliranInitialText('');
    setAdliranFromExt(false);
    setAdliranModalOpen(true);
  };

  const commitAdliranImport = async ({ mode, existingCase, caseData, events: parsedEvents, deadlineTasks = [], nextTask }) => {
    if (!user) return false;
    const now = new Date().toISOString();
    try {
      let caseId;
      let existingKeys = new Set();

      if (mode === 'update' && existingCase) {
        caseId = existingCase.id;
        await updateDoc(documentRef(user.uid, 'cases', caseId), {
          title: caseData.title || existingCase.title,
          clientName: caseData.clientName || existingCase.clientName,
          clients: caseData.clients?.length ? caseData.clients : (existingCase.clients || splitPartyNames(existingCase.clientName)),
          clientRole: caseData.clientRole || existingCase.clientRole,
          opponentName: caseData.opponentName || existingCase.opponentName,
          opponents: caseData.opponents?.length ? caseData.opponents : (existingCase.opponents || splitPartyNames(existingCase.opponentName)),
          coCounselName: caseData.coCounselName || existingCase.coCounselName || '',
          coCounsels: caseData.coCounsels?.length ? caseData.coCounsels : (existingCase.coCounsels || splitPartyNames(existingCase.coCounselName)),
          opposingCounsel: caseData.opposingCounsel || existingCase.opposingCounsel || '',
          branch: caseData.branch || existingCase.branch,
          complexName: caseData.complexName || existingCase.complexName,
          archiveNumber: caseData.archiveNumber || existingCase.archiveNumber,
          subRow: caseData.subRow || existingCase.subRow || '',
          stage: caseData.stage || existingCase.stage,
          status: caseData.status || existingCase.status,
          currentPhase: caseData.currentPhase || existingCase.currentPhase,
          currentStatusNote: caseData.currentStatusNote || existingCase.currentStatusNote || '',
          nextHearingDate: caseData.nextHearingDate ?? null,
          nextHearingTime: caseData.nextHearingTime || '',
          nextSupervisionDate: caseData.nextSupervisionDate ?? null,
          registeredIso: existingCase.registeredIso || caseData.registeredIso || null,
          lastAdliranSync: now,
          updatedAt: now
        });
        existingKeys = new Set(
          events
            .filter((e) => e.caseId === caseId && e.adliranKey)
            .map((e) => e.adliranKey)
        );
      } else {
        const created = await addDoc(collectionRef(user.uid, 'cases'), {
          ...EMPTY_CASE,
          totalFee: 0,
          paidFee: 0,
          advanceFee: 0,
          successFee: 0,
          courtCosts: 0,
          taxRate: profile.defaultTaxRate ? toNumber(profile.defaultTaxRate) : null,
          ...caseData,
          checklist: [],
          createdAt: now,
          updatedAt: now,
          archivedAt: null,
          deletedAt: null,
          importedFromAdliran: true
        });
        caseId = created.id;
      }

      // Batch write events cleanly (Firestore batch limit = 500 ops)
      const eventsToAdd = parsedEvents.filter((ev) => !existingKeys.has(ev.adliranKey));
      for (let i = 0; i < eventsToAdd.length; i += 400) {
        const chunk = eventsToAdd.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const ev of chunk) {
          const ref = doc(collectionRef(user.uid, 'events'));
          batch.set(ref, {
            caseId,
            seq: ev.seq,
            type: ev.type,
            title: ev.title,
            description: ev.description,
            occurredOn: ev.occurredOn,
            adliranKey: ev.adliranKey,
            importedFromAdliran: true,
            createdAt: now
          });
        }
        await batch.commit();
      }

      // Create user-approved automatic legal deadlines (Article 444 & 445 CPC)
      let addedDeadlines = 0;
      for (const dl of deadlineTasks || []) {
        const dlDueIso = jalaliToISO(dl.dueDateJalali || '');
        if (!dlDueIso) continue;
        const dlNoticeIso = dl.noticeDateJalali ? jalaliToISO(dl.noticeDateJalali) : null;
        const dup = tasks.some(
          (t) => t.caseId === caseId && t.dueDate === dlDueIso && t.taskType === 'مهلت قانونی' && t.status !== 'انجام‌شده'
        );
        if (!dup) {
          await addDoc(collectionRef(user.uid, 'tasks'), {
            caseId,
            title: dl.title,
            dueDate: dlDueIso,
            priority: 'فوری',
            status: 'در انتظار',
            taskType: 'مهلت قانونی',
            assignee: '',
            sessionTime: '',
            sessionKind: 'رسیدگی',
            noticeDate: dlNoticeIso || null,
            daysAllowed: dl.daysAllowed || null,
            deadlineVerified: true,
            statutoryBasis: dl.statutoryBasis || '',
            isLegalDeadline: true,
            sourceEventId: null,
            createdAt: now,
            updatedAt: now,
            completedAt: null
          });
          addedDeadlines += 1;
        }
      }

      // Optional auto-created task for upcoming supervision or hearing date
      if (nextTask && nextTask.dueDateJalali) {
        const dueIso = jalaliToISO(nextTask.dueDateJalali);
        if (dueIso) {
          const alreadyHasTask = tasks.some(
            (t) => t.caseId === caseId && t.dueDate === dueIso && t.status !== 'انجام‌شده'
          );
          if (!alreadyHasTask) {
            await addDoc(collectionRef(user.uid, 'tasks'), {
              caseId,
              title: nextTask.title,
              dueDate: dueIso,
              priority: nextTask.priority || 'مهم',
              status: 'در انتظار',
              taskType: nextTask.taskType || 'پیگیری اداری',
              sessionTime: nextTask.sessionTime || '',
              sessionKind: 'رسیدگی',
              noticeDate: null,
              daysAllowed: null,
              deadlineVerified: false,
              statutoryBasis: nextTask.statutoryBasis || '',
              isLegalDeadline: false,
              sourceEventId: null,
              createdAt: now,
              updatedAt: now,
              completedAt: null
            });
          }
        }
      }

      await logActivity(
        mode === 'update' ? 'همگام‌سازی PDF عدلیران' : 'ساخت پرونده از PDF عدلیران',
        'case',
        caseId,
        caseData.title,
        `${eventsToAdd.length} رویداد جدید`
      );

      setSelectedCaseId(caseId);
      const dlMsg = addedDeadlines > 0 ? ` و ${toPersianDigits(addedDeadlines)} مهلت قانونی در تقویم قرمز ثبت شد` : '';
      showToast(
        mode === 'update'
          ? `پرونده به‌روزرسانی شد، ${toPersianDigits(eventsToAdd.length)} رویداد جدید اضافه گردید${dlMsg}.`
          : `پرونده با ${toPersianDigits(eventsToAdd.length)} رویداد ساخته شد${dlMsg}.`
      );
      return true;
    } catch (error) {
      showToast(`خطا در ثبت اطلاعات عدلیران: ${error.message}`, 'error');
      return false;
    }
  };

  // Dedicated Fee Agreement + Auto-Installments Handler (v1.1)
  const saveFeeContract = async ({ caseId, contractData, recordAdvanceNow = 0, installments = [] }) => {
    if (!user || !caseId) return false;
    const now = new Date().toISOString();
    try {
      await updateDoc(documentRef(user.uid, 'cases', caseId), {
        ...contractData,
        coCounsels: splitPartyNames(contractData.coCounselName || ''),
        updatedAt: now
      });

      if (recordAdvanceNow > 0) {
        await addDoc(collectionRef(user.uid, 'transactions'), {
          caseId,
          type: 'دریافت حق‌الوکاله',
          title: 'دریافت پیش‌پرداخت قرارداد حق‌الوکاله',
          amount: recordAdvanceNow,
          occurredOn: todayISO(),
          dueOn: null,
          note: 'ثبت خودکار از پنجره تنظیم قرارداد حق‌الوکاله',
          createdAt: now
        });
      }

      for (const inst of installments || []) {
        const dueIso = jalaliToISO(inst.dueDateJalali);
        if (!dueIso || inst.amount <= 0) continue;
        await addDoc(collectionRef(user.uid, 'transactions'), {
          caseId,
          type: 'قسط توافقی / موعد پرداخت',
          title: inst.title,
          amount: inst.amount,
          occurredOn: todayISO(),
          dueOn: dueIso,
          note: 'ایجاد خودکار توسط تقسیط هوشمند قرارداد',
          createdAt: now
        });
      }

      const target = cases.find((c) => c.id === caseId);
      const sfInfo = formatSuccessFee(contractData);
      const feeSummaryLog =
        contractData.totalFee > 0
          ? money(contractData.totalFee)
          : sfInfo.hasSuccessFee
          ? `شرط نتیجه: ${sfInfo.label}`
          : money(0);
      await logActivity(
        'تنظیم قرارداد حق‌الوکاله',
        'case',
        caseId,
        target?.title || 'پرونده',
        `${feeSummaryLog}${installments.length ? ` · ${installments.length} قسط` : ''}`
      );
      showToast(
        installments.length > 0
          ? `قرارداد حق‌الوکاله ذخیره و ${toPersianDigits(installments.length)} قسط در تقویم ثبت شد.`
          : 'قرارداد حق‌الوکاله با موفقیت ذخیره شد.'
      );
      return true;
    } catch (error) {
      showToast(`ذخیره قرارداد ناموفق بود: ${error.message}`, 'error');
      return false;
    }
  };

  // Case CRUD
  const openCreateCase = () => {
    setEditingCase(null);
    setCaseForm({ ...EMPTY_CASE, taxRate: profile.defaultTaxRate ? String(profile.defaultTaxRate) : '' });
    setCaseModalOpen(true);
  };
  const openEditCase = (item) => {
    setEditingCase(item);
    setCaseForm({
      title: item.title || '',
      caseNumber: item.caseNumber || '',
      archiveNumber: item.archiveNumber || '',
      uniqueCaseNumber: item.uniqueCaseNumber || '',
      complexName: item.complexName || '',
      judgeName: item.judgeName || '',
      coCounselName: item.coCounselName || '',
      coCounselSharePercent: item.coCounselSharePercent ?? '',
      coCounselShareAmount: String(item.coCounselShareAmount || 0),
      opposingCounsel: item.opposingCounsel || '',
      stage: item.stage || 'بدوی',
      advanceFee: String(item.advanceFee || 0),
      successFee: String(item.successFee || 0),
      appealFee: String(item.appealFee || 0),
      executionFee: String(item.executionFee || 0),
      courtCosts: String(item.courtCosts || 0),
      taxRate: String(item.taxRate ?? ''),
      category: item.category || 'حقوقی',
      status: item.status || 'در جریان',
      outcome: item.outcome || 'در انتظار رأی',
      clientName: item.clientName || '',
      clientRole: item.clientRole || 'خواهان',
      opponentName: item.opponentName || '',
      branch: item.branch || '',
      notes: item.notes || '',
      tags: item.tags || '',
      totalFee: String(item.totalFee || 0),
      paidFee: String(item.paidFee || 0),
      checklist: Array.isArray(item.checklist) ? item.checklist : []
    });
    setCaseModalOpen(true);
  };

  const saveCase = async (event) => {
    event.preventDefault();
    if (!caseForm.title.trim() || !caseForm.clientName.trim()) {
      showToast('عنوان پرونده و نام موکل الزامی است.', 'error');
      return;
    }
    const uniqueNumber = toEnglishDigits(caseForm.uniqueCaseNumber || '').replace(/\D/g, '');
    if (uniqueNumber && (uniqueNumber.length < 16 || uniqueNumber.length > 18)) {
      showToast('شناسه پرونده عدلیه باید ۱۶ تا ۱۸ رقم باشد.', 'error');
      return;
    }
    setBusy(true);
    const now = new Date().toISOString();
    const payload = {
      title: caseForm.title.trim(),
      caseNumber: caseForm.caseNumber.trim(),
      archiveNumber: caseForm.archiveNumber.trim(),
      uniqueCaseNumber: uniqueNumber,
      complexName: caseForm.complexName.trim(),
      judgeName: caseForm.judgeName.trim(),
      coCounselName: joinPartyNames(caseForm.coCounselName),
      coCounsels: splitPartyNames(caseForm.coCounselName),
      opposingCounsel: caseForm.opposingCounsel.trim(),
      stage: caseForm.stage,
      advanceFee: toNumber(caseForm.advanceFee),
      successFee: toNumber(caseForm.successFee),
      appealFee: toNumber(caseForm.appealFee),
      executionFee: toNumber(caseForm.executionFee),
      courtCosts: toNumber(caseForm.courtCosts),
      taxRate: caseForm.taxRate === '' ? null : toNumber(caseForm.taxRate),
      category: caseForm.category,
      status: caseForm.status,
      outcome: caseForm.outcome,
      clientName: joinPartyNames(caseForm.clientName),
      clients: splitPartyNames(caseForm.clientName),
      clientRole: caseForm.clientRole.trim(),
      opponentName: joinPartyNames(caseForm.opponentName),
      opponents: splitPartyNames(caseForm.opponentName),
      branch: caseForm.branch.trim(),
      notes: caseForm.notes.trim(),
      tags: (caseForm.tags || '').trim(),
      totalFee: toNumber(caseForm.totalFee),
      paidFee: toNumber(caseForm.paidFee),
      updatedAt: now
    };
    try {
      let caseId;
      if (editingCase) {
        caseId = editingCase.id;
        await updateDoc(documentRef(user.uid, 'cases', caseId), payload);
        const previousStage = editingCase.stage || 'بدوی';
        if (previousStage !== payload.stage) {
          await addDoc(collectionRef(user.uid, 'events'), {
            caseId,
            type: 'تغییر مرحله دادرسی',
            title: `انتقال پرونده به مرحله ${payload.stage}`,
            occurredOn: todayISO(),
            description: `مرحله قبلی: ${previousStage} · مرحله جدید: ${payload.stage}`,
            createdAt: now,
            systemGenerated: true
          }).catch(() => {});
        }
        await logActivity('ویرایش پرونده', 'case', caseId, payload.title);
      } else {
        const created = await addDoc(collectionRef(user.uid, 'cases'), {
          ...payload,
          checklist: [],
          createdAt: now,
          archivedAt: null,
          deletedAt: null
        });
        caseId = created.id;
        await addDoc(collectionRef(user.uid, 'events'), {
          caseId,
          type: 'ثبت پرونده',
          title: 'ایجاد پرونده در توکان وکالت',
          occurredOn: todayISO(),
          description: `مرحله آغازین: ${payload.stage || 'بدوی'}`,
          createdAt: now,
          systemGenerated: true
        }).catch(() => {});
        await logActivity('ایجاد پرونده', 'case', caseId, payload.title);
      }
      setCaseModalOpen(false);
      setSelectedCaseId(caseId);
      showToast(editingCase ? 'تغییرات پرونده ذخیره شد.' : 'پرونده جدید با موفقیت ثبت شد.');

      // v1.2 Workflow Prompt: Case transitioned to Closed-Won ('مختومه' + 'برد')
      const wasAlreadyClosedWon = editingCase?.status === 'مختومه' && editingCase?.outcome === 'برد';
      if (payload.status === 'مختومه' && payload.outcome === 'برد' && !wasAlreadyClosedWon) {
        setWonWorkflowCase({ ...(editingCase || {}), ...payload, id: caseId });
      }
    } catch (error) {
      showToast(`ذخیره پرونده ناموفق بود: ${error.message}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const changeCaseStage = async (item, stage) => {
    if (!item || (item.stage || 'بدوی') === stage) return;
    const now = new Date().toISOString();
    try {
      await updateDoc(documentRef(user.uid, 'cases', item.id), {
        stage,
        status: stage === 'مختومه' ? 'مختومه' : 'در جریان',
        updatedAt: now
      });
      await addDoc(collectionRef(user.uid, 'events'), {
        caseId: item.id,
        type: 'تغییر مرحله دادرسی',
        title: `انتقال پرونده به مرحله ${stage}`,
        occurredOn: todayISO(),
        description: `مرحله قبلی: ${item.stage || 'بدوی'} · مرحله جدید: ${stage}`,
        createdAt: now,
        systemGenerated: true
      }).catch(() => {});
      await logActivity('تغییر مرحله پرونده', 'case', item.id, item.title, stage);
      showToast(`مرحله پرونده به «${stage}» تغییر یافت.`);

      if (stage === 'مختومه' && item.outcome === 'برد') {
        setWonWorkflowCase({ ...item, stage: 'مختومه', status: 'مختومه' });
      }
    } catch (error) {
      showToast(`تغییر مرحله انجام نشد: ${error.message}`, 'error');
    }
  };

  const changeCasePhase = async (item, phaseId) => {
    const normalizedId = normalizePhaseId(phaseId, item?.category);
    if (!item || item.currentPhase === normalizedId) return;
    const ph = getCasePhases(item.category).find((p) => p.id === normalizedId);
    try {
      await updateDoc(documentRef(user.uid, 'cases', item.id), {
        currentPhase: normalizedId,
        updatedAt: new Date().toISOString()
      });
      await logActivity('تغییر موقعیت مسیر پرونده', 'case', item.id, item.title, ph?.label || phaseId);
      showToast(`موقعیت پرونده روی محور به «${ph?.label || phaseId}» تغییر یافت.`);
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const updateCaseChecklist = async (item, checklist) => {
    try {
      await updateDoc(documentRef(user.uid, 'cases', item.id), {
        checklist,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      showToast(`به‌روزرسانی چک‌لیست ناموفق بود: ${error.message}`, 'error');
    }
  };

  const archiveCase = async (item) => {
    try {
      const archivedAt = item.archivedAt ? null : new Date().toISOString();
      await updateDoc(documentRef(user.uid, 'cases', item.id), { archivedAt, updatedAt: new Date().toISOString() });
      await logActivity(archivedAt ? 'بایگانی پرونده' : 'بازگردانی از بایگانی', 'case', item.id, item.title);
      showToast(archivedAt ? 'پرونده به بایگانی منتقل شد.' : 'پرونده به فهرست فعال بازگشت.');
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const trashCase = async (item) => {
    const ok = await askConfirm({
      title: 'انتقال به سطل بازیافت',
      message: `پرونده «${item.title}» به سطل بازیافت منتقل شود؟ امکان بازیابی بعدی وجود دارد.`,
      confirmLabel: 'انتقال به سطل',
      danger: true
    });
    if (!ok) return;
    try {
      await updateDoc(documentRef(user.uid, 'cases', item.id), {
        deletedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      await logActivity('انتقال به سطل بازیافت', 'case', item.id, item.title);
      setSelectedCaseId(null);
      showToast('پرونده به سطل بازیافت منتقل شد.');
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const restoreCase = async (item) => {
    try {
      await updateDoc(documentRef(user.uid, 'cases', item.id), {
        deletedAt: null,
        archivedAt: null,
        updatedAt: new Date().toISOString()
      });
      await logActivity('بازیابی پرونده', 'case', item.id, item.title);
      showToast('پرونده با موفقیت بازیابی شد.');
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const permanentDeleteCase = async (item) => {
    const ok = await askConfirm({
      title: 'حذف دائمی پرونده',
      message: `آیا از حذف دائمی پرونده «${item.title}» مطمئنی؟ این عملیات قابل بازگشت نیست.`,
      confirmLabel: 'حذف دائمی',
      danger: true
    });
    if (!ok) return;
    try {
      await deleteDoc(documentRef(user.uid, 'cases', item.id));
      await logActivity('حذف دائمی پرونده', 'case', item.id, item.title);
      showToast('پرونده به‌صورت دائمی حذف شد.');
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  // Task CRUD
  const openTaskModal = (caseIdOrType = null) => {
    setEditingTask(null);
    const isTaskType = TASK_TYPES.includes(caseIdOrType);
    const targetCaseId = !isTaskType && caseIdOrType ? caseIdOrType : selectedCase?.id || activeCases[0]?.id || '';
    setTaskForm({
      ...EMPTY_TASK,
      caseId: targetCaseId,
      taskType: isTaskType ? caseIdOrType : 'اقدام'
    });
    setTaskModalOpen(true);
  };

  const openEditTaskModal = (task) => {
    setEditingTask(task);
    setTaskForm({
      caseId: task.caseId || '',
      title: task.title || '',
      dueDateJalali: task.dueDate ? toPersianDigits(isoToJalali(task.dueDate)) : '',
      priority: task.priority || 'عادی',
      statutoryBasis: task.statutoryBasis || '',
      status: task.status || 'در انتظار',
      isLegalDeadline: Boolean(task.isLegalDeadline),
      taskType: task.taskType || 'اقدام',
      assignee: task.assignee || '',
      sessionTime: task.sessionTime || '',
      sessionKind: task.sessionKind || 'جلسه اول',
      noticeDateJalali: task.noticeDate ? toPersianDigits(isoToJalali(task.noticeDate)) : '',
      daysAllowed: task.daysAllowed ? String(task.daysAllowed) : '',
      deadlineVerified: Boolean(task.deadlineVerified)
    });
    setTaskModalOpen(true);
  };

  const saveTask = async (input, explicitCaseId = null, existingId = null) => {
    const caseId = explicitCaseId || input.caseId || selectedCase?.id;
    if (!caseId || !input.title?.trim()) {
      showToast('پرونده و عنوان اقدام را مشخص کن.', 'error');
      return false;
    }
    const dueDate = input.dueDateJalali?.trim() ? jalaliToISO(input.dueDateJalali) : '';
    const noticeDate = input.noticeDateJalali?.trim() ? jalaliToISO(input.noticeDateJalali) : '';
    if (input.noticeDateJalali?.trim() && !noticeDate) {
      showToast('تاریخ ابلاغ معتبر نیست.', 'error');
      return false;
    }
    if (input.dueDateJalali?.trim() && !dueDate) {
      showToast('تاریخ موعد معتبر نیست؛ قالب صحیح مثل ۱۴۰۵/۰۸/۱۲ است.', 'error');
      return false;
    }
    if (input.daysAllowed && (!Number.isInteger(Number(input.daysAllowed)) || Number(input.daysAllowed) < 1 || Number(input.daysAllowed) > 365)) {
      showToast('تعداد روز مهلت باید عددی بین ۱ تا ۳۶۵ باشد.', 'error');
      return false;
    }
    if (input.taskType === 'جلسه' && (!dueDate || !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.sessionTime || ''))) {
      showToast('برای ثبت جلسه، تاریخ و ساعت معتبر را وارد کن.', 'error');
      return false;
    }
    if (input.taskType === 'مهلت قانونی' && input.deadlineVerified && (!noticeDate || !dueDate)) {
      showToast('برای تأیید مهلت قانونی، تاریخ ابلاغ و موعد پایان باید معتبر باشند.', 'error');
      return false;
    }
    const now = new Date().toISOString();
    const payload = {
      caseId,
      title: input.title.trim(),
      dueDate: dueDate || null,
      priority: input.priority || 'عادی',
      status: input.status || 'در انتظار',
      taskType: input.taskType || 'اقدام',
      assignee: input.assignee?.trim() || '',
      sessionTime: input.sessionTime || '',
      sessionKind: input.sessionKind || 'جلسه اول',
      noticeDate: noticeDate || null,
      daysAllowed: input.daysAllowed ? Number(input.daysAllowed) : null,
      deadlineVerified: Boolean(input.deadlineVerified),
      statutoryBasis: input.statutoryBasis?.trim() || '',
      isLegalDeadline: Boolean(input.isLegalDeadline && input.deadlineVerified),
      updatedAt: now
    };
    try {
      if (existingId) {
        await updateDoc(documentRef(user.uid, 'tasks', existingId), payload);
        await logActivity('ویرایش اقدام', 'task', existingId, payload.title);
      } else {
        const created = await addDoc(collectionRef(user.uid, 'tasks'), {
          ...payload,
          sourceEventId: input.sourceEventId || null,
          createdAt: now,
          completedAt: null
        });
        await logActivity('ثبت اقدام', 'task', created.id, payload.title, `پرونده: ${caseId}`);
      }
      return true;
    } catch (error) {
      showToast(`ذخیره اقدام ناموفق بود: ${error.message}`, 'error');
      return false;
    }
  };

  const submitTask = async (event) => {
    event.preventDefault();
    setBusy(true);
    const ok = await saveTask(taskForm, taskForm.caseId || selectedCase?.id, editingTask?.id || null);
    if (ok) {
      setTaskModalOpen(false);
      setEditingTask(null);
      showToast(editingTask ? 'تغییرات اقدام ذخیره شد.' : 'اقدام با موفقیت ثبت شد.');
    }
    setBusy(false);
  };

  const deleteTask = async (task) => {
    const ok = await askConfirm({
      title: 'حذف اقدام',
      message: `اقدام «${task.title}» حذف شود؟`,
      confirmLabel: 'حذف اقدام',
      danger: true
    });
    if (!ok) return;
    try {
      await deleteDoc(documentRef(user.uid, 'tasks', task.id));
      await logActivity('حذف اقدام', 'task', task.id, task.title);
      showToast('اقدام حذف شد.');
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const toggleTaskStatus = async (task) => {
    const nextStatus = task.status === 'انجام‌شده' ? 'در انتظار' : 'انجام‌شده';
    try {
      const changedAt = new Date().toISOString();
      await updateDoc(documentRef(user.uid, 'tasks', task.id), {
        status: nextStatus,
        updatedAt: changedAt,
        completedAt: nextStatus === 'انجام‌شده' ? changedAt : null
      });
      await addDoc(collectionRef(user.uid, 'events'), {
        caseId: task.caseId,
        type: nextStatus === 'انجام‌شده' ? 'اتمام اقدام' : 'بازگشایی اقدام',
        title: task.title,
        occurredOn: todayISO(),
        description: `وضعیت اقدام: ${nextStatus}`,
        createdAt: changedAt,
        taskId: task.id,
        systemGenerated: true
      }).catch(() => {});
      await logActivity(nextStatus === 'انجام‌شده' ? 'اتمام اقدام' : 'بازگشایی اقدام', 'task', task.id, task.title);
      showToast(nextStatus === 'انجام‌شده' ? 'اقدام به‌عنوان انجام‌شده ثبت شد.' : 'اقدام بازگشایی شد.');

      // v1.2 Workflow Prompt: Post-Hearing outcome capture when a Hearing task is completed
      if (nextStatus === 'انجام‌شده' && task.taskType === 'جلسه') {
        const parentCase = cases.find((c) => c.id === task.caseId);
        if (parentCase) setHearingPrompt({ task, caseItem: parentCase });
      }
    } catch (error) {
      showToast(`تغییر وضعیت ناموفق بود: ${error.message}`, 'error');
    }
  };

  const changeTaskStatus = async (task, status) => {
    try {
      const changedAt = new Date().toISOString();
      await updateDoc(documentRef(user.uid, 'tasks', task.id), {
        status,
        updatedAt: changedAt,
        completedAt: status === 'انجام‌شده' ? changedAt : null
      });
      await addDoc(collectionRef(user.uid, 'events'), {
        caseId: task.caseId,
        type: status === 'انجام‌شده' ? 'اتمام اقدام' : 'تغییر وضعیت اقدام',
        title: task.title,
        occurredOn: todayISO(),
        description: `وضعیت جدید: ${status}`,
        createdAt: changedAt,
        taskId: task.id,
        systemGenerated: true
      }).catch(() => {});
      await logActivity('تغییر وضعیت اقدام', 'task', task.id, task.title, status);
      if (status === 'انجام‌شده' && task.status !== 'انجام‌شده' && task.taskType === 'جلسه') {
        const parentCase = cases.find((c) => c.id === task.caseId);
        if (parentCase) setHearingPrompt({ task, caseItem: parentCase });
      }
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  // =========================================================
  // v1.2 Smart Workflow Handlers & Bidirectional Case Linking
  // =========================================================
  const handleSaveHearingOutcome = async ({
    caseItem,
    task,
    summaryText,
    markHearingClosed,
    addNextSchedule,
    nextScheduleType,
    nextDateJalali,
    nextTime,
    nextTitle,
    addExpertOrder,
    expertDueJalali
  }) => {
    if (!user || !caseItem) return false;
    const now = new Date().toISOString();
    const casePatch = { updatedAt: now };

    try {
      // 1. Save hearing minutes event
      const minutesDesc = [
        summaryText,
        markHearingClosed ? 'ختم رسیدگی اعلام شد — پرونده در انتظار صدور رأی.' : ''
      ].filter(Boolean).join('\n');

      await addDoc(collectionRef(user.uid, 'events'), {
        caseId: caseItem.id,
        type: 'جلسه رسیدگی برگزار شد',
        title: `خروجی جلسه: ${task.title}`,
        occurredOn: todayISO(),
        description: minutesDesc || 'جلسه رسیدگی برگزار گردید.',
        createdAt: now
      });

      if (markHearingClosed) {
        casePatch.currentPhase = 'hearing';
        casePatch.currentStatusNote = 'ختم رسیدگی اعلام شده — در انتظار صدور و ابلاغ رأی';
      }

      // 2. Optional next hearing or supervision schedule
      if (addNextSchedule && nextDateJalali) {
        const nextIso = jalaliToISO(nextDateJalali);
        if (!nextIso) {
          showToast('تاریخ وقت بعدی معتبر نیست.', 'error');
          return false;
        }
        const isNextHearing = nextScheduleType === 'جلسه';
        await addDoc(collectionRef(user.uid, 'tasks'), {
          caseId: caseItem.id,
          title: nextTitle || (isNextHearing ? 'ادامه جلسه رسیدگی' : 'پیگیری وقت نظارت شعبه'),
          dueDate: nextIso,
          priority: 'مهم',
          status: 'در انتظار',
          taskType: isNextHearing ? 'جلسه' : 'پیگیری اداری',
          assignee: task.assignee || '',
          sessionTime: isNextHearing ? (nextTime || '09:30') : '',
          sessionKind: isNextHearing ? 'ادامه رسیدگی' : 'جلسه اول',
          noticeDate: null,
          daysAllowed: null,
          deadlineVerified: false,
          statutoryBasis: 'ثبت‌شده از زنجیره خروجی جلسه رسیدگی',
          isLegalDeadline: false,
          sourceEventId: null,
          createdAt: now,
          updatedAt: now,
          completedAt: null
        });
        if (isNextHearing) {
          casePatch.nextHearingDate = nextIso;
          casePatch.nextHearingTime = nextTime || '09:30';
        } else {
          casePatch.nextSupervisionDate = nextIso;
        }
      }

      // 3. Optional Expert Order event + follow-up task
      if (addExpertOrder) {
        await addDoc(collectionRef(user.uid, 'events'), {
          caseId: caseItem.id,
          type: 'تعیین کارشناس',
          title: 'صدور قرار ارجاع امر به کارشناس رسمی در جلسه رسیدگی',
          occurredOn: todayISO(),
          description: summaryText || 'ثبت خودکار از خروجی جلسه رسیدگی',
          createdAt: now
        });
        const expIso = expertDueJalali ? jalaliToISO(expertDueJalali) : null;
        await addDoc(collectionRef(user.uid, 'tasks'), {
          caseId: caseItem.id,
          title: 'پرداخت دستمزد و پیگیری اجرای قرار کارشناسی',
          dueDate: expIso || null,
          priority: 'فوری',
          status: 'در انتظار',
          taskType: 'اقدام',
          assignee: task.assignee || '',
          sessionTime: '',
          sessionKind: 'جلسه اول',
          noticeDate: null,
          daysAllowed: null,
          deadlineVerified: false,
          statutoryBasis: 'ماده ۲۵۹ قانون آیین دادرسی مدنی (مهلت یک‌هفته‌ای پرداخت دستمزد کارشناس)',
          isLegalDeadline: false,
          sourceEventId: null,
          createdAt: now,
          updatedAt: now,
          completedAt: null
        });
      }

      await updateDoc(documentRef(user.uid, 'cases', caseItem.id), casePatch);
      await logActivity('ثبت خروجی جلسه رسیدگی', 'case', caseItem.id, caseItem.title);
      showToast('خروجی جلسه و اقدامات بعدی با موفقیت ثبت شد.');
      return true;
    } catch (error) {
      showToast(`ثبت خروجی جلسه ناموفق بود: ${error.message}`, 'error');
      return false;
    }
  };

  const handleCreateExecutionTask = async ({ caseItem, title, dueDateJalali, moveToExecutionStage }) => {
    if (!user || !caseItem) return false;
    const now = new Date().toISOString();
    const dueIso = dueDateJalali ? jalaliToISO(dueDateJalali) : null;
    try {
      await addDoc(collectionRef(user.uid, 'tasks'), {
        caseId: caseItem.id,
        title,
        dueDate: dueIso || null,
        priority: 'فوری',
        status: 'در انتظار',
        taskType: 'اقدام',
        assignee: '',
        sessionTime: '',
        sessionKind: 'جلسه اول',
        noticeDate: null,
        daysAllowed: null,
        deadlineVerified: false,
        statutoryBasis: 'اقدام اجرایی پس از قطعیت و برد پرونده',
        isLegalDeadline: false,
        sourceEventId: null,
        createdAt: now,
        updatedAt: now,
        completedAt: null
      });
      const patch = { executionRequestedAt: now, updatedAt: now };
      if (moveToExecutionStage) {
        patch.stage = 'اجرای احکام';
        patch.status = 'در جریان';
        patch.currentPhase = 'execution';
      }
      await updateDoc(documentRef(user.uid, 'cases', caseItem.id), patch);
      await logActivity('ثبت اقدام صدور اجرائیه', 'case', caseItem.id, caseItem.title);
      showToast('اقدام صدور اجرائیه در کارتابل ثبت شد.');
      return true;
    } catch (error) {
      showToast(`ثبت اقدام اجرائیه ناموفق بود: ${error.message}`, 'error');
      return false;
    }
  };

  const handleConvertSuccessFee = async ({ caseItem, amount, dueDateJalali, finalJudgmentValue = 0 }) => {
    if (!user || !caseItem || amount <= 0) return false;
    const now = new Date().toISOString();
    const dueIso = dueDateJalali ? jalaliToISO(dueDateJalali) : todayISO();
    try {
      const patch = {
        realizedSuccessFee: amount,
        successFeeConvertedAt: now,
        updatedAt: now
      };
      if (finalJudgmentValue > 0) patch.successFeeBaseValue = finalJudgmentValue;
      await updateDoc(documentRef(user.uid, 'cases', caseItem.id), patch);
      await addDoc(collectionRef(user.uid, 'transactions'), {
        caseId: caseItem.id,
        type: 'قسط توافقی / موعد پرداخت',
        title: 'مطالبه حق‌الوکاله شرط نتیجه (پس از برد پرونده)',
        amount,
        occurredOn: todayISO(),
        dueOn: dueIso || todayISO(),
        note: 'تبدیل خودکار حق‌الوکاله شرط نتیجه به مطالبه قطعی',
        createdAt: now
      });
      await logActivity('تبدیل شرط نتیجه به مطالبه', 'case', caseItem.id, caseItem.title, money(amount));
      showToast(`مبلغ ${money(amount)} به‌عنوان مطالبه شرط نتیجه در کاردکس مالی ثبت شد.`);
      return true;
    } catch (error) {
      showToast(`تبدیل شرط نتیجه ناموفق بود: ${error.message}`, 'error');
      return false;
    }
  };

  const handleLinkCases = async (sourceCase, targetCaseId, relation) => {
    if (!user || !sourceCase || !targetCaseId || sourceCase.id === targetCaseId) return false;
    const targetCase = cases.find((c) => c.id === targetCaseId);
    if (!targetCase) return false;
    const now = new Date().toISOString();
    try {
      const mergeLink = (list, cid, rel) => {
        const clean = (Array.isArray(list) ? list : [])
          .map((x) => (typeof x === 'string' ? { caseId: x, relation: 'پرونده مرتبط' } : x))
          .filter((x) => x?.caseId && x.caseId !== cid);
        return [...clean, { caseId: cid, relation: rel }];
      };

      const nextSourceLinks = mergeLink(sourceCase.relatedLinks, targetCaseId, relation);
      const nextTargetLinks = mergeLink(targetCase.relatedLinks, sourceCase.id, relation);

      const batch = writeBatch(db);
      batch.update(documentRef(user.uid, 'cases', sourceCase.id), { relatedLinks: nextSourceLinks, updatedAt: now });
      batch.update(documentRef(user.uid, 'cases', targetCase.id), { relatedLinks: nextTargetLinks, updatedAt: now });
      await batch.commit();

      await logActivity('اتصال پرونده مرتبط', 'case', sourceCase.id, sourceCase.title, `${relation}: ${targetCase.title}`);
      showToast(`پرونده «${targetCase.title}» با عنوان «${relation}» به زنجیره متصل شد.`);
      return true;
    } catch (error) {
      showToast(`اتصال پرونده ناموفق بود: ${error.message}`, 'error');
      return false;
    }
  };

  const handleUnlinkCases = async (sourceCase, targetCaseId) => {
    if (!user || !sourceCase || !targetCaseId) return;
    const targetCase = cases.find((c) => c.id === targetCaseId);
    const ok = await askConfirm({
      title: 'قطع اتصال پرونده مرتبط',
      message: `اتصال دستی بین «${sourceCase.title}» و «${targetCase?.title || 'پرونده مرتبط'}» حذف شود؟`,
      confirmLabel: 'قطع اتصال',
      danger: true
    });
    if (!ok) return;
    const now = new Date().toISOString();
    try {
      const stripLink = (list, cid) =>
        (Array.isArray(list) ? list : [])
          .map((x) => (typeof x === 'string' ? { caseId: x, relation: 'پرونده مرتبط' } : x))
          .filter((x) => x?.caseId && x.caseId !== cid);

      const batch = writeBatch(db);
      batch.update(documentRef(user.uid, 'cases', sourceCase.id), {
        relatedLinks: stripLink(sourceCase.relatedLinks, targetCaseId),
        updatedAt: now
      });
      if (targetCase) {
        batch.update(documentRef(user.uid, 'cases', targetCase.id), {
          relatedLinks: stripLink(targetCase.relatedLinks, sourceCase.id),
          updatedAt: now
        });
      }
      await batch.commit();
      await logActivity('قطع اتصال پرونده مرتبط', 'case', sourceCase.id, sourceCase.title);
      showToast('اتصال دستی بین دو پرونده حذف شد.');
    } catch (error) {
      showToast(`قطع اتصال ناموفق بود: ${error.message}`, 'error');
    }
  };

  // Events
  const openEventModal = () => {
    setEventForm({ ...EMPTY_EVENT, occurredOnJalali: toPersianDigits(todayJalali()) });
    setEventModalOpen(true);
  };
  const submitEvent = async (event) => {
    event.preventDefault();
    if (!selectedCase) return;
    const occurredOn = jalaliToISO(eventForm.occurredOnJalali);
    if (!occurredOn) {
      showToast('تاریخ رویداد معتبر نیست.', 'error');
      return;
    }
    if (!eventForm.title.trim()) {
      showToast('شرح رویداد را وارد کن.', 'error');
      return;
    }
    setBusy(true);
    const payload = {
      caseId: selectedCase.id,
      type: eventForm.type,
      title: eventTitle(eventForm.type, eventForm.title),
      occurredOn,
      description: eventForm.description.trim(),
      createdAt: new Date().toISOString()
    };
    try {
      const created = await addDoc(collectionRef(user.uid, 'events'), payload);
      await logActivity('ثبت رویداد پرونده', 'event', created.id, payload.title, selectedCase.title);
      setEventModalOpen(false);
      setSuggestionEvent({ ...payload, id: created.id, suggestions: suggestionsForEvent(payload.type) });
      showToast('رویداد در پرونده ثبت شد.');
    } catch (error) {
      showToast(`ثبت رویداد ناموفق بود: ${error.message}`, 'error');
    } finally {
      setBusy(false);
    }
  };
  const addSuggestedTask = async (title, sourceEventId) => {
    const ok = await saveTask({ ...EMPTY_TASK, title, sourceEventId, dueDateJalali: '' }, selectedCase?.id);
    if (ok) {
      setSuggestionEvent((current) =>
        current ? { ...current, suggestions: current.suggestions.filter((item) => item !== title) } : null
      );
      showToast('اقدام پیشنهادی به پرونده اضافه شد.');
    }
  };

  // Transactions
  const saveTransaction = async (input) => {
    const amount = toNumber(input.amount);
    const occurredOn = input.dateJalali?.trim() ? jalaliToISO(input.dateJalali) : todayISO();
    const dueOn = input.type === 'قسط توافقی / موعد پرداخت' ? jalaliToISO(input.dueDateJalali || '') : null;
    if (!input.caseId || !cases.some((item) => item.id === input.caseId)) {
      showToast('پرونده معتبر انتخاب نشده است.', 'error');
      return false;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('مبلغ تراکنش باید بیشتر از صفر باشد.', 'error');
      return false;
    }
    if (!occurredOn) {
      showToast('تاریخ تراکنش معتبر نیست.', 'error');
      return false;
    }
    if (input.type === 'قسط توافقی / موعد پرداخت' && !dueOn) {
      showToast('تاریخ سررسید قسط معتبر نیست.', 'error');
      return false;
    }
    if (!TRANSACTION_TYPES.includes(input.type)) {
      showToast('نوع تراکنش معتبر نیست.', 'error');
      return false;
    }
    if (!input.title?.trim()) {
      showToast('شرح تراکنش را وارد کن.', 'error');
      return false;
    }
    const caseItem = cases.find((item) => item.id === input.caseId);
    const payload = {
      caseId: input.caseId,
      type: input.type,
      title: input.title.trim(),
      amount,
      occurredOn,
      dueOn,
      note: input.note?.trim() || '',
      createdAt: new Date().toISOString()
    };
    try {
      const created = await addDoc(collectionRef(user.uid, 'transactions'), payload);
      await logActivity('ثبت تراکنش مالی', 'transaction', created.id, payload.title, `${caseItem?.title || ''} · ${money(amount)}`);
      showToast('تراکنش در کاردکس مالی ذخیره شد.');
      return true;
    } catch (error) {
      showToast(`ثبت تراکنش ناموفق بود: ${error.message}`, 'error');
      return false;
    }
  };

  const openQuickTransaction = (caseId, type) => {
    setQuickTxForm({ ...EMPTY_TRANSACTION, caseId, type, dateJalali: toPersianDigits(todayJalali()) });
    setQuickTxModalOpen(true);
  };

  const submitQuickTx = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = await saveTransaction(quickTxForm);
    setBusy(false);
    if (ok) setQuickTxModalOpen(false);
  };

  const settleInstallment = async (transaction) => {
    if (!transaction || transaction.type !== 'قسط توافقی / موعد پرداخت') return;
    const ok = await askConfirm({
      title: 'تأیید وصول قسط',
      message: `آیا مبلغ ${money(transaction.amount)} بابت «${transaction.title}» دریافت شده و به دریافت حق‌الوکاله تبدیل شود؟`,
      confirmLabel: 'ثبت وصول قسط'
    });
    if (!ok) return;
    const now = new Date().toISOString();
    try {
      await updateDoc(documentRef(user.uid, 'transactions', transaction.id), {
        type: 'دریافت حق‌الوکاله',
        occurredOn: todayISO(),
        settledAt: now,
        settledFromInstallment: true,
        updatedAt: now
      });
      await logActivity('تسویه قسط حق‌الوکاله', 'transaction', transaction.id, transaction.title, money(transaction.amount));
      showToast('قسط با موفقیت به‌عنوان وصولی ثبت شد.');
    } catch (error) {
      showToast(`ثبت وصول قسط ناموفق بود: ${error.message}`, 'error');
    }
  };

  const deleteTransaction = async (tx) => {
    const ok = await askConfirm({
      title: 'حذف تراکنش مالی',
      message: `تراکنش «${tx.title}» به مبلغ ${money(tx.amount)} از کاردکس حذف شود؟`,
      confirmLabel: 'حذف تراکنش',
      danger: true
    });
    if (!ok) return;
    try {
      await deleteDoc(documentRef(user.uid, 'transactions', tx.id));
      await logActivity('حذف تراکنش مالی', 'transaction', tx.id, tx.title, money(tx.amount));
      showToast('تراکنش از کاردکس حذف شد.');
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  // Clients & Drafts & Profile
  const saveClientProfile = async (existingId, form) => {
    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      nationalId: form.nationalId.trim(),
      address: form.address.trim(),
      notes: form.notes.trim(),
      updatedAt: new Date().toISOString()
    };
    try {
      if (existingId) {
        await updateDoc(documentRef(user.uid, 'clients', existingId), payload);
      } else {
        await addDoc(collectionRef(user.uid, 'clients'), { ...payload, createdAt: new Date().toISOString() });
      }
      await logActivity('به‌روزرسانی دفترچه موکلان', 'client', existingId || '', payload.name);
      showToast('اطلاعات موکل ذخیره شد.');
      return true;
    } catch (error) {
      showToast(`ذخیره اطلاعات موکل ناموفق بود: ${error.message}`, 'error');
      return false;
    }
  };

  const saveDraft = async (existingId, data) => {
    const now = new Date().toISOString();
    try {
      if (existingId) {
        await updateDoc(documentRef(user.uid, 'drafts', existingId), { ...data, updatedAt: now });
        showToast('پیش‌نویس لایحه به‌روزرسانی شد.');
        return existingId;
      }
      const created = await addDoc(collectionRef(user.uid, 'drafts'), { ...data, createdAt: now, updatedAt: now });
      await logActivity('ذخیره پیش‌نویس لایحه', 'draft', created.id, data.title);
      showToast('پیش‌نویس لایحه در ابر ذخیره شد.');
      return created.id;
    } catch (error) {
      showToast(`ذخیره پیش‌نویس ناموفق بود: ${error.message}`, 'error');
      return null;
    }
  };

  const deleteDraft = async (draft) => {
    const ok = await askConfirm({
      title: 'حذف پیش‌نویس لایحه',
      message: `پیش‌نویس «${draft.title}» حذف شود؟`,
      confirmLabel: 'حذف پیش‌نویس',
      danger: true
    });
    if (!ok) return;
    try {
      await deleteDoc(documentRef(user.uid, 'drafts', draft.id));
      showToast('پیش‌نویس حذف شد.');
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const saveProfile = async (nextProfile) => {
    try {
      await setDoc(doc(db, 'users', user.uid, 'profile', 'main'), { ...nextProfile, updatedAt: new Date().toISOString() }, { merge: true });
      await logActivity('ویرایش پروفایل وکیل', 'profile', 'main', nextProfile.lawyerName || 'دفتر وکالت');
      showToast('پروفایل وکیل با موفقیت ذخیره شد.');
    } catch (error) {
      showToast(`ذخیره پروفایل ناموفق بود: ${error.message}`, 'error');
    }
  };

  // Backup & Legacy Migration (100% v2/v3/v4/v5 compatible)
  const exportBackup = () => {
    const backup = {
      schemaVersion: 5,
      exportedAt: new Date().toISOString(),
      profile,
      cases,
      tasks,
      events,
      transactions,
      clients: clientProfiles,
      drafts,
      audit
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tokan-legal-backup-${todayISO()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('فایل پشتیبان کامل (نسخه ۵) دانلود شد.');
  };

  const importLegacyRecords = async (records, sourceName = 'نسخه قبلی') => {
    let importedCount = 0;
    for (const record of records) {
      if (!record || typeof record !== 'object') continue;
      if (isUnmodifiedSeed(record)) continue;
      if (cases.some((item) => item.legacyId && item.legacyId === record.id)) continue;
      const casePayload = makeLegacyCase(record);
      const originalCreated = jalaliToISO(record.createdAt || '');
      if (originalCreated) casePayload.legacyCreatedDate = originalCreated;
      const createdCase = await addDoc(collectionRef(user.uid, 'cases'), casePayload);
      let oldTimeline = Array.isArray(record.timeline) ? record.timeline : [];
      if (!oldTimeline.length && typeof record.timelineJson === 'string') {
        try {
          oldTimeline = JSON.parse(record.timelineJson);
        } catch {
          oldTimeline = [];
        }
      }
      for (const oldEntry of oldTimeline) {
        const date = jalaliToISO(oldEntry.date || '');
        await addDoc(collectionRef(user.uid, 'events'), {
          caseId: createdCase.id,
          type: 'سابقه نسخه قبلی',
          title: oldEntry.title || 'رویداد ثبت‌شده در نسخه قبلی',
          occurredOn: date || todayISO(),
          description: oldEntry.done ? 'در نسخه قبلی انجام‌شده بود.' : 'در نسخه قبلی انجام‌نشده بود.',
          createdAt: new Date().toISOString(),
          migrated: true
        });
      }
      const legacyDeadline = record.actionDeadline && record.actionDeadline !== '-' ? jalaliToISO(record.actionDeadline) : '';
      if (record.nextAction && record.nextAction.trim() && record.status !== 'مختومه') {
        await addDoc(collectionRef(user.uid, 'tasks'), {
          caseId: createdCase.id,
          title: record.nextAction,
          dueDate: legacyDeadline || null,
          priority: record.urgency === 'فوری' ? 'فوری' : record.urgency === 'نزدیک' ? 'مهم' : 'عادی',
          status: record.needsAction === false ? 'انجام‌شده' : 'در انتظار',
          taskType: 'اقدام',
          statutoryBasis: '',
          isLegalDeadline: false,
          sourceEventId: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          completedAt: null,
          migrated: true
        });
      }
      importedCount += 1;
    }
    await logActivity('مهاجرت اطلاعات', 'system', '', `انتقال ${importedCount} پرونده از ${sourceName}`);
    return importedCount;
  };

  const migrateLegacyCloud = async () => {
    if (!user) return;
    setImporting(true);
    try {
      const oldCollection = collection(db, 'artifacts', LEGACY_APP_ID, 'users', user.uid, 'legal_cases');
      const snapshot = await getDocs(oldCollection);
      if (snapshot.empty) {
        showToast('در مسیر قدیمی پرونده‌ای پیدا نشد. UID و شناسه برنامه قدیمی را بررسی کن.', 'error');
        return;
      }
      const records = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      const imported = await importLegacyRecords(records, 'Firebase نسخه قبلی');
      showToast(`${toPersianDigits(imported)} پرونده از ساختار قبلی منتقل شد.`);
    } catch (error) {
      showToast(`مهاجرت انجام نشد: ${error.message}`, 'error');
    } finally {
      setImporting(false);
    }
  };

  const importBackupFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const approved = await askConfirm({
      title: 'بازیابی از فایل پشتیبان',
      message: 'اطلاعات فایل پشتیبان به فضای کاری فعلی اضافه می‌شود و جایگزین اطلاعات موجود نخواهد شد. ادامه می‌دهی؟',
      confirmLabel: 'شروع بازیابی'
    });
    if (!approved) {
      event.target.value = '';
      return;
    }
    setImporting(true);
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed)) {
        const count = await importLegacyRecords(parsed, 'فایل پشتیبان قدیمی');
        showToast(`${toPersianDigits(count)} پرونده از فایل قدیمی وارد شد.`);
      } else if (parsed && [2, 3, 4, 5].includes(Number(parsed.schemaVersion)) && Array.isArray(parsed.cases)) {
        const caseIdMap = new Map();
        for (const item of parsed.cases) {
          if (!item || typeof item !== 'object') continue;
          const { id: oldId, ...rest } = item;
          const created = await addDoc(collectionRef(user.uid, 'cases'), {
            ...rest,
            createdAt: rest.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            archivedAt: rest.archivedAt || null,
            deletedAt: rest.deletedAt || null
          });
          if (oldId) caseIdMap.set(oldId, created.id);
        }
        const copyLinked = async (collectionName, records, normalize = (v) => v) => {
          for (const item of records || []) {
            if (!item || typeof item !== 'object') continue;
            const { id, ...rest } = item;
            const caseId = caseIdMap.get(rest.caseId);
            if (!caseId) continue;
            await addDoc(
              collectionRef(user.uid, collectionName),
              normalize({ ...rest, caseId, createdAt: rest.createdAt || new Date().toISOString() })
            );
          }
        };
        await copyLinked('events', parsed.events);
        await copyLinked('tasks', parsed.tasks, (item) => ({
          ...item,
          updatedAt: item.updatedAt || new Date().toISOString(),
          completedAt: item.completedAt || null
        }));
        await copyLinked('transactions', parsed.transactions, (item) => ({
          ...item,
          amount: Number(item.amount) || 0,
          occurredOn: item.occurredOn || todayISO()
        }));
        for (const cl of parsed.clients || []) {
          if (!cl || typeof cl !== 'object' || !cl.name) continue;
          const { id, ...rest } = cl;
          await addDoc(collectionRef(user.uid, 'clients'), { ...rest, updatedAt: new Date().toISOString() });
        }
        for (const dr of parsed.drafts || []) {
          if (!dr || typeof dr !== 'object') continue;
          const { id, ...rest } = dr;
          await addDoc(collectionRef(user.uid, 'drafts'), {
            ...rest,
            caseId: caseIdMap.get(rest.caseId) || '',
            updatedAt: rest.updatedAt || new Date().toISOString()
          });
        }
        if (parsed.profile && typeof parsed.profile === 'object') {
          await setDoc(doc(db, 'users', user.uid, 'profile', 'main'), parsed.profile, { merge: true });
        }
        for (const auditItem of parsed.audit || []) {
          if (!auditItem || typeof auditItem !== 'object') continue;
          const { id, ...rest } = auditItem;
          await addDoc(collectionRef(user.uid, 'audit'), {
            ...rest,
            entityId: rest.entityType === 'case' ? caseIdMap.get(rest.entityId) || '' : rest.entityId,
            createdAt: rest.createdAt || new Date().toISOString(),
            importedFromBackup: true
          });
        }
        await logActivity('بازیابی نسخه پشتیبان', 'system', '', `بازیابی ${caseIdMap.size} پرونده از نسخه ${parsed.schemaVersion}`);
        showToast(`${toPersianDigits(caseIdMap.size)} پرونده و اطلاعات وابسته بازیابی شد.`);
      } else {
        throw new Error('ساختار فایل پشتیبان شناخته نشد. نسخه‌های پشتیبانی‌شده: ۲، ۳، ۴ و ۵.');
      }
    } catch (error) {
      showToast(`ورود فایل ناموفق بود: ${error.message}`, 'error');
    } finally {
      setImporting(false);
      event.target.value = '';
    }
  };

  const upgradeAnonymousAccount = async (event) => {
    event.preventDefault();
    if (!user?.isAnonymous) return;
    try {
      const credential = EmailAuthProvider.credential(upgradeEmail.trim(), upgradePassword);
      await linkWithCredential(user, credential);
      showToast('حساب قدیمی به ایمیل و گذرواژه متصل شد؛ شناسه قبلی حفظ شده است.');
      setUpgradeEmail('');
      setUpgradePassword('');
    } catch (error) {
      showToast(authError(error), 'error');
    }
  };

  const PAGE_TITLES = {
    dashboard: 'داشبورد',
    analytics: 'آمار و آنالیز',
    cases: 'پرونده‌های فعال',
    actions: 'اقدامات و مواعد',
    calendar: 'تقویم شمسی',
    clients: 'دفترچه موکلان',
    finance: 'مالی و تمبر',
    drafts: 'استودیوی لایحه',
    archive: 'بایگانی',
    trash: 'سطل بازیافت',
    settings: 'تنظیمات'
  };

  useEffect(() => {
    if (!user) {
      document.title = 'توکان وکالت';
    } else {
      const shortTitle = PAGE_TITLES[activePage] || 'داشبورد';
      document.title = `توکان وکالت · ${shortTitle}`;
    }
  }, [user, activePage]);

  if (!firebaseReady) return <SetupScreen />;
  if (authLoading) {
    return (
      <div className="loading-screen" dir="rtl">
        <span className="spinner" /> در حال بررسی دسترسی امن…
      </div>
    );
  }
  if (!user) return <LoginScreen onLogin={login} onReset={resetPassword} busy={busy} toast={toast} />;
  if (dataLoading) {
    return (
      <div className="loading-screen" dir="rtl">
        <span className="spinner" /> در حال همگام‌سازی فضای کاری دفتر وکالت…
      </div>
    );
  }

  const navigation = [
    { id: 'dashboard', label: 'داشبورد', icon: LayoutDashboard },
    { id: 'analytics', label: 'آمار و آنالیز دفتر', icon: BarChart3 },
    { id: 'cases', label: 'پرونده‌های فعال', icon: BriefcaseBusiness, count: activeCases.length },
    { id: 'actions', label: 'اقدامات و مواعد', icon: Bell, count: activeTasks.length, alert: overdueTasks.length + dueTodayTasks.length > 0 },
    { id: 'calendar', label: 'تقویم جامع شمسی', icon: CalendarDays, count: activeTasks.filter((t) => t.taskType === 'جلسه').length },
    { id: 'clients', label: 'دفترچه موکلان', icon: Users, count: clientsIndex.length },
    { id: 'finance', label: 'مالی و تمبر', icon: Wallet },
    { id: 'drafts', label: 'استودیوی لایحه', icon: FileText, count: drafts.length },
    { id: 'archive', label: 'بایگانی', icon: FolderArchive, count: archivedCases.length },
    { id: 'trash', label: 'سطل بازیافت', icon: Trash2, count: trashedCases.length },
    { id: 'settings', label: 'تنظیمات و پشتیبان', icon: Settings }
  ];
  const pageTitle = navigation.find((item) => item.id === activePage)?.label || 'داشبورد';

  return (
    <div className={`app-shell ${darkMode ? 'theme-dark' : ''}`} dir="rtl">
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand sidebar-brand-logo">
          <div className="sidebar-logo-wrap">
            <BrandLogo variant="dark" size="sm" layout="horizontal" />
            <small className="sidebar-ver-note">نسخه ۱.۳ · مدیریت هوشمند پرونده</small>
          </div>
          <IconButton title="بستن منو" onClick={() => setMobileNavOpen(false)}>
            <X size={18} />
          </IconButton>
        </div>

        <button type="button" className="sidebar-cmd-btn" onClick={() => { setMobileNavOpen(false); setCommandOpen(true); }}>
          <Search size={14} />
          <span>جست‌وجوی سریع…</span>
          <kbd>Ctrl+K</kbd>
        </button>

        <div className="workspace-label">میز کار وکیل</div>
        <nav className="side-nav">
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.id}
                className={`nav-item ${activePage === item.id ? 'active' : ''}`}
                onClick={() => {
                  setActivePage(item.id);
                  setMobileNavOpen(false);
                }}
              >
                <Icon size={17} />
                <span>{item.label}</span>
                {item.count > 0 && (
                  <span className={`nav-count ${item.alert ? 'nav-count-alert' : ''}`}>
                    {toPersianDigits(item.count)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="secure-status">
            <span className="secure-dot" />
            <div>
              <strong>اتصال امن ابری فعال</strong>
              <small>فضای کاری اختصاصی</small>
            </div>
          </div>
          <div className="user-mini">
            <div className="avatar">
              <UserRound size={16} />
            </div>
            <div className="user-mini-text">
              <strong>{profile.lawyerName || user.email || 'حساب ناشناس'}</strong>
              <small>{user.email || (user.isAnonymous ? 'حساب قدیمی ناشناس' : 'احرازشده')}</small>
            </div>
            <IconButton title="خروج از حساب" onClick={logout}>
              <LogOut size={16} />
            </IconButton>
          </div>
        </div>
      </aside>

      {mobileNavOpen && <button type="button" className="mobile-backdrop" onClick={() => setMobileNavOpen(false)} aria-label="بستن منو" />}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="mobile-menu-button" onClick={() => setMobileNavOpen(true)}>
              <Menu size={21} />
            </button>
            <div>
              <div className="breadcrumb">
                توکان وکالت <ChevronLeft size={13} /> <span>{pageTitle}</span>
              </div>
              <h1>{pageTitle}</h1>
            </div>
          </div>
          <div className="topbar-actions">
            <button type="button" className="cmd-trigger-chip" onClick={() => setCommandOpen(true)} title="جست‌وجوی سریع (Ctrl+K)">
              <Search size={14} />
              <span>جست‌وجو…</span>
              <kbd>Ctrl+K</kbd>
            </button>
            <button
              type="button"
              className="icon-button theme-toggle"
              title={darkMode ? 'حالت روشن' : 'حالت شب'}
              onClick={() =>
                setDarkMode((v) => {
                  localStorage.setItem('tokan-theme', v ? 'light' : 'dark');
                  return !v;
                })
              }
            >
              {darkMode ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <TopbarCalendarPopover
              tasks={tasks}
              transactions={transactions}
              cases={cases}
              onOpenCase={setSelectedCaseId}
              onOpenFullCalendar={() => setActivePage('calendar')}
              onQuickAddTask={() => openTaskModal()}
            />
            <button type="button" className="button button-outline topbar-pdf-btn" onClick={() => openAdliranModal(null)}>
              <FileUp size={15} /> PDF عدلیران
            </button>
            <button type="button" className="button button-primary" onClick={openCreateCase}>
              <Plus size={16} /> ثبت پرونده
            </button>
          </div>
        </header>

        {dbError && (
          <div className="error-banner">
            <AlertCircle size={17} />
            <span>{dbError}</span>
            <button type="button" onClick={() => setDbError('')}>
              <X size={16} />
            </button>
          </div>
        )}

        {overdueTasks.length + dueTodayTasks.length > 0 && (
          <button
            type="button"
            className={`global-deadline-alert ${overdueTasks.length ? 'has-overdue' : ''}`}
            onClick={() => setActivePage('actions')}
          >
            <AlertCircle size={17} />
            <span>
              {`${toPersianDigits(overdueTasks.length)} اقدام عقب‌افتاده · ${toPersianDigits(dueTodayTasks.length)} سررسید امروز`}
            </span>
            <small>مشاهده در مرکز اقدامات</small>
            <ChevronLeft size={16} />
          </button>
        )}

        {activePage === 'dashboard' && (
          <DashboardPage
            stats={stats}
            overdueTasks={overdueTasks}
            dueTodayTasks={dueTodayTasks}
            upcomingTasks={upcomingTasks}
            cases={activeCases}
            events={events}
            tasks={tasks}
            transactions={transactions}
            profile={profile}
            onOpenCase={setSelectedCaseId}
            onNavigate={setActivePage}
            onCreateCase={openCreateCase}
            onOpenAdliranImport={() => openAdliranModal(null)}
            onSyncAdliranCase={(c) => openAdliranModal(c)}
            onToggleTask={toggleTaskStatus}
            onQuickAddTask={(cid) => openTaskModal(cid)}
            archivedCount={archivedCases.length}
          />
        )}

        {activePage === 'analytics' && (
          <AnalyticsPage
            cases={cases}
            tasks={tasks}
            events={events}
            transactions={transactions}
            onOpenCase={setSelectedCaseId}
            onOpenAdliranImport={() => openAdliranModal(null)}
            onFilterByStage={(stage) => {
              setStageFilter(stage);
              setActivePage('cases');
            }}
          />
        )}

        {activePage === 'cases' && (
          <CasesPage
            title="پرونده‌های فعال"
            items={filteredCases}
            allCases={cases}
            events={events}
            tasks={tasks}
            transactions={transactions}
            search={search}
            setSearch={setSearch}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            categoryFilter={categoryFilter}
            setCategoryFilter={setCategoryFilter}
            stageFilter={stageFilter}
            setStageFilter={setStageFilter}
            onOpen={setSelectedCaseId}
            onCreate={openCreateCase}
            onOpenAdliranImport={() => openAdliranModal(null)}
            onEdit={openEditCase}
            onArchive={archiveCase}
            onTrash={trashCase}
            view={caseView}
            setView={setCaseView}
            onStage={changeCaseStage}
          />
        )}

        {activePage === 'actions' && (
          <ActionsPage
            allTasks={tasks}
            activeCases={activeCases}
            caseMap={cases}
            onOpenCase={setSelectedCaseId}
            onToggle={toggleTaskStatus}
            onStatus={changeTaskStatus}
            onEditTask={openEditTaskModal}
            onDeleteTask={deleteTask}
            onQuickAddTask={() => openTaskModal()}
          />
        )}

        {activePage === 'calendar' && (
          <CalendarPage
            tasks={tasks}
            transactions={transactions}
            cases={cases}
            onOpenCase={setSelectedCaseId}
            onQuickAddTask={(type) => openTaskModal(type)}
          />
        )}

        {activePage === 'clients' && (
          <ClientsPage
            cases={cases}
            transactions={transactions}
            clientProfiles={clientProfiles}
            onSaveClientProfile={saveClientProfile}
            onOpenCase={setSelectedCaseId}
          />
        )}

        {activePage === 'finance' && (
          <FinancePage
            cases={activeCases}
            transactions={transactions}
            profile={profile}
            onAddTransaction={saveTransaction}
            onSettleInstallment={settleInstallment}
            onDeleteTransaction={deleteTransaction}
            onOpenContractModal={(c) => setContractModalCase(c)}
          />
        )}

        {activePage === 'drafts' && (
          <DraftsPage
            cases={activeCases}
            drafts={drafts}
            profile={profile}
            initialCaseId={draftCaseId}
            onSaveDraft={saveDraft}
            onDeleteDraft={deleteDraft}
            onCopyText={copyText}
          />
        )}

        {activePage === 'archive' && (
          <CasesPage
            title="بایگانی پرونده‌ها"
            items={archivedCases}
            allCases={cases}
            events={events}
            tasks={tasks}
            transactions={transactions}
            onOpen={setSelectedCaseId}
            onEdit={openEditCase}
            onArchive={archiveCase}
            onTrash={trashCase}
          />
        )}

        {activePage === 'trash' && (
          <TrashPage items={trashedCases} onRestore={restoreCase} onPermanentDelete={permanentDeleteCase} />
        )}

        {activePage === 'settings' && (
          <SettingsPage
            user={user}
            profile={profile}
            onSaveProfile={saveProfile}
            onExport={exportBackup}
            onImport={importBackupFile}
            onMigrate={migrateLegacyCloud}
            importing={importing}
            audit={audit}
            upgradeEmail={upgradeEmail}
            setUpgradeEmail={setUpgradeEmail}
            upgradePassword={upgradePassword}
            setUpgradePassword={setUpgradePassword}
            onUpgrade={upgradeAnonymousAccount}
            onCopyText={copyText}
          />
        )}

        <footer className="app-footer">
          <span>توکان وکالت · نسخه ۱.۳ · طراحی و توسعه توسط <strong>سعید وزیری</strong></span>
          <span>
            <ShieldCheck size={13} /> پردازش PDF کاملاً داخل مرورگر و داده‌ها ایزوله در فضای کاری هر وکیل ذخیره می‌شوند.
          </span>
        </footer>
      </main>

      {/* Case Create / Edit Modal */}
      {caseModalOpen && (
        <Modal
          title={editingCase ? 'ویرایش پرونده' : 'ثبت پرونده جدید'}
          subtitle="شناسنامه قضایی و مالی پرونده؛ اقدامات، چک‌لیست و رویدادها در داخل پرونده ثبت می‌شوند."
          onClose={() => setCaseModalOpen(false)}
          wide
          elevated
        >
          <form onSubmit={saveCase} className="form-grid">
            <Field label="عنوان پرونده *" full>
              <input
                value={caseForm.title}
                onChange={(e) => setCaseForm({ ...caseForm, title: e.target.value })}
                placeholder="مثلاً: الزام به تنظیم سند رسمی آپارتمان"
                required
              />
            </Field>
            <Field label="موکل / موکلین *" hint="در صورت چند موکل، نام‌ها را با «،» جدا کن.">
              <input
                value={caseForm.clientName}
                onChange={(e) => setCaseForm({ ...caseForm, clientName: e.target.value })}
                required
              />
            </Field>
            <Field label="سمت موکل">
              <select value={caseForm.clientRole} onChange={(e) => setCaseForm({ ...caseForm, clientRole: e.target.value })}>
                {CLIENT_ROLES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </Field>
            <Field label="طرف مقابل / خواندگان" hint="در صورت تعدد خوانده، نام‌ها را با «،» جدا کن.">
              <input value={caseForm.opponentName} onChange={(e) => setCaseForm({ ...caseForm, opponentName: e.target.value })} />
            </Field>
            <Field label="موضوع پرونده">
              <select value={caseForm.category} onChange={(e) => setCaseForm({ ...caseForm, category: e.target.value })}>
                {CATEGORIES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="شماره پرونده">
              <input value={caseForm.caseNumber} onChange={(e) => setCaseForm({ ...caseForm, caseNumber: e.target.value })} />
            </Field>
            <Field label="شماره بایگانی / ثنا">
              <input value={caseForm.archiveNumber} onChange={(e) => setCaseForm({ ...caseForm, archiveNumber: e.target.value })} />
            </Field>
            <Field label="مرجع رسیدگی و شعبه">
              <input
                value={caseForm.branch}
                onChange={(e) => setCaseForm({ ...caseForm, branch: e.target.value })}
                placeholder="مثلاً: شعبه ۳ دادگاه عمومی حقوقی بندرعباس"
              />
            </Field>
            <Field label="شماره / شناسه یکتای پرونده (۱۶ تا ۱۸ رقم)">
              <input
                dir="ltr"
                value={caseForm.uniqueCaseNumber}
                onChange={(e) => setCaseForm({ ...caseForm, uniqueCaseNumber: e.target.value })}
                maxLength="18"
                placeholder="شناسه ۱۶ تا ۱۸ رقمی عدلیه"
              />
            </Field>
            <div className="form-warning field-full">
              <ShieldCheck size={16} />
              رمز شخصی ثنا عمداً در سامانه ذخیره نمی‌شود تا امنیت اطلاعات موکلان حفظ گردد.
            </div>
            <Field label="مجتمع قضایی">
              <input value={caseForm.complexName} onChange={(e) => setCaseForm({ ...caseForm, complexName: e.target.value })} />
            </Field>
            <Field label="نام قاضی / بازپرس">
              <input value={caseForm.judgeName} onChange={(e) => setCaseForm({ ...caseForm, judgeName: e.target.value })} />
            </Field>
            <Field label="وکیل همکار (تیم ما)">
              <input
                value={caseForm.coCounselName}
                onChange={(e) => setCaseForm({ ...caseForm, coCounselName: e.target.value })}
                placeholder="در صورت همکاری مشترک با وکیل دیگر"
              />
            </Field>
            <Field label="وکیل طرف مقابل">
              <input value={caseForm.opposingCounsel} onChange={(e) => setCaseForm({ ...caseForm, opposingCounsel: e.target.value })} />
            </Field>
            <Field label="مرحله دادرسی">
              <select value={caseForm.stage} onChange={(e) => setCaseForm({ ...caseForm, stage: e.target.value })}>
                {CASE_STAGES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="وضعیت پرونده">
              <select value={caseForm.status} onChange={(e) => setCaseForm({ ...caseForm, status: e.target.value })}>
                {CASE_STATUSES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="نتیجه پرونده">
              <select value={caseForm.outcome} onChange={(e) => setCaseForm({ ...caseForm, outcome: e.target.value })}>
                {OUTCOMES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="حق‌الوکاله پایه قرارداد">
              <MoneyInput value={caseForm.totalFee} onChange={(v) => setCaseForm({ ...caseForm, totalFee: v })} />
            </Field>
            <Field label="پیش‌پرداخت توافق‌شده">
              <MoneyInput value={caseForm.advanceFee} onChange={(v) => setCaseForm({ ...caseForm, advanceFee: v })} quickChips={false} />
            </Field>
            <Field label="حق‌الوکاله شرط نتیجه">
              <MoneyInput value={caseForm.successFee} onChange={(v) => setCaseForm({ ...caseForm, successFee: v })} quickChips={false} />
            </Field>

            <Field label="هزینه‌های دادرسی قبلی (تومان)">
              <input inputMode="numeric" value={caseForm.courtCosts} onChange={(e) => setCaseForm({ ...caseForm, courtCosts: e.target.value })} />
            </Field>
            <Field label="نرخ تمبر (%)">
              <input
                inputMode="decimal"
                type="number"
                min="0"
                step="0.01"
                value={caseForm.taxRate}
                onChange={(e) => setCaseForm({ ...caseForm, taxRate: e.target.value })}
                placeholder="در صورت احراز"
              />
            </Field>
            <Field label="برچسب‌ها (با ویرگول جدا کن)" full>
              <input
                value={caseForm.tags}
                onChange={(e) => setCaseForm({ ...caseForm, tags: e.target.value })}
                placeholder="مثلاً: چک صیادی، فوری، تجدیدنظر هرمزگان"
              />
            </Field>
            <Field label="خلاصه موضوع و استراتژی دفاع" full>
              <textarea
                rows="4"
                value={caseForm.notes}
                onChange={(e) => setCaseForm({ ...caseForm, notes: e.target.value })}
                placeholder="شرح وقایع، مستندات کلیدی و محورهای دفاع…"
              />
            </Field>
            <div className="form-actions field-full">
              <button type="button" className="button button-ghost" onClick={() => setCaseModalOpen(false)}>
                انصراف
              </button>
              <button type="submit" className="button button-primary" disabled={busy}>
                {busy ? <span className="spinner" /> : <Check size={17} />} {editingCase ? 'ذخیره تغییرات' : 'ثبت پرونده'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Case Detail Workspace Modal */}
      {selectedCase && !selectedCase.deletedAt && (
        <Modal
          title={selectedCase.title}
          subtitle={`${selectedCase.clientName} · ${selectedCase.branch || 'مرجع رسیدگی ثبت نشده'}`}
          onClose={() => {
            setSelectedCaseId(null);
            setSuggestionEvent(null);
          }}
          xwide
        >
          <CaseDetail
            item={selectedCase}
            allCases={cases}
            tasks={selectedTasks}
            onOpenCase={(id) => setSelectedCaseId(id)}
            onOpenLinkModal={(c) => setLinkModalCase(c)}
            onUnlinkCase={handleUnlinkCases}
            onOpenWonWorkflow={(c) => setWonWorkflowCase(c)}
            events={selectedEvents}
            transactions={transactions}
            suggestionEvent={suggestionEvent}
            onAddEvent={openEventModal}
            onAddTask={(cid) => openTaskModal(cid)}
            onEditTask={openEditTaskModal}
            onDeleteTask={deleteTask}
            onAddSuggested={addSuggestedTask}
            onCloseSuggestion={() => setSuggestionEvent(null)}
            onToggleTask={toggleTaskStatus}
            onEdit={() => openEditCase(selectedCase)}
            onArchive={() => archiveCase(selectedCase)}
            onTrash={() => trashCase(selectedCase)}
            onStatus={changeTaskStatus}
            onStageChange={changeCaseStage}
            onPhaseChange={changeCasePhase}
            onUpdateChecklist={updateCaseChecklist}
            onQuickTransaction={openQuickTransaction}
            onOpenContractModal={(c) => setContractModalCase(c)}
            onSettleInstallment={settleInstallment}
            onDeleteTransaction={deleteTransaction}
            onCreateDraftForCase={(cid) => {
              setDraftCaseId(cid);
              setSelectedCaseId(null);
              setActivePage('drafts');
            }}
            onSyncAdliranForCase={(c) => openAdliranModal(c)}
            onCopyText={copyText}
          />
        </Modal>
      )}

      {/* Adliran PDF / Text Auto-Importer (always stacked above CaseDetail) */}
      {adliranModalOpen && (
        <AdliranImportModal
          open={adliranModalOpen}
          onClose={() => {
            setAdliranModalOpen(false);
            setAdliranTargetCase(null);
            setAdliranInitialText('');
            setAdliranFromExt(false);
          }}
          existingCases={cases}
          existingEvents={events}
          targetCase={adliranTargetCase}
          initialText={adliranInitialText}
          fromExtension={adliranFromExt}
          onCommitImport={commitAdliranImport}
        />
      )}

      {/* Task / Hearing / Deadline Create & Edit Modal */}
      {taskModalOpen && (
        <Modal
          elevated
          title={editingTask ? 'ویرایش اقدام / موعد' : 'ثبت اقدام، جلسه یا مهلت قانونی'}
          subtitle={cases.find((c) => c.id === taskForm.caseId)?.title || 'انتخاب پرونده'}
          onClose={() => {
            setTaskModalOpen(false);
            setEditingTask(null);
          }}
        >
          <form onSubmit={submitTask} className="form-grid single-column">
            <Field label="پرونده مرتبط *">
              <select
                required
                value={taskForm.caseId}
                onChange={(e) => setTaskForm({ ...taskForm, caseId: e.target.value })}
              >
                <option value="">انتخاب پرونده…</option>
                {activeCases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} — {c.clientName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="نوع پیگیری">
              <select
                value={taskForm.taskType || 'اقدام'}
                onChange={(e) =>
                  setTaskForm({
                    ...taskForm,
                    taskType: e.target.value,
                    deadlineVerified: e.target.value === 'مهلت قانونی' ? taskForm.deadlineVerified : false,
                    isLegalDeadline: e.target.value === 'مهلت قانونی' ? taskForm.isLegalDeadline : false
                  })
                }
              >
                {TASK_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="عنوان اقدام *">
              <input
                value={taskForm.title}
                onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                placeholder="مثلاً: ثبت لایحه اعتراض به نظریه کارشناسی"
                required
              />
            </Field>

            {taskForm.taskType === 'مهلت قانونی' && (() => {
              const liveCalc =
                taskForm.noticeDateJalali && Number(taskForm.daysAllowed) > 0
                  ? calculateLegalDeadline(taskForm.noticeDateJalali, Number(taskForm.daysAllowed), { excludeNoticeAndActionDay: true })
                  : null;
              return (
                <>
                  <Field label="تاریخ ابلاغ ثنا (شمسی)">
                    <JalaliDateInput
                      value={taskForm.noticeDateJalali}
                      onChange={(date) => {
                        const calc =
                          date && Number(taskForm.daysAllowed) > 0
                            ? calculateLegalDeadline(date, Number(taskForm.daysAllowed), { excludeNoticeAndActionDay: true })
                            : null;
                        setTaskForm({
                          ...taskForm,
                          noticeDateJalali: date,
                          dueDateJalali: calc ? toPersianDigits(calc.finalDueJalali) : taskForm.dueDateJalali
                        });
                      }}
                    />
                  </Field>
                  <Field label="الگوی محاسبه کمکی (با احتساب مواد ۴۴۴ و ۴۴۵ ق.آ.د.م)">
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const preset = DEADLINE_PRESETS.find((x) => String(x.days) === e.target.value);
                        if (preset) {
                          const days = String(preset.days);
                          const calc = taskForm.noticeDateJalali
                            ? calculateLegalDeadline(taskForm.noticeDateJalali, preset.days, { excludeNoticeAndActionDay: true })
                            : null;
                          setTaskForm({
                            ...taskForm,
                            daysAllowed: days,
                            dueDateJalali: calc ? toPersianDigits(calc.finalDueJalali) : taskForm.dueDateJalali,
                            statutoryBasis: preset.note
                          });
                        }
                      }}
                    >
                      <option value="">انتخاب الگو…</option>
                      {DEADLINE_PRESETS.map((x) => (
                        <option key={x.days} value={x.days}>
                          {x.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="تعداد روز مهلت">
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={taskForm.daysAllowed || ''}
                      onChange={(e) => {
                        const days = e.target.value;
                        const calc =
                          taskForm.noticeDateJalali && Number(days) > 0
                            ? calculateLegalDeadline(taskForm.noticeDateJalali, Number(days), { excludeNoticeAndActionDay: true })
                            : null;
                        setTaskForm({
                          ...taskForm,
                          daysAllowed: days,
                          dueDateJalali: calc ? toPersianDigits(calc.finalDueJalali) : taskForm.dueDateJalali
                        });
                      }}
                    />
                  </Field>
                  {liveCalc && liveCalc.shiftedDays > 0 && (
                    <div className="form-warning">
                      <AlertCircle size={16} />
                      <span>
                        <b>اعمال ماده ۴۴۴ ق.آ.د.م:</b> روز آخر ({toPersianDigits(liveCalc.rawDueJalali)}) مصادف با تعطیل رسمی (
                        {liveCalc.shiftReasons.map((r) => r.reason).join('، ')}) بود و خودکار به اولین روز کاری بعد (
                        <b>{toPersianDigits(liveCalc.finalDueJalali)}</b>) منتقل شد.
                      </span>
                    </div>
                  )}
                </>
              );
            })()}

            <Field
              label={taskForm.taskType === 'جلسه' ? 'تاریخ جلسه (شمسی) *' : 'تاریخ موعد / پایان مهلت (شمسی)'}
              hint="می‌توانی تاریخ را تایپ کنی یا از تقویم شمسی انتخاب نمایی."
            >
              <JalaliDateInput
                required={taskForm.taskType === 'جلسه'}
                quickOffsets
                value={taskForm.dueDateJalali}
                onChange={(v) => setTaskForm({ ...taskForm, dueDateJalali: v })}
              />
            </Field>

            {taskForm.taskType === 'جلسه' && (
              <>
                <Field label="نوع جلسه">
                  <select
                    value={taskForm.sessionKind || 'جلسه اول'}
                    onChange={(e) => setTaskForm({ ...taskForm, sessionKind: e.target.value })}
                  >
                    {['جلسه اول', 'ادامه رسیدگی', 'اخذ آخرین دفاع', 'جلسه کارشناسی', 'جلسه سازش', 'سایر'].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </Field>
                <Field label="ساعت جلسه *">
                  <input
                    required
                    type="time"
                    value={taskForm.sessionTime || ''}
                    onChange={(e) => setTaskForm({ ...taskForm, sessionTime: e.target.value })}
                  />
                </Field>
              </>
            )}

            <Field label="مسئول پیگیری (تیم وکالت)">
              <input
                list="tokan-co-counsels"
                value={taskForm.assignee || ''}
                onChange={(e) => setTaskForm({ ...taskForm, assignee: e.target.value })}
                placeholder="خالی = خودم · یا نام وکیل همکار"
              />
              <datalist id="tokan-co-counsels">
                {splitPartyNames(cases.find((c) => c.id === taskForm.caseId)?.coCounselName || '').map((cc) => (
                  <option key={cc} value={cc} />
                ))}
              </datalist>
            </Field>
            <Field label="اولویت">
              <select value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}>
                {PRIORITIES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>

            <Field label="مبنای قانونی / توضیح منبع">
              <textarea
                rows="2"
                value={taskForm.statutoryBasis}
                onChange={(e) => setTaskForm({ ...taskForm, statutoryBasis: e.target.value })}
                placeholder="ماده قانونی، شماره ابلاغیه یا توضیحات تکمیلی…"
              />
            </Field>

            {taskForm.taskType === 'مهلت قانونی' && (
              <label className="check-field">
                <input
                  type="checkbox"
                  checked={Boolean(taskForm.deadlineVerified)}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, isLegalDeadline: e.target.checked, deadlineVerified: e.target.checked })
                  }
                />
                <span>تاریخ پایان مهلت پس از بررسی ابلاغیه و مقررات توسط وکیل تأیید شده است.</span>
              </label>
            )}

            <div className="form-warning">
              <CircleHelp size={16} />
              محاسبه تقویمی جایگزین بررسی تعطیلات رسمی و مقررات خاص آیین دادرسی نیست؛ موعد نهایی را تطبیق بده.
            </div>
            <div className="form-actions">
              <button type="button" className="button button-ghost" onClick={() => setTaskModalOpen(false)}>
                انصراف
              </button>
              <button type="submit" className="button button-primary" disabled={busy}>
                {busy ? <span className="spinner" /> : <Check size={17} />} {editingTask ? 'ذخیره تغییرات' : 'ثبت اقدام'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Event Modal */}
      {eventModalOpen && (
        <Modal
          elevated
          title="ثبت رویداد / ابلاغیه جدید"
          subtitle="رویداد به پرونده متصل می‌شود و چک‌لیست پیشنهادی اقدامات مرتبط نمایش داده خواهد شد."
          onClose={() => setEventModalOpen(false)}
        >
          <form onSubmit={submitEvent} className="form-grid single-column">
            <Field label="نوع رویداد">
              <select value={eventForm.type} onChange={(e) => setEventForm({ ...eventForm, type: e.target.value })}>
                {EVENT_TYPES.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="عنوان / شرح کوتاه رویداد *">
              <input
                value={eventForm.title}
                onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                placeholder="مثلاً: ابلاغ نظریه کارشناس رسمی"
                required
              />
            </Field>
            <Field label="تاریخ رویداد (شمسی) *">
              <JalaliDateInput
                required
                value={eventForm.occurredOnJalali}
                onChange={(v) => setEventForm({ ...eventForm, occurredOnJalali: v })}
              />
            </Field>
            <Field label="توضیحات و نکات ابلاغیه">
              <textarea
                rows="3"
                value={eventForm.description}
                onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                placeholder="شماره ابلاغیه، مفاد مهم و نکات کلیدی…"
              />
            </Field>
            <div className="form-warning">
              <Sparkles size={16} />
              پس از ثبت، چک‌لیست اقدامات قابل بررسی برای این نوع رویداد نمایش داده می‌شود.
            </div>
            <div className="form-actions">
              <button type="button" className="button button-ghost" onClick={() => setEventModalOpen(false)}>
                انصراف
              </button>
              <button type="submit" className="button button-primary" disabled={busy}>
                {busy ? <span className="spinner" /> : <FilePlus2 size={17} />} ثبت رویداد
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Quick Transaction Modal */}
      {quickTxModalOpen && (
        <Modal elevated title={quickTxForm.type} subtitle={selectedCase?.title} onClose={() => setQuickTxModalOpen(false)}>
          <form className="form-grid single-column" onSubmit={submitQuickTx}>
            <Field label="نوع تراکنش">
              <select value={quickTxForm.type} onChange={(e) => setQuickTxForm({ ...quickTxForm, type: e.target.value })}>
                {TRANSACTION_TYPES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="شرح تراکنش *">
              <input
                required
                value={quickTxForm.title}
                onChange={(e) => setQuickTxForm({ ...quickTxForm, title: e.target.value })}
                placeholder="مثلاً: دریافت پیش‌پرداخت / پرداخت هزینه کارشناسی"
              />
            </Field>
            <Field label="مبلغ (تومان) *">
              <MoneyInput
                required
                value={quickTxForm.amount}
                onChange={(v) => setQuickTxForm({ ...quickTxForm, amount: v })}
              />
            </Field>
            <Field label="تاریخ تراکنش (شمسی) *">
              <JalaliDateInput
                required
                value={quickTxForm.dateJalali}
                onChange={(v) => setQuickTxForm({ ...quickTxForm, dateJalali: v })}
              />
            </Field>
            {quickTxForm.type === 'قسط توافقی / موعد پرداخت' && (
              <Field label="سررسید قسط (شمسی) *">
                <JalaliDateInput
                  required
                  quickOffsets
                  value={quickTxForm.dueDateJalali}
                  onChange={(v) => setQuickTxForm({ ...quickTxForm, dueDateJalali: v })}
                />
              </Field>
            )}
            <Field label="توضیحات">
              <textarea rows="2" value={quickTxForm.note} onChange={(e) => setQuickTxForm({ ...quickTxForm, note: e.target.value })} />
            </Field>
            <div className="form-actions">
              <button type="button" className="button button-ghost" onClick={() => setQuickTxModalOpen(false)}>
                انصراف
              </button>
              <button type="submit" className="button button-primary" disabled={busy}>
                {busy ? <span className="spinner" /> : <Check size={16} />} ثبت تراکنش
              </button>
            </div>
          </form>
        </Modal>
      )}

      {contractModalCase && (
        <ContractModal
          open={Boolean(contractModalCase)}
          caseItem={contractModalCase}
          transactions={transactions}
          onClose={() => setContractModalCase(null)}
          onSaveContract={saveFeeContract}
        />
      )}

      {hearingPrompt && (
        <HearingOutcomeModal
          open={Boolean(hearingPrompt)}
          task={hearingPrompt.task}
          caseItem={hearingPrompt.caseItem}
          onClose={() => setHearingPrompt(null)}
          onSaveOutcome={handleSaveHearingOutcome}
        />
      )}

      {wonWorkflowCase && (
        <CaseWonWorkflowModal
          open={Boolean(wonWorkflowCase)}
          caseItem={wonWorkflowCase}
          existingTasks={tasks}
          onClose={() => setWonWorkflowCase(null)}
          onCreateExecutionTask={handleCreateExecutionTask}
          onConvertSuccessFee={handleConvertSuccessFee}
        />
      )}

      {linkModalCase && (
        <LinkCaseModal
          open={Boolean(linkModalCase)}
          sourceCase={linkModalCase}
          allCases={cases}
          existingLinkedIds={[
            ...(Array.isArray(linkModalCase.relatedLinks)
              ? linkModalCase.relatedLinks.map((x) => (typeof x === 'string' ? x : x.caseId))
              : [])
          ]}
          onClose={() => setLinkModalCase(null)}
          onLinkCase={handleLinkCases}
        />
      )}

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        cases={cases}
        tasks={tasks}
        clients={clientsIndex}
        onOpenCase={(id) => setSelectedCaseId(id)}
        onNavigate={(page) => setActivePage(page)}
        onCreateCase={openCreateCase}
        onOpenAdliranImport={() => openAdliranModal(null)}
      />

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm}
        onCancel={confirmState.onCancel}
      />

      <Toast toast={toast} />
    </div>
  );
}
