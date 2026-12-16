import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  FilePlus2,
  Users,
  HelpCircle,
  LogOut,
  Download,
  Pencil,
  RefreshCw,
  HardDrive,
  Laptop,
  Sun,
  Moon,
  UserCheck,
  ShieldCheck,
  User as UserIcon,
  Globe,
  Play,
  Trash2,
  Search,
  CalendarPlus,
  KeyRound,
  X,
  Smartphone,
  AlertCircle,
} from 'lucide-react';
import type { MonthlyReturnData, SavedMRPair, SchoolProfile } from '../types/mr';
import {
  downloadDrivePdfBlob,
  fetchEditableMRFromDrive,
  trashSavedMRFiles,
} from '../lib/googleDrive';
import { reconnectGoogleDrive } from '../lib/firebase';
import { clearLocalDraft, getLocalDraft } from '../lib/db';
import {
  createNewMRFromProfile,
  rolloverMRToNextMonth,
  TAMIL_MONTHS,
} from '../data/mrDefaults';
import { useTypingLang, useUiLang, type ThemeMode } from '../lib/usageAndTheme';
import { TeacherDetailsModal } from '../components/TeacherDetailsModal';
import { HelpGuideModal } from '../components/HelpGuideModal';
import { BackgroundIllustrations } from '../components/BackgroundIllustrations';
import { NetworkStatusBadge } from '../components/NetworkStatusBadge';
import { TamilPhoneticInput } from '../components/TamilPhoneticInput';

interface DashboardPageProps {
  user: User;
  profile: SchoolProfile;
  theme: ThemeMode;
  savedReturns: SavedMRPair[];
  loadingDrive: boolean;
  driveError: string | null;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  onRefreshDrive: () => Promise<unknown>;
  onToggleTheme: (next: ThemeMode) => void;
  onSaveProfile: (updated: SchoolProfile) => Promise<void>;
  onOpenWizard: (data: MonthlyReturnData) => void;
  onOpenProfile: () => void;
  onSignOut: () => Promise<void>;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  user,
  profile,
  theme,
  savedReturns,
  loadingDrive,
  driveError,
  isAdmin,
  onOpenAdmin,
  onRefreshDrive,
  onToggleTheme,
  onSaveProfile,
  onOpenWizard,
  onOpenProfile,
  onSignOut,
}) => {
  const [uiLang, setUiLang] = useUiLang();
  const [typingLang, setTypingLang] = useTypingLang();
  const [localDraft, setLocalDraft] = useState<MonthlyReturnData | null>(null);
  const hasLocalDraft = Boolean(
    localDraft && localDraft.podhu && localDraft.kudikanakku && localDraft.studentAttendance
  );
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showDraftChoiceModal, setShowDraftChoiceModal] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [mrFilter, setMrFilter] = useState('');
  const [reconnectingDrive, setReconnectingDrive] = useState(false);
  const [loadingFileId, setLoadingFileId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'error' | 'info' } | null>(null);
  const [showInstallHelpModal, setShowInstallHelpModal] = useState(false);
  const [isStandalone] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(display-mode: standalone)').matches
  );
  const [installPrompt, setInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);

  const showToast = (message: string, type: 'error' | 'info' = 'error') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmAction && !confirmBusy) setConfirmAction(null);
      else if (showDraftChoiceModal) setShowDraftChoiceModal(false);
      else if (showInstallHelpModal) setShowInstallHelpModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmAction, confirmBusy, showDraftChoiceModal, showInstallHelpModal]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    getLocalDraft().then((draft) => {
      if (draft && draft.podhu && draft.kudikanakku && draft.studentAttendance) {
        setLocalDraft(draft);
      } else {
        setLocalDraft(null);
      }
    });
  }, []);

  const handleCreateNewMR = async () => {
    const existingDraft = await getLocalDraft();
    if (
      existingDraft &&
      existingDraft.podhu &&
      existingDraft.kudikanakku &&
      existingDraft.studentAttendance
    ) {
      setLocalDraft(existingDraft);
      setShowDraftChoiceModal(true);
      return;
    }
    onOpenWizard(createNewMRFromProfile(profile));
  };

  const handleStartFreshMR = async () => {
    await clearLocalDraft();
    setLocalDraft(null);
    setShowDraftChoiceModal(false);
    onOpenWizard(createNewMRFromProfile(profile));
  };

  const handleNextMonthFromDrive = async (item: SavedMRPair) => {
    if (!item.jsonFileId) return;
    setLoadingFileId(item.jsonFileId);
    try {
      const prevData = await fetchEditableMRFromDrive(item.jsonFileId);
      const nextMonthData = rolloverMRToNextMonth(prevData);
      onOpenWizard(nextMonthData);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to prepare next month MR from Drive.');
    } finally {
      setLoadingFileId(null);
    }
  };

  const handleReconnectDrive = async () => {
    setReconnectingDrive(true);
    try {
      await reconnectGoogleDrive();
      await onRefreshDrive();
      showToast(
        uiLang === 'ta' ? 'Google Drive மீண்டும் இணைக்கப்பட்டது.' : 'Google Drive reconnected.',
        'info'
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not reconnect Google Drive.');
    } finally {
      setReconnectingDrive(false);
    }
  };

  const handleInstallApp = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
      return;
    }
    setShowInstallHelpModal(true);
  };

  const handleTrashDriveReturn = (item: SavedMRPair) => {
    setConfirmAction({
      title: uiLang === 'ta' ? 'Google Drive Trash-க்கு நகர்த்தவா?' : 'Move Return to Google Drive Trash?',
      message:
        uiLang === 'ta'
          ? `${item.month} ${item.year} அறிக்கை (PDF & JSON தரவு) உங்கள் Google Drive-ல் உள்ள Trash கோப்புறைக்கு நகர்த்தப்படும்.`
          : `Move ${item.month} ${item.year} return (PDF & data) to Google Drive Trash?`,
      confirmLabel: uiLang === 'ta' ? 'Trash-க்கு நகர்த்து' : 'Move to Trash',
      onConfirm: async () => {
        const lockId = item.jsonFileId || item.pdfFileId || item.key;
        setLoadingFileId(lockId);
        try {
          await trashSavedMRFiles(item.pdfFileId, item.jsonFileId);
          await onRefreshDrive();
          showToast(
            uiLang === 'ta'
              ? `${item.month} ${item.year} Trash-க்கு நகர்த்தப்பட்டது.`
              : `Moved ${item.month} ${item.year} to Google Drive Trash.`,
            'info'
          );
        } catch (err: unknown) {
          showToast(err instanceof Error ? err.message : 'Failed to remove MR from Google Drive.');
        } finally {
          setLoadingFileId(null);
        }
      },
    });
  };

  const filteredSavedReturns = savedReturns.filter((item) => {
    const q = mrFilter.trim().toLowerCase();
    if (!q) return true;
    return [item.month, item.year, item.displayName]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q));
  });

  const handleEditFromDrive = async (item: SavedMRPair) => {
    if (!item.jsonFileId) return;
    setLoadingFileId(item.jsonFileId);
    try {
      const data = await fetchEditableMRFromDrive(item.jsonFileId);
      onOpenWizard(data);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load editable MR from Drive.');
    } finally {
      setLoadingFileId(null);
    }
  };

  const handleDownloadPdf = async (item: SavedMRPair) => {
    if (!item.pdfFileId) return;
    setLoadingFileId(item.pdfFileId);
    try {
      await downloadDrivePdfBlob(
        item.pdfFileId,
        item.pdfFileName || `MR_${item.month}_${item.year}.pdf`
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to download PDF from Drive.');
    } finally {
      setLoadingFileId(null);
    }
  };

  const handleDeleteLocalDraft = () => {
    setConfirmAction({
      title: uiLang === 'ta' ? 'உள்ளூர் வரைவை நீக்கவா?' : 'Delete Local Draft?',
      message:
        uiLang === 'ta'
          ? 'நிலுவையில் உள்ள இந்த உள்ளூர் வரைவை இந்த சாதனத்திலிருந்து நிரந்தரமாக நீக்கவா? (Google Drive-ல் சேமித்த கோப்புகள் பாதிக்கப்படாது.)'
          : 'Delete this in-progress local draft from your device? (Saved Google Drive files are not affected.)',
      confirmLabel: uiLang === 'ta' ? 'நீக்கு' : 'Delete Draft',
      onConfirm: async () => {
        await clearLocalDraft();
        setLocalDraft(null);
      },
    });
  };

  const displayName = profile.ownerName || user.displayName || 'Teacher';
  const displayDesignation = profile.ownerDesignation || 'ஆசிரியர்';
  const displaySchool = profile.schoolName || (uiLang === 'ta' ? 'பள்ளி அமைக்கப்படவில்லை' : 'School not set');
  const avatarSrc = profile.ownerPhotoDataUrl || user.photoURL || '';
  const initials = displayName.slice(0, 1).toUpperCase();

  return (
    <div className="relative flex min-h-screen flex-col bg-softblue dark:bg-slate-950">
      <BackgroundIllustrations />

      {/* Consistent Top Header (same width & structure as Admin View) */}
      <header className="relative z-10 border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-softblue dark:bg-slate-800">
              <svg className="h-5 w-5" viewBox="0 0 48 48" fill="none">
                <path
                  d="M8 12C8 10.3431 9.34315 9 11 9H21C22.6569 9 24 10.3431 24 12V37C24 35.3431 22.6569 34 21 34H11C9.34315 34 8 35.3431 8 37V12Z"
                  className="stroke-teal"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d="M40 12C40 10.3431 38.6569 9 37 9H27C25.3431 9 24 10.3431 24 12V37C24 35.3431 25.3431 34 27 34H37C38.6569 34 40 35.3431 40 37V12Z"
                  className="stroke-teal"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <span className="text-lg font-bold text-slate-900 dark:text-white">Lumetaro</span>
          </div>

          <div className="flex items-center gap-2.5">
            <NetworkStatusBadge lang={uiLang} />
            {!isStandalone && (
              <button
                type="button"
                onClick={handleInstallApp}
                title={uiLang === 'ta' ? 'செயலியாக நிறுவு' : 'Install Lumetaro App'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal/40 bg-teal/10 px-3 py-1.5 text-xs font-semibold text-teal hover:bg-teal hover:text-white transition"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {uiLang === 'ta' ? 'நிறுவு' : 'Install App'}
                </span>
              </button>
            )}
            {isAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal/30 bg-softblue px-3 py-1.5 text-xs font-semibold text-teal hover:bg-teal hover:text-white transition dark:bg-slate-800"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Portal
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleTheme(theme === 'dark' ? 'light' : 'dark')}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="rounded-xl border border-slate-200 bg-white p-2 text-navy hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-teal" />
              )}
            </button>

            {/* Top Profile Icon -> Direct shortcut to Profile & Settings */}
            <button
              type="button"
              onClick={onOpenProfile}
              title={uiLang === 'ta' ? 'சுயவிவரம் & அமைப்புகள்' : 'Profile & Settings'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-navy transition hover:border-teal hover:bg-softblue/60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={displayName}
                  className="h-7 w-7 rounded-full object-cover"
                />
              ) : (
                <UserIcon className="h-4 w-4 text-teal" />
              )}
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-navy dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              {uiLang === 'ta' ? 'வெளியேறு' : 'Sign Out'}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 space-y-6 px-6 py-6">
        {/* Welcome Hero Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal/20 bg-gradient-to-r from-white/95 via-white/95 to-softblue/80 px-6 py-4 shadow-sm backdrop-blur dark:border-slate-800 dark:from-slate-900/95 dark:via-slate-900/95 dark:to-slate-800/80">
          <div>
            <p className="text-xs font-semibold text-teal font-tamil">
              {uiLang === 'ta' ? `வணக்கம், ${displayName}` : `Welcome back, ${displayName}`}
            </p>
            <h1 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 font-tamil dark:text-white sm:text-xl">
              மாதாந்திர அறிக்கை படிவம் / Monthly Returns (MR) Form
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-teal/25 bg-softblue px-3 py-1 font-semibold text-teal font-tamil dark:bg-slate-800">
              {TAMIL_MONTHS[new Date().getMonth()]} {new Date().getFullYear()}
            </span>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-700 font-tamil dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {uiLang === 'ta'
                ? `${profile.teachers.length} ஆசிரியர்கள் • ${savedReturns.length} அறிக்கைகள்`
                : `${profile.teachers.length} Teachers • ${savedReturns.length} Saved MRs`}
            </span>
          </div>
        </div>

        {/* Top Row: Left = Create New MR & Manage Teacher Details | Right = Teacher Profile Tile */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
            <button
              type="button"
              onClick={handleCreateNewMR}
              className="group relative flex flex-col items-start justify-between overflow-hidden rounded-2xl border border-teal/30 border-t-4 border-t-teal bg-white/95 p-5 text-left shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-teal hover:shadow-md dark:border-slate-800 dark:border-t-teal dark:bg-slate-900/95 dark:hover:border-teal"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal text-white shadow-sm">
                <FilePlus2 className="h-5 w-5" />
              </div>
              <div className="mt-4">
                <h2 className="text-base font-bold text-slate-900 font-tamil dark:text-white">
                  {uiLang === 'ta'
                    ? '+ புதிய மாதாந்திர அறிக்கை'
                    : '+ Create New MR'}
                </h2>
                <p className="mt-1 text-xs text-slate-700 font-tamil dark:text-slate-300">
                  {uiLang === 'ta'
                    ? hasLocalDraft
                      ? 'சேமிக்கப்படாத வரைவைத் தொடரவும் அல்லது புதிய படிவத்தை உருவாக்கவும்.'
                      : 'உங்கள் பள்ளி மற்றும் ஆசிரியர் விவரங்களுடன் புதிய படிவத்தைத் தொடங்கவும்.'
                    : hasLocalDraft
                    ? 'Resume your unsaved local draft or start a new Monthly Return.'
                    : 'Start a fresh MR form prefilled with your saved school & teacher details.'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setShowTeacherModal(true)}
              className="group relative flex flex-col items-start justify-between overflow-hidden rounded-2xl border border-slate-200 border-t-4 border-t-teal/60 bg-white/95 p-5 text-left shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-teal hover:shadow-md dark:border-slate-800 dark:border-t-teal/60 dark:bg-slate-900/95 dark:hover:border-teal"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-softblue text-teal dark:bg-slate-800">
                <Users className="h-5 w-5" />
              </div>
              <div className="mt-4">
                <h2 className="text-base font-bold text-slate-900 font-tamil dark:text-white">
                  {uiLang === 'ta'
                    ? 'ஆசிரியர் விவரங்கள்'
                    : 'Manage Teachers Details'}
                </h2>
                <p className="mt-1 text-xs text-slate-700 font-tamil dark:text-slate-300">
                  {uiLang === 'ta'
                    ? `பள்ளி விவரம் & ${profile.teachers.length} ஆசிரியர் விவரங்களைச் சேர்க்க / திருத்த.`
                    : `Add or update school info & ${profile.teachers.length} prefilled teacher(s).`}
                </p>
              </div>
            </button>
          </div>

          {/* Right: Small Teacher Profile Tile */}
          <button
            type="button"
            onClick={onOpenProfile}
            className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 border-t-4 border-t-navy/60 bg-white/95 p-5 text-center shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-teal hover:shadow-md lg:col-span-4 dark:border-slate-800 dark:border-t-teal/50 dark:bg-slate-900/95 dark:hover:border-teal"
          >
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={displayName}
                className="h-16 w-16 rounded-full border-2 border-teal/40 object-cover shadow-sm"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-teal/30 bg-softblue text-xl font-bold text-teal dark:bg-slate-800">
                {initials}
              </div>
            )}
            <h3 className="mt-3 text-sm font-bold text-slate-900 font-tamil dark:text-white">
              {displayName}
            </h3>
            <p className="mt-0.5 text-xs font-semibold text-teal font-tamil">{displaySchool}</p>
            <span className="mt-1.5 inline-block rounded-full bg-softblue px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {displayDesignation}
            </span>
          </button>
        </div>

        {/* Bottom Section: Left = Teachers List (4 cols) | Right = Previous MRs (8 cols) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="flex flex-col rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-sm backdrop-blur lg:col-span-4 dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-teal" />
                <h3 className="text-sm font-bold text-slate-900 font-tamil dark:text-white">
                  {uiLang === 'ta' ? 'ஆசிரியர்கள் பட்டியல்' : 'Teachers List'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTeacherModal(true)}
                className="text-xs font-semibold text-teal hover:underline"
              >
                {uiLang === 'ta' ? 'திருத்து' : 'Edit'}
              </button>
            </div>

            {profile.teachers.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                <p className="text-xs text-slate-700 font-tamil dark:text-slate-400">
                  {uiLang === 'ta'
                    ? 'ஆசிரியர்கள் இன்னும் சேர்க்கப்படவில்லை.'
                    : 'No teachers prefilled yet.'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowTeacherModal(true)}
                  className="mt-3 rounded-lg border border-teal/30 bg-softblue px-3 py-1.5 text-xs font-semibold text-teal hover:bg-teal hover:text-white dark:bg-slate-800"
                >
                  {uiLang === 'ta' ? '+ ஆசிரியர் சேர்க்க' : '+ Add Teachers'}
                </button>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {profile.teachers.map((teacher, idx) => (
                  <li key={teacher.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900 font-tamil dark:text-slate-100">
                        {idx + 1}. {teacher.name || (uiLang === 'ta' ? 'பெயர் இல்லை' : 'Unnamed Teacher')}
                      </p>
                      <p className="truncate text-[11px] text-slate-700 font-tamil dark:text-slate-400">
                        {teacher.designation || 'ஆசிரியர்'}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-sm backdrop-blur lg:col-span-8 dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <HardDrive className="h-4 w-4 text-teal" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-tamil dark:text-white">
                    {uiLang === 'ta'
                      ? 'முன்பு சேமிக்கப்பட்ட மாதாந்திர அறிக்கைகள்'
                      : 'Previously Saved MR Returns'}
                  </h3>
                  <p className="text-[11px] text-slate-700 dark:text-slate-400">
                    Google Drive:{' '}
                    <code className="rounded bg-softblue px-1.5 py-0.5 text-[10px] font-semibold text-navy dark:bg-slate-800 dark:text-slate-200">
                      Lumetaro - MR forms
                    </code>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {savedReturns.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <div className="relative w-44 sm:w-52">
                      <TamilPhoneticInput
                        value={mrFilter}
                        onChange={setMrFilter}
                        placeholder={
                          uiLang === 'ta'
                            ? 'மாதம் / ஆண்டு தேடு...'
                            : 'Search month (Tamil/ABC)...'
                        }
                        className="!py-1.5 !pl-3 !pr-2.5 !text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setTypingLang(typingLang === 'ta' ? 'en' : 'ta')}
                      title={
                        uiLang === 'ta'
                          ? 'தேடல் தட்டச்சு மொழியை மாற்று (தமிழ் / ABC)'
                          : 'Switch search typing mode (Tamil / ABC)'
                      }
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        typingLang === 'ta'
                          ? 'border-teal bg-teal/10 text-teal'
                          : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <Search className="h-3 w-3" />
                      {typingLang === 'ta' ? 'தமிழ்' : 'ABC'}
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={onRefreshDrive}
                  disabled={loadingDrive}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingDrive ? 'animate-spin' : ''}`} />
                  {loadingDrive
                    ? uiLang === 'ta'
                      ? 'இணைக்கிறது...'
                      : 'Syncing...'
                    : uiLang === 'ta'
                    ? 'புதுப்பி'
                    : 'Refresh'}
                </button>
              </div>
            </div>

            {driveError && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                <span>{driveError}</span>
                <button
                  type="button"
                  onClick={handleReconnectDrive}
                  disabled={reconnectingDrive}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal/90 disabled:opacity-60"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {reconnectingDrive
                    ? uiLang === 'ta'
                      ? 'இணைக்கிறது...'
                      : 'Reconnecting...'
                    : uiLang === 'ta'
                    ? 'Google Drive மீண்டும் இணை'
                    : 'Reconnect Google Drive'}
                </button>
              </div>
            )}

            {!loadingDrive && savedReturns.length === 0 && !hasLocalDraft && !driveError ? (
              <div className="py-10 text-center text-xs text-slate-700 font-tamil dark:text-slate-400">
                {uiLang === 'ta'
                  ? 'Lumetaro - MR forms கோப்புறையில் சேமிக்கப்பட்ட அறிக்கைகள் இன்னும் இல்லை.'
                  : 'No saved MR returns found in Lumetaro - MR forms yet.'}
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-700 dark:border-slate-800 dark:text-slate-300">
                      <th className="py-2.5 pr-4">{uiLang === 'ta' ? 'மாதம் & ஆண்டு' : 'Return Period'}</th>
                      <th className="py-2.5 pr-4">{uiLang === 'ta' ? 'நிலை' : 'Status'}</th>
                      <th className="py-2.5 pr-4">{uiLang === 'ta' ? 'சேமித்த தேதி' : 'Last Saved'}</th>
                      <th className="py-2.5 text-right">{uiLang === 'ta' ? 'செயல்கள்' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loadingDrive && savedReturns.length === 0 && (
                      <>
                        {[0, 1, 2].map((sk) => (
                          <tr key={`skeleton-${sk}`} className="animate-pulse">
                            <td className="py-3.5 pr-4">
                              <div className="h-3.5 w-28 rounded bg-slate-200 dark:bg-slate-700" />
                              <div className="mt-1.5 h-2.5 w-40 rounded bg-slate-100 dark:bg-slate-800" />
                            </td>
                            <td className="py-3.5 pr-4">
                              <div className="h-4 w-16 rounded-full bg-slate-200 dark:bg-slate-700" />
                            </td>
                            <td className="py-3.5 pr-4">
                              <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-700" />
                            </td>
                            <td className="py-3.5 text-right">
                              <div className="ml-auto h-6 w-36 rounded-lg bg-slate-200 dark:bg-slate-700" />
                            </td>
                          </tr>
                        ))}
                      </>
                    )}
                    {hasLocalDraft && localDraft && (
                      <tr className="bg-amber-50/50 hover:bg-amber-50 dark:bg-amber-950/20 dark:hover:bg-amber-950/30">
                        <td className="py-3 pr-4 text-xs font-semibold text-slate-900 font-tamil dark:text-slate-100">
                          <div>
                            {localDraft.month} {localDraft.year}
                          </div>
                          <div className="text-[10px] font-normal text-slate-600 dark:text-slate-400">
                            {uiLang === 'ta' ? 'உள்ளூர் வரைவு (சாதனத்தில்)' : 'Local Draft (On this device)'}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                            {uiLang === 'ta' ? 'நிலுவையில்' : 'In Progress'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-[11px] text-slate-700 dark:text-slate-400">
                          {localDraft.updatedAt
                            ? new Date(localDraft.updatedAt).toLocaleDateString()
                            : '-'}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenWizard(localDraft)}
                              className="inline-flex items-center gap-1 rounded-lg bg-teal px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-teal/90"
                            >
                              <Play className="h-3 w-3" />
                              {uiLang === 'ta' ? 'தொடரவும்' : 'Continue'}
                            </button>
                            <button
                              type="button"
                              onClick={handleDeleteLocalDraft}
                              title={uiLang === 'ta' ? 'வரைவை நீக்கு' : 'Delete Draft'}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
                            >
                              <Trash2 className="h-3 w-3" />
                              {uiLang === 'ta' ? 'நீக்கு' : 'Delete'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                    {filteredSavedReturns.map((item) => (
                      <tr
                        key={item.key}
                        className="hover:bg-softblue/40 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-3 pr-4 text-xs font-semibold text-slate-900 font-tamil dark:text-slate-100">
                          <div>
                            {item.month} {item.year}
                          </div>
                          {item.displayName && (
                            <div className="text-[10px] font-normal text-slate-600 dark:text-slate-400">
                              {item.displayName}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200">
                            {uiLang === 'ta' ? 'முடிந்தது' : 'Completed'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-[11px] text-slate-700 dark:text-slate-400">
                          {new Date(item.modifiedTime).toLocaleDateString()}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {item.pdfFileId && (
                              <button
                                type="button"
                                onClick={() => handleDownloadPdf(item)}
                                disabled={loadingFileId === item.pdfFileId}
                                className="inline-flex items-center gap-1 rounded-lg border border-teal/30 bg-softblue px-2.5 py-1 text-[11px] font-semibold text-teal transition hover:bg-teal hover:text-white disabled:opacity-50 dark:border-teal/40 dark:bg-slate-800"
                              >
                                <Download className="h-3 w-3" />
                                PDF
                              </button>
                            )}
                            {item.jsonFileId && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleEditFromDrive(item)}
                                  disabled={loadingFileId === item.jsonFileId}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-navy transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                                >
                                  <Pencil className="h-3 w-3" />
                                  {uiLang === 'ta' ? 'திருத்து' : 'Edit'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleNextMonthFromDrive(item)}
                                  disabled={loadingFileId === item.jsonFileId}
                                  title={
                                    uiLang === 'ta'
                                      ? 'இந்த மாத இறுதி எண்ணிக்கையுடன் அடுத்த மாத படிவத்தைத் தொடங்கு'
                                      : 'Carry forward closing roll to start next month MR'
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-teal/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal transition hover:bg-teal hover:text-white disabled:opacity-50 dark:border-teal/40 dark:bg-slate-800"
                                >
                                  <CalendarPlus className="h-3 w-3" />
                                  {uiLang === 'ta' ? 'அடுத்த மாதம்' : 'Next Month'}
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => handleTrashDriveReturn(item)}
                              disabled={
                                loadingFileId === (item.jsonFileId || item.pdfFileId || item.key)
                              }
                              title={
                                uiLang === 'ta'
                                  ? 'Google Drive Trash-க்கு நகர்த்து'
                                  : 'Move to Google Drive Trash'
                              }
                              className="inline-flex items-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Equal-spaced 3-item Footer: Left = Local Drafts + Lang Switch | Middle = Single-Device Note | Right = Help */}
      <footer className="relative z-10 mt-auto border-t border-slate-200/80 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-900/85">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-3 px-6 py-3 md:grid-cols-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal/25 bg-softblue px-2.5 py-1 text-[11px] font-medium text-teal dark:border-teal/40 dark:bg-slate-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {uiLang === 'ta' ? 'உள்ளூர் வரைவு செயல்பாட்டில்' : 'Local Drafts Active'}
            </span>
            <button
              type="button"
              onClick={() => setUiLang(uiLang === 'ta' ? 'en' : 'ta')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Globe className="h-3 w-3 text-teal" />
              {uiLang === 'ta' ? 'English' : 'தமிழ்'}
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-center text-[10.5px] text-slate-700 font-tamil dark:text-slate-300">
            <Laptop className="h-3.5 w-3.5 shrink-0 text-teal" />
            <span className="md:whitespace-nowrap">
              {uiLang === 'ta'
                ? 'தடையற்ற ஆஃப்லைன் பயன்பாட்டிற்கு இதே சாதனத்தில் பூர்த்தி செய்து அச்சிடவும்.'
                : 'Complete and print your forms on this same device for seamless offline access.'}
            </span>
          </div>

          <div className="flex justify-start md:justify-end">
            <button
              type="button"
              onClick={() => setShowHelpModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50 font-tamil dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <HelpCircle className="h-4 w-4 text-teal" />
              {uiLang === 'ta' ? 'பயன்பாட்டு வழிமுறைகள்' : 'Instructions on How to Use'}
            </button>
          </div>
        </div>
      </footer>

      <TeacherDetailsModal
        open={showTeacherModal}
        initialProfile={profile}
        onClose={() => setShowTeacherModal(false)}
        onSave={onSaveProfile}
      />

      <HelpGuideModal
        open={showHelpModal}
        onClose={() => setShowHelpModal(false)}
        initialLang={uiLang}
      />

      {/* Resume Existing Draft vs Start Fresh Modal */}
      {showDraftChoiceModal && localDraft && (
        <div
          onClick={() => setShowDraftChoiceModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:border dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 font-tamil dark:text-white">
                {uiLang === 'ta'
                  ? 'நிலுவையில் உள்ள வரைவு உள்ளது'
                  : 'In-Progress Local Draft Found'}
              </h3>
              <button
                type="button"
                onClick={() => setShowDraftChoiceModal(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-700 font-tamil dark:text-slate-300">
              {uiLang === 'ta'
                ? `${localDraft.month} ${localDraft.year} மாதத்திற்கான பூர்த்தி செய்யப்படாத வரைவு உங்கள் சாதனத்தில் உள்ளது. அதைத் தொடர விரும்புகிறீர்களா அல்லது புதிதாகத் தொடங்கவா?`
                : `You have an unfinished local draft for ${localDraft.month} ${localDraft.year}. Would you like to resume it or discard it and start a brand-new MR?`}
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={handleStartFreshMR}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {uiLang === 'ta' ? 'புதிதாகத் தொடங்கு' : 'Start Brand New'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDraftChoiceModal(false);
                  onOpenWizard(localDraft);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal px-4 py-2 text-xs font-semibold text-white hover:bg-teal/90"
              >
                <Play className="h-3.5 w-3.5" />
                {uiLang === 'ta' ? 'வரைவைத் தொடரவும்' : 'Resume Draft'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Styled In-App Confirmation Modal (replaces browser window.confirm) */}
      {confirmAction && (
        <div
          onClick={() => !confirmBusy && setConfirmAction(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                  <Trash2 className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 font-tamil dark:text-white">
                  {confirmAction.title}
                </h3>
              </div>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmAction(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-700 font-tamil dark:text-slate-300">
              {confirmAction.message}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmAction(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {uiLang === 'ta' ? 'ரத்து செய்' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmAction.onConfirm();
                    setConfirmAction(null);
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {confirmBusy
                  ? uiLang === 'ta'
                    ? 'செயல்படுத்துகிறது...'
                    : 'Working...'
                  : confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Install App Help Modal (when browser requires manual install or on dev server) */}
      {showInstallHelpModal && (
        <div
          onClick={() => setShowInstallHelpModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-teal" />
                <h3 className="text-sm font-bold text-slate-900 font-tamil dark:text-white">
                  {uiLang === 'ta' ? 'Lumetaro செயலியாக நிறுவுக' : 'Install Lumetaro as an App'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallHelpModal(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-700 font-tamil dark:text-slate-300">
              {uiLang === 'ta'
                ? 'உங்கள் உலாவியின் முகவரிப் பட்டியில் (Address bar) உள்ள "Install" (⊕) ஐகானை அல்லது மெனு → "Install Lumetaro / Add to Home Screen" என்பதைத் தேர்வு செய்யவும். (HTTPS நேரடி இணையதளத்தில் தானியங்கி நிறுவல் பொத்தான் நேரடியாக வேலை செய்யும்.)'
                : 'Click the Install (⊕) icon in your Chrome/Edge address bar, or open the browser menu → "Install Lumetaro" / "Add to Home Screen". (One-click auto prompt activates on the live HTTPS site.)'}
            </p>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowInstallHelpModal(false)}
                className="rounded-xl bg-teal px-4 py-2 text-xs font-semibold text-white hover:bg-teal/90"
              >
                {uiLang === 'ta' ? 'சரி' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-Blocking Top-Right Toast Notification (replaces alert()) */}
      {toast && (
        <div
          className={`fixed right-5 top-5 z-50 flex max-w-sm items-start gap-2.5 rounded-xl border px-4 py-3 text-xs shadow-lg backdrop-blur ${
            toast.type === 'error'
              ? 'border-red-200 bg-red-50/95 text-red-800 dark:border-red-900 dark:bg-red-950/90 dark:text-red-200'
              : 'border-teal/30 bg-white/95 text-slate-800 dark:border-teal/40 dark:bg-slate-900/95 dark:text-slate-100'
          }`}
        >
          <AlertCircle
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              toast.type === 'error' ? 'text-red-600 dark:text-red-400' : 'text-teal'
            }`}
          />
          <span className="flex-1 font-tamil leading-relaxed">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
