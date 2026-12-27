import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  collection
} from 'firebase/firestore';
import {
  Heart,
  Users,
  BookOpen,
  Calendar,
  Clock,
  Check,
  Plus,
  Trash2,
  Edit3,
  Share2,
  Copy,
  Settings,
  Sparkles,
  MapPin,
  MessageCircle,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  Search,
  X,
  RefreshCw,
  Link2,
  Camera,
  Megaphone,
  query,
  orderBy
} from 'lucide-react';
import { PhotoGallerySection } from './PhotoGallerySection';
import { NoticeSection } from './NoticeSection';

// ============================================================================
// [사용자 발급 실제 Firebase 프로젝트 설정 - samsung-youth]
// ============================================================================
const USER_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBjAxvKZjvIsaNWnH6N4vcxl7_t3DBQo7w",
  authDomain: "samsung-youth.firebaseapp.com",
  projectId: "samsung-youth",
  storageBucket: "samsung-youth.firebasestorage.app",
  messagingSenderId: "863785898515",
  appId: "1:863785898515:web:3e11d0433bb5e6fd99e5e6",
  measurementId: "G-YBTVVXFV73"
};

// ============================================================================
// 안전한 Firebase 초기화 (USER_FIREBASE_CONFIG 최우선 연결 + 크래시 방지)
// ============================================================================
let firebaseApp = null;
let auth = null;
let db = null;

try {
  const existingApps = getApps();
  const matchedApp = existingApps.find(
    (a) => a.options?.projectId === USER_FIREBASE_CONFIG.projectId
  );
  if (matchedApp) {
    firebaseApp = matchedApp;
  } else if (existingApps.length === 0) {
    firebaseApp = initializeApp(USER_FIREBASE_CONFIG);
  } else {
    firebaseApp = initializeApp(USER_FIREBASE_CONFIG, 'samsung-youth-app');
  }
  db = getFirestore(firebaseApp);
  auth = getAuth(firebaseApp);
} catch (initError) {
  console.warn('Firebase 초기화 폴백(로컬 모드로 안전 전환):', initError);
  try {
    if (getApps().length > 0) {
      firebaseApp = getApp();
      db = getFirestore(firebaseApp);
      auth = getAuth(firebaseApp);
    }
  } catch (fallbackErr) {
    firebaseApp = null;
    auth = null;
    db = null;
  }
}

// ============================================================================
// 초기 기본 데이터 및 역할 배지 7가지 색상 테마
// ============================================================================
const DEFAULT_GROUPS = [];

const DEFAULT_ROLES = [];

const ROLE_COLOR_THEMES = [
  {
    id: 'indigo',
    label: '인디고',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    dotClass: 'bg-indigo-500'
  },
  {
    id: 'amber',
    label: '앰버',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500'
  },
  {
    id: 'emerald',
    label: '에메랄드',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500'
  },
  {
    id: 'rose',
    label: '로즈',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-500'
  },
  {
    id: 'violet',
    label: '바이올렛',
    badgeClass: 'bg-violet-100 text-violet-800 border-violet-200',
    dotClass: 'bg-violet-500'
  },
  {
    id: 'sky',
    label: '스카이',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-500'
  },
  {
    id: 'slate',
    label: '슬레이트',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-500'
  }
];

const DEFAULT_SETTINGS = {
  motto: '',
  verseText:
    '',
  verseRef: '',
  siteUrl: '',
  groups: DEFAULT_GROUPS,
  roles: DEFAULT_ROLES
};

const SAMPLE_MEMBERS = [];

const SAMPLE_SERMONS = [];

const SAMPLE_GATHERINGS = [];

const SAMPLE_PRAYERS = [];

// ============================================================================
// 유틸리티 함수: 후보 시간 슬롯 생성 & 안전한 클립보드 복사
// ============================================================================
function generateTimeSlots(startHour = 13, endHour = 21, intervalMinutes = 60) {
  const slots = [];
  const startTotal = Math.max(0, Math.min(23, Number(startHour))) * 60;
  const endTotal = Math.max(startTotal, Math.min(23, Number(endHour)) * 60);
  const step = Number(intervalMinutes) === 30 ? 30 : 60;

  for (let mins = startTotal; mins <= endTotal; mins += step) {
    const h = String(Math.floor(mins / 60)).padStart(2, '0');
    const m = String(mins % 60).padStart(2, '0');
    slots.push(`${h}:${m}`);
  }
  return slots;
}

function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    return true;
  } catch (e) {
    console.error('클립보드 복사 오류:', e);
    return false;
  }
}

// ============================================================================
// 메인 App 컴포넌트
// ============================================================================
export default function App() {
  // 탭 상태: home | sermons | gatherings | members | prayers
  const [activeTab, setActiveTab] = useState('home');

  // 실시간 DB 연결 상태: 'connecting' | 'live' | 'permission-denied' | 'local'
  const [dbStatus, setDbStatus] = useState(db ? 'connecting' : 'local');
  const [dbErrorHint, setDbErrorHint] = useState('');

  // 데이터 상태 (샘플 데이터를 초기값으로 두어 로딩 중에도 흰 화면 없이 즉시 표시)
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [members, setMembers] = useState(SAMPLE_MEMBERS);
  const [sermons, setSermons] = useState(SAMPLE_SERMONS);
  const [gatherings, setGatherings] = useState(SAMPLE_GATHERINGS);
  const [prayers, setPrayers] = useState(SAMPLE_PRAYERS);
  const [homeNotices, setHomeNotices] = useState([]);

  // 커스텀 토스트 & 커스텀 확인 모달 (iframe 내 window.confirm/alert 완전 대체)
  const [toast, setToast] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);

  // 1) 홈 표어·말씀 수정 모달 & 공유 URL 설정 모달
  const [isMottoModalOpen, setIsMottoModalOpen] = useState(false);
  const [mottoForm, setMottoForm] = useState({
    motto: DEFAULT_SETTINGS.motto,
    verseText: DEFAULT_SETTINGS.verseText,
    verseRef: DEFAULT_SETTINGS.verseRef
  });
  const [isUrlModalOpen, setIsUrlModalOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');

  // 2) 예배 나눔 모달 및 소감 댓글 상태
  const [isSermonModalOpen, setIsSermonModalOpen] = useState(false);
  const [editingSermon, setEditingSermon] = useState(null);
  const [sermonForm, setSermonForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    serviceType: '',
    title: '',
    scripture: '',
    preacher: '',
    summary: '',
    application: ''
  });
  const [expandedSermonIds, setExpandedSermonIds] = useState({ 'sermon-1': true });
  const [commentInputs, setCommentInputs] = useState({});

  // 3) 모임·투표 개설 모달 및 투표 참여 모달 상태
  const [isGatheringModalOpen, setIsGatheringModalOpen] = useState(false);
  const [editingGathering, setEditingGathering] = useState(null);
  const [gatheringForm, setGatheringForm] = useState({
    title: '',
    date: new Date().toISOString().slice(0, 10),
    location: '',
    description: '',
    startHour: 13,
    endHour: 21,
    intervalMinutes: 60
  });
  const [votingGathering, setVotingGathering] = useState(null);
  const [voteForm, setVoteForm] = useState({
    selectedMember: '',
    customName: '',
    status: 'attend', // attend | maybe | absent
    availableTimes: [],
    memo: ''
  });
  const [quickStartSlot, setQuickStartSlot] = useState('');
  const [expandedSlotMap, setExpandedSlotMap] = useState({});

  // 4) 청년부원 등록/수정 & 그룹·역할 관리 모달 상태
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [memberForm, setMemberForm] = useState({
    name: '',
    peerAge: '',
    group: '사랑셀',
    role: '부원',
    birthday: '',
    phone: '',
    intro: ''
  });
  const [memberSearch, setMemberSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('전체');
  const [roleFilter, setRoleFilter] = useState('전체');

  // 그룹·역할 실시간 관리 모달
  const [isGroupRoleModalOpen, setIsGroupRoleModalOpen] = useState(false);
  const [manageTab, setManageTab] = useState('groups'); // groups | roles
  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroupTarget, setEditingGroupTarget] = useState(null); // { oldName, newName }
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColor, setNewRoleColor] = useState('indigo');
  const [editingRoleTarget, setEditingRoleTarget] = useState(null); // { oldName, newName, color }
  const [isBatchUpdating, setIsBatchUpdating] = useState(false);

  // 5) 중보기도 모달 상태
  const [isPrayerModalOpen, setIsPrayerModalOpen] = useState(false);
  const [prayerForm, setPrayerForm] = useState({
    selectedMember: '',
    customName: '',
    isAnonymous: false,
    content: ''
  });

  // 토스트 알림 도우미
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // ==========================================================================
  // Firebase 백그라운드 익명 로그인 + 즉시 Firestore 실시간 구독 (Auth 대기 없음!)
  // ==========================================================================
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!db) {
      setDbStatus('local');
      return;
    }

    setDbStatus('connecting');
    setDbErrorHint('');

    // 백그라운드로 익명 인증 시도 (익명 로그인이 꺼져 있어도 실패 무시하고 Firestore 즉시 작동)
    if (auth) {
      signInAnonymously(auth).catch((authErr) => {
        console.info(
          '익명 인증 미설정 상태 (Firestore 테스트 모드로 계속 실시간 동기화합니다):',
          authErr?.code
        );
      });
    }

    const handleFirestoreError = (contextName, err) => {
      console.warn(`Firestore [${contextName}] 구독 오류:`, err);
      if (err?.code === 'permission-denied') {
        setDbStatus('permission-denied');
        setDbErrorHint(
          'Firebase 콘솔 → [빌드] → [Firestore Database]에서 데이터베이스를 [테스트 모드]로 생성하거나 규칙(Rules)에서 allow read, write: if true; 로 허용해 주세요.'
        );
      } else {
        setDbStatus('local');
        setDbErrorHint(err?.message || '네트워크 또는 데이터베이스 연결을 확인해주세요.');
      }
    };

    // 1) settings/general 실시간 구독
    let seededSettings = false;
    const settingsRef = doc(db, 'settings', 'general');
    const unsubSettings = onSnapshot(
      settingsRef,
      async (snap) => {
        setDbStatus('live');
        setDbErrorHint('');
        if (snap.exists()) {
          const data = snap.data();
          setSettings((prev) => ({
            ...prev,
            ...data,
            groups: Array.isArray(data.groups) ? data.groups : DEFAULT_GROUPS,
            roles:
              Array.isArray(data.roles) && data.roles.length > 0 ? data.roles : DEFAULT_ROLES
          }));
        } else if (!seededSettings) {
          seededSettings = true;
          try {
            await setDoc(settingsRef, DEFAULT_SETTINGS);
          } catch (e) {
            console.warn('초기 settings 시드 오류:', e);
          }
        }
      },
      (err) => handleFirestoreError('settings', err)
    );

    // 2) members 컬렉션 실시간 구독
    let seededMembers = false;
    const membersCol = collection(db, 'members');
    const unsubMembers = onSnapshot(
      membersCol,
      async (snap) => {
        setDbStatus('live');
        if (snap.empty && !seededMembers) {
          seededMembers = true;
          try {
            await Promise.all(
              SAMPLE_MEMBERS.map((m) => {
                const { id, ...rest } = m;
                return setDoc(doc(membersCol, id), rest);
              })
            );
          } catch (e) {
            console.warn('초기 members 시드 오류:', e);
          }
          return;
        }
        const list = snap.docs.map((d) => {
          const raw = d.data();
          return {
            id: d.id,
            ...raw,
            group: raw.group || raw.smallGroup || '미배정'
          };
        });
        list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ko'));
        setMembers(list);
      },
      (err) => handleFirestoreError('members', err)
    );

    // 3) sermons 컬렉션 실시간 구독
    let seededSermons = false;
    const sermonsCol = collection(db, 'sermons');
    const unsubSermons = onSnapshot(
      sermonsCol,
      async (snap) => {
        setDbStatus('live');
        if (snap.empty && !seededSermons) {
          seededSermons = true;
          try {
            await Promise.all(
              SAMPLE_SERMONS.map((s) => {
                const { id, ...rest } = s;
                return setDoc(doc(sermonsCol, id), rest);
              })
            );
          } catch (e) {
            console.warn('초기 sermons 시드 오류:', e);
          }
          return;
        }
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        setSermons(list);
      },
      (err) => handleFirestoreError('sermons', err)
    );

    // 4) gatherings 컬렉션 실시간 구독
    let seededGatherings = false;
    const gatheringsCol = collection(db, 'gatherings');
    const unsubGatherings = onSnapshot(
      gatheringsCol,
      async (snap) => {
        setDbStatus('live');
        if (snap.empty && !seededGatherings) {
          seededGatherings = true;
          try {
            await Promise.all(
              SAMPLE_GATHERINGS.map((g) => {
                const { id, ...rest } = g;
                return setDoc(doc(gatheringsCol, id), rest);
              })
            );
          } catch (e) {
            console.warn('초기 gatherings 시드 오류:', e);
          }
          return;
        }
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        setGatherings(list);
      },
      (err) => handleFirestoreError('gatherings', err)
    );

    // 5) prayers 컬렉션 실시간 구독
    let seededPrayers = false;
    const prayersCol = collection(db, 'prayers');
    const unsubPrayers = onSnapshot(
      prayersCol,
      async (snap) => {
        setDbStatus('live');
        if (snap.empty && !seededPrayers) {
          seededPrayers = true;
          try {
            await Promise.all(
              SAMPLE_PRAYERS.map((p) => {
                const { id, ...rest } = p;
                return setDoc(doc(prayersCol, id), rest);
              })
            );
          } catch (e) {
            console.warn('초기 prayers 시드 오류:', e);
          }
          return;
        }
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        setPrayers(list);
      },
      (err) => handleFirestoreError('prayers', err)
    );

    // 6) notices 컬렉션 실시간 구독 (홈 최근 공지사항 미리보기용)
    const noticesCol = collection(db, 'notices');
    const unsubNotices = onSnapshot(
      noticesCol,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => {
          const pinDiff = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
          if (pinDiff !== 0) return pinDiff;
          return (b.createdAt || 0) - (a.createdAt || 0);
        });
        setHomeNotices(list.slice(0, 3));
      },
      (err) => handleFirestoreError('notices', err)
    );

    return () => {
      unsubSettings();
      unsubMembers();
      unsubSermons();
      unsubGatherings();
      unsubPrayers();
      unsubNotices();
    };
  }, [retryKey]);

  const canWriteFirestore = db && dbStatus === 'live';

  // ==========================================================================
  // 파생 데이터 (소그룹, 역할, 생일자, 필터링 등)
  // ==========================================================================
  const managedGroups = useMemo(
    () => (Array.isArray(settings.groups) ? settings.groups : DEFAULT_GROUPS),
    [settings.groups]
  );

  const managedRoles = useMemo(
    () =>
      Array.isArray(settings.roles) && settings.roles.length > 0
        ? settings.roles
        : DEFAULT_ROLES,
    [settings.roles]
  );

  const memberSelectOptions = useMemo(
    () =>
      members.map((m) => ({
        id: m.id,
        label: `${m.name}${m.peerAge ? ` (${m.peerAge})` : ''}`,
        group: m.group || '미배정'
      })),
    [members]
  );

  const smallGroupFilterOptions = useMemo(() => {
    const list = [...managedGroups];
    const hasUnassigned = members.some((m) => !m.group || m.group === '미배정');
    if (hasUnassigned && !list.includes('미배정')) {
      list.push('미배정');
    }
    members.forEach((m) => {
      if (m.group && !list.includes(m.group)) {
        list.push(m.group);
      }
    });
    return ['전체', ...list];
  }, [managedGroups, members]);

  const roleFilterOptions = useMemo(() => {
    const names = managedRoles.map((r) => r.name);
    members.forEach((m) => {
      if (m.role && !names.includes(m.role)) {
        names.push(m.role);
      }
    });
    return ['전체', ...names];
  }, [managedRoles, members]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim();
    return members.filter((m) => {
      const grp = m.group || '미배정';
      const matchesSearch =
        !q ||
        (m.name || '').includes(q) ||
        (m.peerAge || '').includes(q) ||
        (m.intro || '').includes(q) ||
        grp.includes(q) ||
        (m.role || '').includes(q);
      const matchesGroup = groupFilter === '전체' || grp === groupFilter;
      const matchesRole = roleFilter === '전체' || m.role === roleFilter;
      return matchesSearch && matchesGroup && matchesRole;
    });
  }, [members, memberSearch, groupFilter, roleFilter]);

  const currentMonthStr = String(new Date().getMonth() + 1).padStart(2, '0');
  const birthdayMembers = useMemo(
    () =>
      members.filter((m) => {
        if (!m.birthday) return false;
        const parts = m.birthday.split('-');
        return parts[0]?.padStart(2, '0') === currentMonthStr;
      }),
    [members, currentMonthStr]
  );

  const openGatherings = useMemo(
    () => gatherings.filter((g) => !g.isClosed),
    [gatherings]
  );

  const getRoleBadgeStyle = (roleName) => {
    const found = managedRoles.find((r) => r.name === roleName);
    const colorId = found?.color || 'slate';
    const theme =
      ROLE_COLOR_THEMES.find((t) => t.id === colorId) ||
      ROLE_COLOR_THEMES[ROLE_COLOR_THEMES.length - 1];
    return theme.badgeClass;
  };

  const getEffectiveSiteUrl = () => {
    const saved = (settings.siteUrl || '').trim();
    if (saved) return saved;
    if (typeof window !== 'undefined' && window.location?.href) {
      const href = window.location.href;
      if (!href.startsWith('about:') && !href.startsWith('blob:')) {
        return href;
      }
    }
    return '';
  };

  const getShareUrlFooter = () => {
    const url = getEffectiveSiteUrl();
    return url ? `\n🔗 바로가기: ${url}` : '';
  };

  // ==========================================================================
  // 공통 설정 저장 (settings/general) & 카톡 초대 복사
  // ==========================================================================
  const saveGeneralSettings = async (partial) => {
    const nextSettings = { ...settings, ...partial };
    setSettings(nextSettings);
    if (db) {
      try {
        await setDoc(doc(db, 'settings', 'general'), nextSettings, { merge: true });
      } catch (e) {
        console.warn('Firestore settings 저장 폴백:', e);
      }
    }
  };

  const handleSaveMotto = async (e) => {
    e.preventDefault();
    await saveGeneralSettings({
      motto: mottoForm.motto.trim() || DEFAULT_SETTINGS.motto,
      verseText: mottoForm.verseText.trim() || DEFAULT_SETTINGS.verseText,
      verseRef: mottoForm.verseRef.trim() || DEFAULT_SETTINGS.verseRef
    });
    setIsMottoModalOpen(false);
    showToast('청년부 표어와 주제 말씀이 저장되었습니다!');
  };

  const handleSaveSiteUrl = async (e) => {
    e.preventDefault();
    await saveGeneralSettings({ siteUrl: urlInput.trim() });
    setIsUrlModalOpen(false);
    showToast('공식 공유 사이트 주소가 저장되었습니다!');
  };

  const handleCopyInviteMessage = () => {
    const savedUrl = (settings.siteUrl || '').trim();
    const fallbackHref =
      typeof window !== 'undefined' ? window.location.href : '';
    const linkLine = savedUrl
      ? `\n\n👉 접속 링크: ${savedUrl}`
      : `\n\n👉 현재 주소: ${fallbackHref}\n(※ 배포 후 우측 상단 '공유 주소 설정'에 정식 주소를 입력하면 고정 링크로 공유됩니다)`;

    const msg =
      `✨ [삼성교회 청년부 온라인 커뮤니티 초대]\n` +
      `함께 예배하고 삶으로 이어지는 공동체!\n\n` +
      `• 주일 예배 말씀 요약 & 부원 소감 나눔\n` +
      `• 모임 참석 여부 & 가능 시간대 실시간 투표\n` +
      `• 청년부원 셀별 명부 & 중보기도 나눔` +
      linkLine;

    if (copyTextToClipboard(msg)) {
      showToast('카카오톡 초대 메시지가 복사되었습니다!');
    }
  };

  // ==========================================================================
  // 예배 나눔 (sermons) 등록 / 수정 / 삭제 / 소감 댓글 / 아멘 공감
  // ==========================================================================
  const openNewSermonModal = () => {
    setEditingSermon(null);
    setSermonForm({
      date: new Date().toISOString().slice(0, 10),
      serviceType: '',
      title: '',
      scripture: '',
      preacher: '',
      summary: '',
      application: ''
    });
    setIsSermonModalOpen(true);
  };

  const openEditSermonModal = (sermon) => {
    setEditingSermon(sermon);
    setSermonForm({
      date: sermon.date || '',
      serviceType: sermon.serviceType || '',
      title: sermon.title || '',
      scripture: sermon.scripture || '',
      preacher: sermon.preacher || '',
      summary: sermon.summary || '',
      application: sermon.application || ''
    });
    setIsSermonModalOpen(true);
  };

  const handleSaveSermon = async (e) => {
    e.preventDefault();
    if (!sermonForm.title.trim() || !sermonForm.summary.trim()) {
      showToast('설교 제목과 핵심 요약 내용을 입력해주세요.', 'error');
      return;
    }

    const payload = {
      date: sermonForm.date,
      serviceType: sermonForm.serviceType.trim() || '',
      title: sermonForm.title.trim(),
      scripture: sermonForm.scripture.trim(),
      preacher: sermonForm.preacher.trim() || '',
      summary: sermonForm.summary.trim(),
      application: sermonForm.application.trim()
    };

    if (editingSermon) {
      setSermons((prev) =>
        prev.map((s) => (s.id === editingSermon.id ? { ...s, ...payload } : s))
      );
      if (canWriteFirestore) {
        try {
          await updateDoc(doc(db, 'sermons', editingSermon.id), payload);
        } catch (err) {
          console.warn('예배 수정 저장 오류:', err);
        }
      }
      showToast('예배 말씀 요약이 수정되었습니다.');
    } else {
      const newDoc = {
        ...payload,
        amens: 0,
        comments: [],
        createdAt: Date.now()
      };
      if (canWriteFirestore) {
        try {
          const docRef = await addDoc(collection(db, 'sermons'), newDoc);
          setExpandedSermonIds((prev) => ({ ...prev, [docRef.id]: true }));
        } catch (err) {
          const localId = `sermon-${Date.now()}`;
          setSermons((prev) => [{ id: localId, ...newDoc }, ...prev]);
        }
      } else {
        const localId = `sermon-${Date.now()}`;
        setSermons((prev) => [{ id: localId, ...newDoc }, ...prev]);
        setExpandedSermonIds((prev) => ({ ...prev, [localId]: true }));
      }
      showToast('새 예배 말씀 요약이 등록되었습니다!');
    }
    setIsSermonModalOpen(false);
  };

  const handleDeleteSermon = (sermon) => {
    setConfirmModal({
      title: '예배 요약 삭제',
      message: `'${sermon.title}' 예배 요약과 등록된 소감 댓글을 모두 삭제하시겠습니까?`,
      onConfirm: async () => {
        setSermons((prev) => prev.filter((s) => s.id !== sermon.id));
        if (canWriteFirestore) {
          try {
            await deleteDoc(doc(db, 'sermons', sermon.id));
          } catch (err) {
            console.warn('예배 삭제 오류:', err);
          }
        }
        setConfirmModal(null);
        showToast('예배 요약이 삭제되었습니다.');
      }
    });
  };

  const handleAmenSermon = async (sermon) => {
    const nextAmens = (sermon.amens || 0) + 1;
    setSermons((prev) =>
      prev.map((s) => (s.id === sermon.id ? { ...s, amens: nextAmens } : s))
    );
    if (canWriteFirestore) {
      try {
        await updateDoc(doc(db, 'sermons', sermon.id), { amens: nextAmens });
      } catch (err) {
        console.warn('아멘 업데이트 오류:', err);
      }
    }
  };

  const handleAddSermonComment = async (sermon) => {
    const input = commentInputs[sermon.id] || {
      selectedMember: memberSelectOptions[0]?.label || '__custom__',
      customName: '',
      content: ''
    };
    const authorName =
      input.selectedMember === '__custom__' || !input.selectedMember
        ? (input.customName || '').trim()
        : input.selectedMember;
    const content = (input.content || '').trim();

    if (!authorName) {
      showToast('작성자 이름을 선택하거나 직접 입력해주세요.', 'error');
      return;
    }
    if (!content) {
      showToast('예배 소감 내용을 입력해주세요.', 'error');
      return;
    }

    const now = new Date();
    const formattedTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(
      2,
      '0'
    )}:${String(now.getMinutes()).padStart(2, '0')}`;

    const newComment = {
      id: `cm-${Date.now()}`,
      author: authorName,
      content,
      createdAt: formattedTime,
      amens: 0
    };

    const nextComments = [...(sermon.comments || []), newComment];
    setSermons((prev) =>
      prev.map((s) => (s.id === sermon.id ? { ...s, comments: nextComments } : s))
    );

    if (canWriteFirestore) {
      try {
        await updateDoc(doc(db, 'sermons', sermon.id), { comments: nextComments });
      } catch (err) {
        console.warn('소감 저장 오류:', err);
      }
    }

    setCommentInputs((prev) => ({
      ...prev,
      [sermon.id]: { ...input, content: '' }
    }));
    showToast('은혜로운 예배 소감이 등록되었습니다!');
  };

  const handleAmenComment = async (sermon, commentId) => {
    const nextComments = (sermon.comments || []).map((c) =>
      c.id === commentId ? { ...c, amens: (c.amens || 0) + 1 } : c
    );
    setSermons((prev) =>
      prev.map((s) => (s.id === sermon.id ? { ...s, comments: nextComments } : s))
    );
    if (canWriteFirestore) {
      try {
        await updateDoc(doc(db, 'sermons', sermon.id), { comments: nextComments });
      } catch (err) {
        console.warn('댓글 아멘 오류:', err);
      }
    }
  };

  const handleDeleteSermonComment = async (sermon, commentId) => {
    const nextComments = (sermon.comments || []).filter((c) => c.id !== commentId);
    setSermons((prev) =>
      prev.map((s) => (s.id === sermon.id ? { ...s, comments: nextComments } : s))
    );
    if (canWriteFirestore) {
      try {
        await updateDoc(doc(db, 'sermons', sermon.id), { comments: nextComments });
      } catch (err) {
        console.warn('댓글 삭제 오류:', err);
      }
    }
    showToast('소감 댓글이 삭제되었습니다.');
  };

  const handleCopySermonShare = (sermon) => {
    const text =
      `📖 [삼성교회 청년부 예배 말씀 나눔]\n` +
      `• 일자: ${sermon.date} (${sermon.serviceType || '주일예배'})\n` +
      `• 제목: ${sermon.title}\n` +
      `• 본문: ${sermon.scripture || '-'} | 설교: ${sermon.preacher || '담임목사님'}\n\n` +
      `[핵심 말씀 요약]\n${sermon.summary}\n` +
      (sermon.application ? `\n[삶의 적용]\n${sermon.application}\n` : '') +
      getShareUrlFooter();

    if (copyTextToClipboard(text)) {
      showToast('예배 말씀 요약이 복사되었습니다! 단톡방에 공유해보세요.');
    }
  };

  // ==========================================================================
  // 모임·투표 (gatherings) 개설 / 수정 / 삭제 / 참석 & 가능 시간대 투표
  // ==========================================================================
  const openNewGatheringModal = () => {
    setEditingGathering(null);
    setGatheringForm({
      title: '',
      date: new Date().toISOString().slice(0, 10),
      location: '',
      description: '',
      startHour: 13,
      endHour: 21,
      intervalMinutes: 60
    });
    setIsGatheringModalOpen(true);
  };

  const openEditGatheringModal = (gath) => {
    setEditingGathering(gath);
    setGatheringForm({
      title: gath.title || '',
      date: gath.date || '',
      location: gath.location || '',
      description: gath.description || '',
      startHour: gath.startHour ?? 13,
      endHour: gath.endHour ?? 21,
      intervalMinutes: gath.intervalMinutes ?? 60
    });
    setIsGatheringModalOpen(true);
  };

  const handleSaveGathering = async (e) => {
    e.preventDefault();
    if (!gatheringForm.title.trim()) {
      showToast('모임 이름을 입력해주세요.', 'error');
      return;
    }
    if (Number(gatheringForm.endHour) < Number(gatheringForm.startHour)) {
      showToast('종료 후보 시각은 시작 후보 시각보다 같거나 늦어야 합니다.', 'error');
      return;
    }

    const payload = {
      title: gatheringForm.title.trim(),
      date: gatheringForm.date,
      location: gatheringForm.location.trim() || '장소 추후 공지',
      description: gatheringForm.description.trim(),
      startHour: Number(gatheringForm.startHour),
      endHour: Number(gatheringForm.endHour),
      intervalMinutes: Number(gatheringForm.intervalMinutes)
    };

    if (editingGathering) {
      setGatherings((prev) =>
        prev.map((g) => (g.id === editingGathering.id ? { ...g, ...payload } : g))
      );
      if (canWriteFirestore) {
        try {
          await updateDoc(doc(db, 'gatherings', editingGathering.id), payload);
        } catch (err) {
          console.warn('모임 수정 오류:', err);
        }
      }
      showToast('모임 정보가 수정되었습니다.');
    } else {
      const newGathering = {
        ...payload,
        isClosed: false,
        votes: [],
        createdAt: Date.now()
      };
      if (canWriteFirestore) {
        try {
          await addDoc(collection(db, 'gatherings'), newGathering);
        } catch (err) {
          setGatherings((prev) => [{ id: `gath-${Date.now()}`, ...newGathering }, ...prev]);
        }
      } else {
        setGatherings((prev) => [{ id: `gath-${Date.now()}`, ...newGathering }, ...prev]);
      }
      showToast('새 모임과 참석 시간대 투표가 개설되었습니다!');
    }
    setIsGatheringModalOpen(false);
  };

  const handleDeleteGathering = (gath) => {
    setConfirmModal({
      title: '모임 투표 삭제',
      message: `'${gath.title}' 모임과 집계된 투표 내역을 모두 삭제하시겠습니까?`,
      onConfirm: async () => {
        setGatherings((prev) => prev.filter((g) => g.id !== gath.id));
        if (canWriteFirestore) {
          try {
            await deleteDoc(doc(db, 'gatherings', gath.id));
          } catch (err) {
            console.warn('모임 삭제 오류:', err);
          }
        }
        setConfirmModal(null);
        showToast('모임이 삭제되었습니다.');
      }
    });
  };

  const handleToggleGatheringClose = async (gath) => {
    const nextClosed = !gath.isClosed;
    setGatherings((prev) =>
      prev.map((g) => (g.id === gath.id ? { ...g, isClosed: nextClosed } : g))
    );
    if (canWriteFirestore) {
      try {
        await updateDoc(doc(db, 'gatherings', gath.id), { isClosed: nextClosed });
      } catch (err) {
        console.warn('모임 마감 토글 오류:', err);
      }
    }
    showToast(nextClosed ? '투표가 마감 처리되었습니다.' : '투표가 다시 열렸습니다.');
  };

  const openVoteModal = (gath, existingVote = null) => {
    setVotingGathering(gath);
    setQuickStartSlot('');
    if (existingVote) {
      const matchesOption = memberSelectOptions.some((o) => o.label === existingVote.name);
      const savedTimes = existingVote.availableTimes || existingVote.availableSlots || [];
      setVoteForm({
        selectedMember: matchesOption ? existingVote.name : '__custom__',
        customName: matchesOption ? '' : existingVote.name,
        status: existingVote.status || 'attend',
        availableTimes: savedTimes,
        memo: existingVote.memo || ''
      });
    } else {
      const firstLabel = memberSelectOptions[0]?.label || '__custom__';
      const existingForFirst = (gath.votes || []).find((v) => v.name === firstLabel);
      setVoteForm({
        selectedMember: firstLabel,
        customName: '',
        status: existingForFirst?.status || 'attend',
        availableTimes:
          existingForFirst?.availableTimes || existingForFirst?.availableSlots || [],
        memo: existingForFirst?.memo || ''
      });
    }
  };

  const handleVoteMemberSelectChange = (val) => {
    if (!votingGathering) return;
    const existing = (votingGathering.votes || []).find((v) => v.name === val);
    if (existing) {
      setVoteForm({
        selectedMember: val,
        customName: '',
        status: existing.status || 'attend',
        availableTimes: existing.availableTimes || existing.availableSlots || [],
        memo: existing.memo || ''
      });
    } else {
      setVoteForm((prev) => ({
        ...prev,
        selectedMember: val
      }));
    }
  };

  const handleToggleVoteSlot = (slot) => {
    setVoteForm((prev) => {
      const exists = prev.availableTimes.includes(slot);
      return {
        ...prev,
        availableTimes: exists
          ? prev.availableTimes.filter((s) => s !== slot)
          : [...prev.availableTimes, slot]
      };
    });
  };

  // "⚡ 선택한 시간부터 끝까지 가능" 원클릭 빠른 선택
  const handleQuickFillFromEarliestSelected = (allSlots) => {
    let targetSlot = quickStartSlot;
    if (!targetSlot && voteForm.availableTimes.length > 0) {
      const sorted = allSlots.filter((s) => voteForm.availableTimes.includes(s));
      targetSlot = sorted[0] || '';
    }
    if (!targetSlot) {
      showToast('먼저 시작할 시간대를 하나 클릭하거나 드롭다운에서 선택해주세요!', 'error');
      return;
    }
    const idx = allSlots.indexOf(targetSlot);
    if (idx === -1) return;
    const filled = allSlots.slice(idx);
    setVoteForm((prev) => ({ ...prev, availableTimes: filled }));
    showToast(`${targetSlot}부터 종료 시각까지 한 번에 선택되었습니다!`);
  };

  const handleSubmitVote = async (e) => {
    e.preventDefault();
    if (!votingGathering) return;

    const voterName =
      voteForm.selectedMember === '__custom__' || !voteForm.selectedMember
        ? voteForm.customName.trim()
        : voteForm.selectedMember;

    if (!voterName) {
      showToast('투표자 이름을 선택하거나 직접 입력해주세요.', 'error');
      return;
    }

    if (voteForm.status === 'attend' && voteForm.availableTimes.length === 0) {
      showToast('참석 가능한 시간대를 최소 1개 이상 선택해주세요.', 'error');
      return;
    }

    const allSlots = generateTimeSlots(
      votingGathering.startHour,
      votingGathering.endHour,
      votingGathering.intervalMinutes
    );
    const cleanedTimes =
      voteForm.status === 'absent'
        ? []
        : allSlots.filter((s) => voteForm.availableTimes.includes(s));

    const newVoteObj = {
      id: `v-${Date.now()}`,
      name: voterName,
      status: voteForm.status,
      availableTimes: cleanedTimes,
      memo: voteForm.memo.trim()
    };

    const prevVotes = votingGathering.votes || [];
    const existingIdx = prevVotes.findIndex((v) => v.name === voterName);
    const nextVotes =
      existingIdx >= 0
        ? prevVotes.map((v, idx) => (idx === existingIdx ? { ...v, ...newVoteObj } : v))
        : [...prevVotes, newVoteObj];

    setGatherings((prev) =>
      prev.map((g) => (g.id === votingGathering.id ? { ...g, votes: nextVotes } : g))
    );

    if (canWriteFirestore) {
      try {
        await updateDoc(doc(db, 'gatherings', votingGathering.id), { votes: nextVotes });
      } catch (err) {
        console.warn('투표 저장 오류:', err);
      }
    }

    setVotingGathering(null);
    showToast(
      existingIdx >= 0
        ? `${voterName}님의 투표 내용이 수정되었습니다!`
        : `${voterName}님의 투표가 실시간 반영되었습니다!`
    );
  };

  const handleCopyGatheringVoteSummary = (gath) => {
    const slots = generateTimeSlots(gath.startHour, gath.endHour, gath.intervalMinutes);
    const votes = gath.votes || [];
    const attendList = votes.filter((v) => v.status === 'attend');
    const maybeList = votes.filter((v) => v.status === 'maybe');
    const absentList = votes.filter((v) => v.status === 'absent');

    const slotLines = slots
      .map((slot) => {
        const people = votes.filter((v) => {
          const times = v.availableTimes || v.availableSlots || [];
          return (v.status === 'attend' || v.status === 'maybe') && times.includes(slot);
        });
        return people.length > 0
          ? `• ${slot} (${people.length}명): ${people
              .map((p) => p.name.split(' ')[0])
              .join(', ')}`
          : null;
      })
      .filter(Boolean)
      .join('\n');

    const text =
      `📅 [삼성교회 청년부 모임 투표 현황]\n` +
      `• 모임명: ${gath.title}\n` +
      `• 일시: ${gath.date}\n` +
      `• 장소: ${gath.location}\n\n` +
      `✅ 참석 (${attendList.length}명): ${
        attendList.map((v) => v.name).join(', ') || '없음'
      }\n` +
      `🤔 미정 (${maybeList.length}명): ${
        maybeList.map((v) => v.name).join(', ') || '없음'
      }\n` +
      `❌ 불참 (${absentList.length}명): ${
        absentList.map((v) => v.name).join(', ') || '없음'
      }\n\n` +
      `⏰ [시간대별 참석 가능 인원]\n` +
      (slotLines || '아직 시간대 투표 내역이 없습니다.') +
      getShareUrlFooter();

    if (copyTextToClipboard(text)) {
      showToast('투표 집계 현황이 복사되었습니다! 카톡 단톡방에 공유하세요.');
    }
  };

  // ==========================================================================
  // 청년부원 (members) 등록 / 수정 / 삭제 & 명단 카톡 복사
  // ==========================================================================
  const openNewMemberModal = () => {
    setEditingMember(null);
    const defaultGrp = managedGroups[0] || '미배정';
    const defaultRole =
      managedRoles.find((r) => r.name === '부원')?.name ||
      managedRoles[0]?.name ||
      '부원';

    setMemberForm({
      name: '',
      peerAge: '',
      group: defaultGrp,
      role: defaultRole,
      birthday: '',
      phone: '',
      intro: ''
    });
    setIsMemberModalOpen(true);
  };

  const openEditMemberModal = (member) => {
    setEditingMember(member);
    setMemberForm({
      name: member.name || '',
      peerAge: member.peerAge || '',
      group: member.group || '미배정',
      role: member.role || '부원',
      birthday: member.birthday || '',
      phone: member.phone || '',
      intro: member.intro || ''
    });
    setIsMemberModalOpen(true);
  };

  const handleSaveMember = async (e) => {
    e.preventDefault();
    if (!memberForm.name.trim()) {
      showToast('청년부원 이름을 입력해주세요.', 'error');
      return;
    }

    const payload = {
      name: memberForm.name.trim(),
      peerAge: memberForm.peerAge.trim(),
      group: memberForm.group || '미배정',
      role: memberForm.role || '부원',
      birthday: memberForm.birthday.trim(),
      phone: memberForm.phone.trim(),
      intro: memberForm.intro.trim()
    };

    if (editingMember) {
      setMembers((prev) =>
        prev.map((m) => (m.id === editingMember.id ? { ...m, ...payload } : m))
      );
      if (canWriteFirestore) {
        try {
          await updateDoc(doc(db, 'members', editingMember.id), payload);
        } catch (err) {
          console.warn('부원 수정 오류:', err);
        }
      }
      showToast(`${payload.name} 부원의 프로필이 수정되었습니다.`);
    } else {
      if (canWriteFirestore) {
        try {
          await addDoc(collection(db, 'members'), payload);
        } catch (err) {
          setMembers((prev) => [...prev, { id: `mem-${Date.now()}`, ...payload }]);
        }
      } else {
        setMembers((prev) => [...prev, { id: `mem-${Date.now()}`, ...payload }]);
      }
      showToast(`${payload.name} 부원이 명부에 등록되었습니다!`);
    }
    setIsMemberModalOpen(false);
  };

  const handleDeleteMember = (member) => {
    setConfirmModal({
      title: '청년부원 삭제',
      message: `'${member.name}' 부원을 청년부 명부에서 삭제하시겠습니까?`,
      onConfirm: async () => {
        setMembers((prev) => prev.filter((m) => m.id !== member.id));
        if (canWriteFirestore) {
          try {
            await deleteDoc(doc(db, 'members', member.id));
          } catch (err) {
            console.warn('부원 삭제 오류:', err);
          }
        }
        setConfirmModal(null);
        showToast(`${member.name} 부원이 명부에서 삭제되었습니다.`);
      }
    });
  };

  const handleCopyFilteredRoster = () => {
    const filterTitle =
      groupFilter !== '전체' || roleFilter !== '전체'
        ? `${groupFilter !== '전체' ? groupFilter : ''}${
            groupFilter !== '전체' && roleFilter !== '전체' ? ' · ' : ''
          }${roleFilter !== '전체' ? roleFilter : ''} `
        : '전체 ';
    const header = `👥 [삼성교회 청년부 ${filterTitle}명단 (${filteredMembers.length}명)]\n------------------------\n`;
    const body = filteredMembers
      .map(
        (m, idx) =>
          `${idx + 1}. ${m.name}${m.peerAge ? ` (${m.peerAge})` : ''} | ${
            m.group || '미배정'
          } · ${m.role || '부원'}${m.birthday ? ` | 🎂 ${m.birthday}` : ''}`
      )
      .join('\n');
    const footer = `\n------------------------${getShareUrlFooter()}`;

    if (copyTextToClipboard(header + body + footer)) {
      showToast('청년부원 명단이 복사되었습니다! 카톡방에 붙여넣어 공유하세요.');
    }
  };

  const handleCopySingleMember = (m) => {
    const text =
      `🙋‍♂️ [삼성교회 청년부원 프로필]\n` +
      `• 이름: ${m.name}${m.peerAge ? ` (${m.peerAge})` : ''}\n` +
      `• 소속/역할: ${m.group || '미배정'} · ${m.role || '부원'}\n` +
      (m.birthday ? `• 생일: ${m.birthday}\n` : '') +
      (m.intro ? `• 한줄 소개: ${m.intro}\n` : '') +
      getShareUrlFooter();

    if (copyTextToClipboard(text)) {
      showToast(`${m.name}님의 프로필이 복사되었습니다!`);
    }
  };

  // ==========================================================================
  // ⚙️ 소그룹(셀) & 역할 실시간 관리 (추가 / 이름·색상 수정 시 부원 일괄 반영 / 안전 삭제)
  // ==========================================================================
  const handleAddSmallGroup = async (e) => {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) {
      showToast('추가할 그룹명을 입력해주세요.', 'error');
      return;
    }
    if (trimmed === '전체' || trimmed === '미배정') {
      showToast(`'${trimmed}'은(는) 시스템 기본 분류명이라 사용할 수 없습니다.`, 'error');
      return;
    }
    if (managedGroups.includes(trimmed)) {
      showToast('이미 존재하는 그룹 이름입니다.', 'error');
      return;
    }

    await saveGeneralSettings({ groups: [...managedGroups, trimmed] });
    setNewGroupName('');
    showToast(`'${trimmed}' 그룹이 추가되었습니다!`);
  };

  const handleRenameSmallGroup = async (oldName) => {
    if (!editingGroupTarget || editingGroupTarget.oldName !== oldName) return;
    const nextName = editingGroupTarget.newName.trim();
    if (!nextName) {
      showToast('변경할 그룹명을 입력해주세요.', 'error');
      return;
    }
    if (nextName === oldName) {
      setEditingGroupTarget(null);
      return;
    }
    if (nextName === '전체' || nextName === '미배정') {
      showToast(`'${nextName}'은(는) 사용할 수 없는 이름입니다.`, 'error');
      return;
    }
    if (managedGroups.includes(nextName)) {
      showToast('이미 동일한 이름의 그룹이 있습니다.', 'error');
      return;
    }

    setIsBatchUpdating(true);
    try {
      const updatedGroups = managedGroups.map((g) => (g === oldName ? nextName : g));
      await saveGeneralSettings({ groups: updatedGroups });

      const targetMembers = members.filter((m) => m.group === oldName);
      setMembers((prev) =>
        prev.map((m) => (m.group === oldName ? { ...m, group: nextName } : m))
      );

      if (canWriteFirestore && targetMembers.length > 0) {
        await Promise.all(
          targetMembers.map((m) =>
            updateDoc(doc(db, 'members', m.id), { group: nextName })
          )
        );
      }

      if (groupFilter === oldName) setGroupFilter(nextName);
      if (memberForm.group === oldName) {
        setMemberForm((prev) => ({ ...prev, group: nextName }));
      }
      setEditingGroupTarget(null);
      showToast(
        `'${oldName}' → '${nextName}' 변경 완료! (소속 부원 ${targetMembers.length}명 자동 반영)`
      );
    } catch (err) {
      console.error('그룹명 변경 오류:', err);
      showToast('그룹 이름 변경 중 오류가 발생했습니다.', 'error');
    } finally {
      setIsBatchUpdating(false);
    }
  };

  const handleDeleteSmallGroup = (groupName) => {
    const affectedMembers = members.filter((m) => m.group === groupName);
    setConfirmModal({
      title: `'${groupName}' 그룹 삭제`,
      message:
        affectedMembers.length > 0
          ? `현재 '${groupName}'에 소속된 청년부원이 ${affectedMembers.length}명 있습니다. 삭제 시 해당 부원들의 소속이 '미배정'으로 안전하게 자동 전환됩니다. 삭제하시겠습니까?`
          : `'${groupName}' 그룹에 소속된 부원이 없습니다. 이 그룹을 삭제하시겠습니까?`,
      onConfirm: async () => {
        setIsBatchUpdating(true);
        try {
          const updatedGroups = managedGroups.filter((g) => g !== groupName);
          await saveGeneralSettings({ groups: updatedGroups });

          if (affectedMembers.length > 0) {
            setMembers((prev) =>
              prev.map((m) => (m.group === groupName ? { ...m, group: '미배정' } : m))
            );
            if (canWriteFirestore) {
              await Promise.all(
                affectedMembers.map((m) =>
                  updateDoc(doc(db, 'members', m.id), { group: '미배정' })
                )
              );
            }
          }

          if (groupFilter === groupName) setGroupFilter('전체');
          if (memberForm.group === groupName) {
            setMemberForm((prev) => ({
              ...prev,
              group: updatedGroups[0] || '미배정'
            }));
          }
          setConfirmModal(null);
          showToast(
            affectedMembers.length > 0
              ? `'${groupName}' 삭제 완료 (부원 ${affectedMembers.length}명 '미배정' 전환)`
              : `'${groupName}' 그룹이 삭제되었습니다.`
          );
        } catch (err) {
          console.error('그룹 삭제 오류:', err);
          showToast('그룹 삭제 중 오류가 발생했습니다.', 'error');
        } finally {
          setIsBatchUpdating(false);
        }
      }
    });
  };

  const handleAddRole = async (e) => {
    e.preventDefault();
    const trimmed = newRoleName.trim();
    if (!trimmed) {
      showToast('추가할 역할 이름을 입력해주세요.', 'error');
      return;
    }
    if (trimmed === '전체') {
      showToast("'전체'는 역할 이름으로 사용할 수 없습니다.", 'error');
      return;
    }
    if (managedRoles.some((r) => r.name === trimmed)) {
      showToast('이미 존재하는 역할 이름입니다.', 'error');
      return;
    }

    const updatedRoles = [...managedRoles, { name: trimmed, color: newRoleColor }];
    await saveGeneralSettings({ roles: updatedRoles });
    setNewRoleName('');
    showToast(`'${trimmed}' 역할이 추가되었습니다!`);
  };

  const handleUpdateRole = async (oldName) => {
    if (!editingRoleTarget || editingRoleTarget.oldName !== oldName) return;
    const nextName = editingRoleTarget.newName.trim();
    const nextColor = editingRoleTarget.color || 'slate';

    if (!nextName) {
      showToast('역할 이름을 입력해주세요.', 'error');
      return;
    }
    if (nextName === '전체') {
      showToast("'전체'는 역할 이름으로 사용할 수 없습니다.", 'error');
      return;
    }
    if (nextName !== oldName && managedRoles.some((r) => r.name === nextName)) {
      showToast('이미 동일한 이름의 역할이 존재합니다.', 'error');
      return;
    }

    setIsBatchUpdating(true);
    try {
      const updatedRoles = managedRoles.map((r) =>
        r.name === oldName ? { name: nextName, color: nextColor } : r
      );
      await saveGeneralSettings({ roles: updatedRoles });

      const targetMembers =
        nextName !== oldName ? members.filter((m) => m.role === oldName) : [];
      if (targetMembers.length > 0) {
        setMembers((prev) =>
          prev.map((m) => (m.role === oldName ? { ...m, role: nextName } : m))
        );
        if (canWriteFirestore) {
          await Promise.all(
            targetMembers.map((m) =>
              updateDoc(doc(db, 'members', m.id), { role: nextName })
            )
          );
        }
      }

      if (roleFilter === oldName) setRoleFilter(nextName);
      if (memberForm.role === oldName) {
        setMemberForm((prev) => ({ ...prev, role: nextName }));
      }
      setEditingRoleTarget(null);
      showToast(
        nextName !== oldName
          ? `'${oldName}' → '${nextName}' 역할 수정 완료 (부원 ${targetMembers.length}명 자동 반영)`
          : `'${nextName}' 배지 색상이 변경되었습니다!`
      );
    } catch (err) {
      console.error('역할 수정 오류:', err);
      showToast('역할 수정 중 오류가 발생했습니다.', 'error');
    } finally {
      setIsBatchUpdating(false);
    }
  };

  const handleDeleteRole = (roleName) => {
    const remainingRoles = managedRoles.filter((r) => r.name !== roleName);
    const fallbackRole =
      remainingRoles.find((r) => r.name === '부원')?.name ||
      remainingRoles[0]?.name ||
      '부원';
    const affectedMembers = members.filter((m) => m.role === roleName);

    setConfirmModal({
      title: `'${roleName}' 역할 삭제`,
      message:
        affectedMembers.length > 0
          ? `현재 '${roleName}' 역할을 가진 청년부원이 ${affectedMembers.length}명 있습니다. 삭제 시 해당 부원들의 역할이 기본 역할('${fallbackRole}')로 안전하게 전환됩니다. 삭제하시겠습니까?`
          : `'${roleName}' 역할을 가진 부원이 없습니다. 이 역할을 삭제하시겠습니까?`,
      onConfirm: async () => {
        setIsBatchUpdating(true);
        try {
          const finalRoles =
            remainingRoles.length > 0
              ? remainingRoles
              : [{ name: '부원', color: 'slate' }];
          await saveGeneralSettings({ roles: finalRoles });

          if (affectedMembers.length > 0) {
            setMembers((prev) =>
              prev.map((m) => (m.role === roleName ? { ...m, role: fallbackRole } : m))
            );
            if (canWriteFirestore) {
              await Promise.all(
                affectedMembers.map((m) =>
                  updateDoc(doc(db, 'members', m.id), { role: fallbackRole })
                )
              );
            }
          }

          if (roleFilter === roleName) setRoleFilter('전체');
          if (memberForm.role === roleName) {
            setMemberForm((prev) => ({ ...prev, role: fallbackRole }));
          }
          setConfirmModal(null);
          showToast(
            affectedMembers.length > 0
              ? `'${roleName}' 삭제 완료 (${affectedMembers.length}명 → '${fallbackRole}' 전환)`
              : `'${roleName}' 역할이 삭제되었습니다.`
          );
        } catch (err) {
          console.error('역할 삭제 오류:', err);
          showToast('역할 삭제 중 오류가 발생했습니다.', 'error');
        } finally {
          setIsBatchUpdating(false);
        }
      }
    });
  };

  // ==========================================================================
  // 중보기도 (prayers) 등록 / 함께 기도합니다 카운트 / 기도응답 토글 / 삭제
  // ==========================================================================
  const openNewPrayerModal = () => {
    setPrayerForm({
      selectedMember: memberSelectOptions[0]?.label || '__custom__',
      customName: '',
      isAnonymous: false,
      content: ''
    });
    setIsPrayerModalOpen(true);
  };

  const handleSavePrayer = async (e) => {
    e.preventDefault();
    if (!prayerForm.content.trim()) {
      showToast('기도제목 내용을 입력해주세요.', 'error');
      return;
    }

    const authorName = prayerForm.isAnonymous
      ? '익명의 지체'
      : prayerForm.selectedMember === '__custom__' || !prayerForm.selectedMember
      ? prayerForm.customName.trim() || '익명의 지체'
      : prayerForm.selectedMember;

    const newPrayer = {
      author: authorName,
      isAnonymous: prayerForm.isAnonymous,
      content: prayerForm.content.trim(),
      prayCount: 1,
      isAnswered: false,
      date: new Date().toISOString().slice(0, 10),
      timestamp: Date.now()
    };

    if (canWriteFirestore) {
      try {
        await addDoc(collection(db, 'prayers'), newPrayer);
      } catch (err) {
        setPrayers((prev) => [{ id: `pray-${Date.now()}`, ...newPrayer }, ...prev]);
      }
    } else {
      setPrayers((prev) => [{ id: `pray-${Date.now()}`, ...newPrayer }, ...prev]);
    }

    setIsPrayerModalOpen(false);
    showToast('중보기도 제목이 등록되었습니다.');
  };

  const handlePrayTogether = async (prayer) => {
    const nextCount = (prayer.prayCount || 0) + 1;
    setPrayers((prev) =>
      prev.map((p) => (p.id === prayer.id ? { ...p, prayCount: nextCount } : p))
    );
    if (canWriteFirestore) {
      try {
        await updateDoc(doc(db, 'prayers', prayer.id), { prayCount: nextCount });
      } catch (err) {
        console.warn('기도 카운트 오류:', err);
      }
    }
  };

  const handleTogglePrayerAnswered = async (prayer) => {
    const nextAnswered = !prayer.isAnswered;
    setPrayers((prev) =>
      prev.map((p) => (p.id === prayer.id ? { ...p, isAnswered: nextAnswered } : p))
    );
    if (canWriteFirestore) {
      try {
        await updateDoc(doc(db, 'prayers', prayer.id), { isAnswered: nextAnswered });
      } catch (err) {
        console.warn('기도 응답 토글 오류:', err);
      }
    }
    showToast(
      nextAnswered
        ? '✨ 할렐루야! 기도응답 배지가 표시되었습니다.'
        : '기도응답 표시가 해제되었습니다.'
    );
  };

  const handleDeletePrayer = (prayer) => {
    setConfirmModal({
      title: '중보기도 삭제',
      message: '이 기도제목을 삭제하시겠습니까?',
      onConfirm: async () => {
        setPrayers((prev) => prev.filter((p) => p.id !== prayer.id));
        if (canWriteFirestore) {
          try {
            await deleteDoc(doc(db, 'prayers', prayer.id));
          } catch (err) {
            console.warn('기도제목 삭제 오류:', err);
          }
        }
        setConfirmModal(null);
        showToast('기도제목이 삭제되었습니다.');
      }
    });
  };

  // ==========================================================================
  // 탭 구성 및 UI 렌더링
  // ==========================================================================
  const navTabs = [
    { id: 'home', label: '홈', icon: Sparkles },
    { id: 'notices', label: '공지사항', icon: Megaphone },
    { id: 'sermons', label: '예배 나눔', icon: BookOpen, badge: sermons.length },
    { id: 'gatherings', label: '모임·투표', icon: Calendar, badge: openGatherings.length },
    { id: 'members', label: '청년부원', icon: Users, badge: members.length },
    { id: 'prayers', label: '중보기도', icon: Heart, badge: prayers.length },
    { id: 'gallery', label: '사진첩', icon: Camera }
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-stone-800 pb-24 md:pb-12">
      {/* 상단 커스텀 토스트 알림 */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[75] px-4 w-full max-w-md pointer-events-none">
          <div
            className={`px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-2.5 text-xs sm:text-sm font-bold backdrop-blur-md ${
              toast.type === 'error'
                ? 'bg-rose-950/95 text-white border-rose-700'
                : 'bg-stone-900/95 text-amber-50 border-stone-700'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* 상단 헤더 */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-3 text-left group"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-700 to-indigo-900 text-amber-200 flex items-center justify-center shadow-sm font-extrabold text-base group-hover:scale-105 transition-transform">
              삼성
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-stone-900 tracking-tight">
                  삼성교회 청년부
                </h1>

                {dbStatus === 'live' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 text-[10px] font-extrabold">
                    🟢 실시간 DB 연동됨 (samsung-youth)
                  </span>
                )}
                {dbStatus === 'connecting' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 border border-sky-200 text-[10px] font-extrabold">
                    <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                    DB 연결 확인 중...
                  </span>
                )}
                {dbStatus === 'permission-denied' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-extrabold">
                    ⚠️ DB 권한 설정 필요
                  </span>
                )}
                {dbStatus === 'local' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-extrabold">
                    로컬 미리보기 모드
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-stone-500 font-medium">
                함께 예배하고 삶으로 이어지는 공동체
              </p>
            </div>
          </button>

          {/* 우측 상단 공유 주소 설정 & 카톡 초대 */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setUrlInput(settings.siteUrl || '');
                setIsUrlModalOpen(true);
              }}
              className="px-3 py-2 rounded-xl bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Link2 className="w-3.5 h-3.5 text-indigo-700" />
              <span className="hidden sm:inline">공유 주소 설정</span>
            </button>
            <button
              type="button"
              onClick={handleCopyInviteMessage}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-stone-950 text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>카톡 초대</span>
            </button>
          </div>
        </div>

        {/* Firestore 권한 오류(permission-denied) 시 친절한 해결 안내 배너 */}
        {dbStatus === 'permission-denied' && (
          <div className="bg-rose-50 border-t border-rose-200 px-4 py-2.5">
            <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-rose-900">
              <div className="flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{dbErrorHint}</span>
              </div>
              <button
                type="button"
                onClick={() => setRetryKey((k) => k + 1)}
                className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-extrabold flex items-center gap-1 shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>다시 연결</span>
              </button>
            </div>
          </div>
        )}

        {/* 데스크톱 탭 바 */}
        <nav className="hidden md:block max-w-5xl mx-auto px-4 pb-2">
          <div className="flex items-center gap-1.5">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
                    isActive
                      ? 'bg-indigo-800 text-white shadow-xs'
                      : 'text-stone-600 hover:bg-stone-200/70 hover:text-stone-900'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {typeof tab.badge === 'number' && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* 메인 본문 */}
      <main className="max-w-5xl mx-auto px-4 pt-6 space-y-6">
        {/* ==================================================================
            탭 1: 홈 (표어·말씀 배너, 현황 요약, 최신 예배, 진행중 모임 투표, 이달의 생일자)
           ================================================================== */}
        {activeTab === 'home' && (
          <div className="space-y-6">
            {/* 주제 말씀 배너 */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-900 via-indigo-800 to-slate-900 text-white p-6 sm:p-8 shadow-lg">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-3 max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/30 text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{settings.motto}</span>
                  </span>
                  <blockquote className="text-base sm:text-xl font-extrabold leading-relaxed text-amber-50">
                    “{settings.verseText}”
                  </blockquote>
                  <p className="text-xs sm:text-sm text-indigo-200 font-semibold">
                    — {settings.verseRef}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMottoForm({
                      motto: settings.motto,
                      verseText: settings.verseText,
                      verseRef: settings.verseRef
                    });
                    setIsMottoModalOpen(true);
                  }}
                  className="self-start px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-indigo-100 border border-white/15 text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>표어·말씀 수정</span>
                </button>
              </div>
            </section>

            {/* 전체 현황 요약 카드 4개 */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('members')}
                className="bg-white p-4 sm:p-5 rounded-3xl border border-stone-200/90 text-left hover:border-indigo-400 transition-all shadow-xs group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-500">등록 청년부원</span>
                  <Users className="w-4 h-4 text-indigo-700 group-hover:scale-110 transition-transform" />
                </div>
                <p className="text-2xl font-extrabold text-stone-900 mt-2">{members.length}명</p>
                <p className="text-[11px] text-stone-500 mt-1">
                  {managedGroups.length}개 소그룹 운영 중
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('sermons')}
                className="bg-white p-4 sm:p-5 rounded-3xl border border-stone-200/90 text-left hover:border-indigo-400 transition-all shadow-xs group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-500">예배 말씀 나눔</span>
                  <BookOpen className="w-4 h-4 text-amber-600 group-hover:scale-110 transition-transform" />
                </div>
                <p className="text-2xl font-extrabold text-stone-900 mt-2">{sermons.length}편</p>
                <p className="text-[11px] text-stone-500 mt-1">말씀 요약 & 소감 댓글</p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('gatherings')}
                className="bg-white p-4 sm:p-5 rounded-3xl border border-stone-200/90 text-left hover:border-indigo-400 transition-all shadow-xs group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-500">진행중 모임 투표</span>
                  <Calendar className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition-transform" />
                </div>
                <p className="text-2xl font-extrabold text-stone-900 mt-2">
                  {openGatherings.length}건
                </p>
                <p className="text-[11px] text-stone-500 mt-1">참석 여부 & 시간대 집계</p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('prayers')}
                className="bg-white p-4 sm:p-5 rounded-3xl border border-stone-200/90 text-left hover:border-indigo-400 transition-all shadow-xs group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-500">함께하는 중보기도</span>
                  <Heart className="w-4 h-4 text-rose-600 group-hover:scale-110 transition-transform" />
                </div>
                <p className="text-2xl font-extrabold text-stone-900 mt-2">{prayers.length}건</p>
                <p className="text-[11px] text-stone-500 mt-1">
                  응답 {prayers.filter((p) => p.isAnswered).length}건 포함
                </p>
              </button>
            </section>

            {/* 최신 예배 요약 바로가기 & 진행 중인 모임 투표 요약 */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* 최신 예배 요약 */}
              <div className="bg-white p-6 rounded-3xl border border-stone-200/90 shadow-xs flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-indigo-800" /> 최신 예배 말씀 요약
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('sermons')}
                      className="text-xs font-bold text-stone-500 hover:text-indigo-700 flex items-center gap-0.5"
                    >
                      전체보기 <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {sermons[0] ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                          {sermons[0].date}
                        </span>
                        <span>{sermons[0].scripture}</span>
                        <span>· {sermons[0].preacher}</span>
                      </div>
                      <h3 className="text-lg font-extrabold text-stone-900">
                        {sermons[0].title}
                      </h3>
                      <p className="text-xs sm:text-sm text-stone-600 whitespace-pre-line line-clamp-3 leading-relaxed">
                        {sermons[0].summary}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-stone-400 py-6 text-center">
                      등록된 예배 요약이 없습니다.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('sermons')}
                  className="w-full py-2.5 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-extrabold transition-colors"
                >
                  말씀 전문 읽고 소감 남기기 ({sermons[0]?.comments?.length || 0}개 소감)
                </button>
              </div>

              {/* 진행 중인 모임 투표 */}
              <div className="bg-white p-6 rounded-3xl border border-stone-200/90 shadow-xs flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-emerald-800" /> 진행 중인 모임 · 시간대 투표
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('gatherings')}
                      className="text-xs font-bold text-stone-500 hover:text-indigo-700 flex items-center gap-0.5"
                    >
                      전체보기 <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {openGatherings[0] ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                          투표 진행 중
                        </span>
                        <span>{openGatherings[0].date}</span>
                        <span>· {openGatherings[0].location}</span>
                      </div>
                      <h3 className="text-lg font-extrabold text-stone-900">
                        {openGatherings[0].title}
                      </h3>
                      <p className="text-xs sm:text-sm text-stone-600 line-clamp-2">
                        {openGatherings[0].description ||
                          '참석 여부와 가능한 시간대를 투표해주세요!'}
                      </p>
                      <div className="flex items-center gap-3 text-xs font-bold pt-1">
                        <span className="text-indigo-700">
                          참석{' '}
                          {
                            (openGatherings[0].votes || []).filter(
                              (v) => v.status === 'attend'
                            ).length
                          }
                          명
                        </span>
                        <span className="text-amber-700">
                          미정{' '}
                          {
                            (openGatherings[0].votes || []).filter(
                              (v) => v.status === 'maybe'
                            ).length
                          }
                          명
                        </span>
                        <span className="text-stone-400">
                          불참{' '}
                          {
                            (openGatherings[0].votes || []).filter(
                              (v) => v.status === 'absent'
                            ).length
                          }
                          명
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-stone-400 py-6 text-center">
                      현재 진행 중인 모임 투표가 없습니다.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('gatherings');
                    if (openGatherings[0]) openVoteModal(openGatherings[0]);
                  }}
                  className="w-full py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-extrabold transition-colors"
                >
                  {openGatherings[0]
                    ? '지금 참석 여부 · 가능 시간대 투표하기'
                    : '새 모임 투표 개설하기'}
                </button>
              </div>
            </section>
<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
  {/* 최근 공지사항 */}
  <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
    <div className="flex items-center justify-between">
      <h3 className="font-bold text-stone-900 text-sm flex items-center gap-2">
        <Megaphone className="w-4 h-4 text-amber-600" />
        최근 공지사항
      </h3>
      <button
  type="button"
  onClick={() => setActiveTab('notices')}
  className="text-xs font-bold text-stone-500 hover:text-indigo-700 focus-visible:text-indigo-700 active:text-indigo-900 transition-colors flex items-center gap-0.5"
>
  전체보기 <ChevronRight className="w-3.5 h-3.5" />
</button>
    </div>

    {homeNotices.length === 0 ? (
      <p className="text-sm text-stone-400 py-4 text-center">등록된 공지사항이 없습니다.</p>
    ) : (
      <ul className="divide-y divide-stone-100">
        {homeNotices.map((notice) => (
          <li key={notice.id} className="py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-stone-800 truncate">
                {notice.isPinned ? '📌 ' : ''}
                {notice.title}
              </p>
              <p className="text-[11px] text-stone-400">{notice.author || '운영진'}</p>
            </div>
            <span className="text-[11px] text-stone-400 shrink-0">
              {notice.createdAt ? new Date(notice.createdAt).toLocaleDateString('ko-KR') : ''}
            </span>
          </li>
        ))}
      </ul>
    )}
  </div>

  {/* 최근 중보기도 */}
  <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
    <div className="flex items-center justify-between">
      <h3 className="font-bold text-stone-900 text-sm flex items-center gap-2">
        <Heart className="w-4 h-4 text-rose-600" />
        함께하는 중보기도
      </h3>
      <button
  type="button"
  onClick={() => setActiveTab('prayers')}
  className="text-xs font-bold text-stone-500 hover:text-indigo-700 focus-visible:text-indigo-700 active:text-indigo-900 transition-colors flex items-center gap-0.5"
>
  전체보기 <ChevronRight className="w-3.5 h-3.5" />
</button>
    </div>

    {(prayers || []).length === 0 ? (
      <p className="text-sm text-stone-400 py-4 text-center">등록된 중보기도 제목이 없습니다.</p>
    ) : (
      <ul className="divide-y divide-stone-100">
        {prayers.slice(0, 3).map((prayer) => (
          <li key={prayer.id} className="py-2.5 space-y-0.5">
            <p className="text-sm font-semibold text-stone-800 truncate">
              {prayer.title || prayer.content}
            </p>
            <p className="text-[11px] text-stone-400">
              {prayer.isAnonymous ? '익명' : prayer.author || '청년부원'} · 함께 기도 {prayer.prayCount || 0}
            </p>
          </li>
        ))}
      </ul>
    )}
  </div>
</div>
            {/* 이달의 생일자 축하 카드 */}
            <section className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/90 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-stone-900 flex items-center gap-2">
                  <span>🎂 {Number(currentMonthStr)}월의 생일 지체를 축복합니다!</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('members')}
                  className="text-xs font-bold text-indigo-700 hover:underline"
                >
                  명부에서 생일 관리
                </button>
              </div>
              {birthdayMembers.length === 0 ? (
                <p className="text-xs text-stone-400 py-2">
                  이번 달 등록된 생일 지체가 없습니다. 청년부원 탭에서 생일(MM-DD)을 입력해보세요!
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {birthdayMembers.map((m) => (
                    <div
                      key={m.id}
                      className="px-3.5 py-2 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs font-bold text-amber-950 flex items-center gap-2"
                    >
                      <span>🎉 {m.name}</span>
                      {m.group && (
                        <span className="text-stone-500 font-semibold">({m.group})</span>
                      )}
                      <span className="text-amber-700 font-extrabold">{m.birthday}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ==================================================================
            탭 2: 예배 나눔 (예배 요약 등록/수정/삭제 + 상세 보기 + 부원 소감 댓글 & 아멘)
           ================================================================== */}
        {activeTab === 'sermons' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-stone-200/90 shadow-xs">
              <div>
                <h2 className="text-xl font-extrabold text-stone-900 flex items-center gap-2">
                  <BookOpen className="w-6 h-6 text-indigo-700" />
                  <span>예배 말씀 요약 & 소감 나눔</span>
                </h2>
                <p className="text-xs sm:text-sm text-stone-500 mt-1">
                  예배 말씀을 요약하여 기록하고, 등록된 청년부원 이름으로 받은 은혜와 결단을 함께 나눕니다.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewSermonModal}
                className="px-5 py-2.5 rounded-2xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs sm:text-sm font-extrabold shadow-xs flex items-center gap-1.5 self-start sm:self-auto shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>예배 요약 등록</span>
              </button>
            </div>

            {sermons.length === 0 ? (
              <div className="bg-white p-12 rounded-3xl border border-stone-200 text-center space-y-3">
                <p className="text-sm font-bold text-stone-500">
                  아직 등록된 예배 말씀 요약이 없습니다.
                </p>
                <button
                  type="button"
                  onClick={openNewSermonModal}
                  className="px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-bold"
                >
                  예배 요약 작성하기
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {sermons.map((sermon, sIdx) => {
                  const isExpanded =
                    expandedSermonIds[sermon.id] !== undefined
                      ? expandedSermonIds[sermon.id]
                      : sIdx === 0;
                  const inputState = commentInputs[sermon.id] || {
                    selectedMember: memberSelectOptions[0]?.label || '__custom__',
                    customName: '',
                    content: ''
                  };

                  return (
                    <article
                      key={sermon.id}
                      className="bg-white rounded-3xl border border-stone-200/90 shadow-xs overflow-hidden"
                    >
                      <div className="p-6 sm:p-7 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSermonIds((prev) => ({
                                ...prev,
                                [sermon.id]: !isExpanded
                              }))
                            }
                            className="space-y-1.5 text-left flex-1"
                          >
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-extrabold">
                                {sermon.date}
                              </span>
                              <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 font-bold">
                                {sermon.serviceType || '청년부 주일예배'}
                              </span>
                              {sermon.scripture && (
                                <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 font-bold">
                                  {sermon.scripture}
                                </span>
                              )}
                              <span className="text-stone-500 font-semibold">
                                설교: {sermon.preacher || '담임목사님'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-lg sm:text-xl font-extrabold text-stone-900">
                                {sermon.title}
                              </h3>
                              <ChevronDown
                                className={`w-5 h-5 text-stone-400 transition-transform ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopySermonShare(sermon)}
                              className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold flex items-center gap-1"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>카톡 공유</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditSermonModal(sermon)}
                              className="p-2 rounded-xl text-stone-500 hover:bg-stone-100 hover:text-indigo-700"
                              title="수정"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSermon(sermon)}
                              className="p-2 rounded-xl text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                              title="삭제"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <>
                            <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF8F5] border border-stone-200/70 space-y-2">
                              <span className="text-xs font-extrabold text-indigo-800">
                                📌 말씀 핵심 요약
                              </span>
                              <p className="text-sm text-stone-700 whitespace-pre-line leading-relaxed">
                                {sermon.summary}
                              </p>
                            </div>

                            {sermon.application && (
                              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/70 space-y-1">
                                <span className="text-xs font-extrabold text-amber-900">
                                  🌱 이번 주 삶의 적용 포인트
                                </span>
                                <p className="text-xs sm:text-sm text-amber-950 whitespace-pre-line leading-relaxed">
                                  {sermon.application}
                                </p>
                              </div>
                            )}
                          </>
                        )}

                        <div className="flex items-center justify-between pt-1">
                          <button
                            type="button"
                            onClick={() => handleAmenSermon(sermon)}
                            className="px-4 py-2 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200/80 text-xs font-extrabold flex items-center gap-1.5 transition-transform active:scale-95"
                          >
                            <span>🙏 아멘 공감</span>
                            <span className="px-2 py-0.5 rounded-full bg-indigo-700 text-white text-[11px]">
                              {sermon.amens || 0}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSermonIds((prev) => ({
                                ...prev,
                                [sermon.id]: !isExpanded
                              }))
                            }
                            className="text-xs font-bold text-stone-500 hover:text-indigo-700 flex items-center gap-1"
                          >
                            <MessageCircle className="w-4 h-4 text-stone-400" />
                            <span>
                              예배 소감 {(sermon.comments || []).length}개{' '}
                              {isExpanded ? '접기' : '펼치기'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* 부원 소감 댓글 영역 */}
                      {isExpanded && (
                        <div className="bg-stone-50/90 border-t border-stone-200/80 p-5 sm:p-6 space-y-4">
                          <div className="space-y-2.5">
                            {(sermon.comments || []).length === 0 ? (
                              <p className="text-xs text-stone-400">
                                아직 등록된 소감이 없습니다. 첫 번째로 받은 은혜를 나눠주세요!
                              </p>
                            ) : (
                              (sermon.comments || []).map((cm) => (
                                <div
                                  key={cm.id}
                                  className="bg-white p-3.5 rounded-2xl border border-stone-200/80 flex items-start justify-between gap-3"
                                >
                                  <div className="space-y-1.5 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-xs font-extrabold text-indigo-900">
                                        {cm.author}
                                      </span>
                                      <span className="text-[11px] text-stone-400">
                                        {cm.createdAt}
                                      </span>
                                    </div>
                                    <p className="text-xs sm:text-sm text-stone-700 whitespace-pre-line">
                                      {cm.content}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleAmenComment(sermon, cm.id)}
                                      className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-extrabold"
                                    >
                                      🙏 {cm.amens || 0}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteSermonComment(sermon, cm.id)
                                      }
                                      className="p-1 text-stone-300 hover:text-rose-500"
                                      title="소감 삭제"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>

                          {/* 소감 작성 입력창 */}
                          <div className="flex flex-col sm:flex-row gap-2">
                            <div className="flex gap-2 sm:w-64 shrink-0">
                              <select
                                value={inputState.selectedMember}
                                onChange={(e) =>
                                  setCommentInputs((prev) => ({
                                    ...prev,
                                    [sermon.id]: {
                                      ...inputState,
                                      selectedMember: e.target.value
                                    }
                                  }))
                                }
                                className="flex-1 px-3 py-2.5 rounded-xl border border-stone-200 bg-white text-xs font-bold focus:outline-none focus:border-indigo-600"
                              >
                                {memberSelectOptions.map((opt) => (
                                  <option key={opt.id} value={opt.label}>
                                    {opt.label}
                                  </option>
                                ))}
                                <option value="__custom__">+ 직접 이름 입력</option>
                              </select>

                              {(inputState.selectedMember === '__custom__' ||
                                memberSelectOptions.length === 0) && (
                                <input
                                  type="text"
                                  placeholder="이름 입력"
                                  value={inputState.customName || ''}
                                  onChange={(e) =>
                                    setCommentInputs((prev) => ({
                                      ...prev,
                                      [sermon.id]: {
                                        ...inputState,
                                        selectedMember: '__custom__',
                                        customName: e.target.value
                                      }
                                    }))
                                  }
                                  className="w-28 px-3 py-2.5 rounded-xl border border-stone-200 bg-white text-xs font-bold focus:outline-none focus:border-indigo-600"
                                />
                              )}
                            </div>

                            <div className="flex-1 flex gap-2">
                              <input
                                type="text"
                                placeholder="오늘 말씀을 통해 받은 은혜와 소감을 남겨주세요..."
                                value={inputState.content || ''}
                                onChange={(e) =>
                                  setCommentInputs((prev) => ({
                                    ...prev,
                                    [sermon.id]: {
                                      ...inputState,
                                      content: e.target.value
                                    }
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddSermonComment(sermon);
                                  }
                                }}
                                className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-indigo-600"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddSermonComment(sermon)}
                                className="px-4 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold shrink-0"
                              >
                                소감 등록
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================================================================
            탭 3: 모임·투표 (참석/미정/불참 + 시간대별 가능 인원 실시간 종합 차트)
           ================================================================== */}
        {activeTab === 'gatherings' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-stone-200/90 shadow-xs">
              <div>
                <h2 className="text-xl font-extrabold text-stone-900 flex items-center gap-2">
                  <Calendar className="w-6 h-6 text-indigo-700" />
                  <span>모임 참석 & 시간대 종합 투표</span>
                </h2>
                <p className="text-xs sm:text-sm text-stone-500 mt-1">
                  부원들이 참석 여부와 가능한 시간대를 체크하면 최다 참석 추천 시간대를 자동으로 계산하고 실시간 공유합니다.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewGatheringModal}
                className="px-5 py-2.5 rounded-2xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs sm:text-sm font-extrabold shadow-xs flex items-center gap-1.5 self-start sm:self-auto shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>새 모임·투표 만들기</span>
              </button>
            </div>

            {gatherings.length === 0 ? (
              <div className="bg-white p-12 rounded-3xl border border-stone-200 text-center space-y-3">
                <p className="text-sm font-bold text-stone-500">개설된 모임 투표가 없습니다.</p>
                <button
                  type="button"
                  onClick={openNewGatheringModal}
                  className="px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-bold"
                >
                  새 모임 투표 개설하기
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {gatherings.map((gath) => {
                  const slots = generateTimeSlots(
                    gath.startHour,
                    gath.endHour,
                    gath.intervalMinutes
                  );
                  const votes = gath.votes || [];
                  const attendVotes = votes.filter((v) => v.status === 'attend');
                  const maybeVotes = votes.filter((v) => v.status === 'maybe');
                  const absentVotes = votes.filter((v) => v.status === 'absent');

                  const slotStats = slots.map((slot) => {
                    const availableVoters = votes.filter((v) => {
                      const times = v.availableTimes || v.availableSlots || [];
                      return (
                        (v.status === 'attend' || v.status === 'maybe') &&
                        times.includes(slot)
                      );
                    });
                    return {
                      slot,
                      count: availableVoters.length,
                      voters: availableVoters
                    };
                  });

                  const maxCount = Math.max(0, ...slotStats.map((s) => s.count));
                  const bestSlots =
                    maxCount > 0
                      ? slotStats.filter((s) => s.count === maxCount).map((s) => s.slot)
                      : [];

                  return (
                    <section
                      key={gath.id}
                      className="bg-white rounded-3xl border border-stone-200/90 shadow-xs overflow-hidden p-6 sm:p-7 space-y-5"
                    >
                      {/* 모임 상단 헤더 */}
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`px-2.5 py-1 rounded-full font-extrabold ${
                                gath.isClosed
                                  ? 'bg-stone-200 text-stone-600'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {gath.isClosed ? '투표 마감' : '투표 진행 중'}
                            </span>
                            <span className="font-bold text-stone-700 flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-indigo-700" />
                              {gath.date} ({String(gath.startHour).padStart(2, '0')}:00 ~{' '}
                              {String(gath.endHour).padStart(2, '0')}:00)
                            </span>
                            <span className="text-stone-500 flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-amber-600" />
                              {gath.location}
                            </span>
                          </div>
                          <h3 className="text-lg sm:text-xl font-extrabold text-stone-900">
                            {gath.title}
                          </h3>
                          {gath.description && (
                            <p className="text-xs sm:text-sm text-stone-600 whitespace-pre-line">
                              {gath.description}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyGatheringVoteSummary(gath)}
                            className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 text-xs font-extrabold flex items-center gap-1"
                          >
                            <Copy className="w-3.5 h-3.5 text-amber-700" />
                            <span>카톡 단톡방 투표 현황 복사</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleGatheringClose(gath)}
                            className="px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold"
                          >
                            {gath.isClosed ? '다시 열기' : '마감하기'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditGatheringModal(gath)}
                            className="p-2 rounded-xl text-stone-500 hover:bg-stone-100"
                            title="모임 수정"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGathering(gath)}
                            className="p-2 rounded-xl text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                            title="모임 삭제"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* 참석 / 미정 / 불참 명단 요약 + 투표 참여 버튼 */}
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-stretch">
                        <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/70">
                          <div className="text-xs font-extrabold text-indigo-900">
                            ✅ 참석 ({attendVotes.length}명)
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {attendVotes.length === 0 ? (
                              <span className="text-[11px] text-stone-400">아직 없음</span>
                            ) : (
                              attendVotes.map((v) => (
                                <button
                                  key={v.id}
                                  type="button"
                                  onClick={() => !gath.isClosed && openVoteModal(gath, v)}
                                  className="px-2 py-0.5 rounded-lg bg-white border border-indigo-200 text-[11px] font-bold text-indigo-900 hover:bg-indigo-100"
                                  title="클릭하여 투표 수정"
                                >
                                  {v.name}
                                </button>
                              ))
                            )}
                          </div>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/70">
                          <div className="text-xs font-extrabold text-amber-900">
                            🤔 미정·조율 ({maybeVotes.length}명)
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {maybeVotes.length === 0 ? (
                              <span className="text-[11px] text-stone-400">아직 없음</span>
                            ) : (
                              maybeVotes.map((v) => (
                                <button
                                  key={v.id}
                                  type="button"
                                  onClick={() => !gath.isClosed && openVoteModal(gath, v)}
                                  className="px-2 py-0.5 rounded-lg bg-white border border-amber-200 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                                  title="클릭하여 투표 수정"
                                >
                                  {v.name}
                                </button>
                              ))
                            )}
                          </div>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-stone-100/80 border border-stone-200/80">
                          <div className="text-xs font-extrabold text-stone-700">
                            ❌ 불참 ({absentVotes.length}명)
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {absentVotes.length === 0 ? (
                              <span className="text-[11px] text-stone-400">아직 없음</span>
                            ) : (
                              absentVotes.map((v) => (
                                <button
                                  key={v.id}
                                  type="button"
                                  onClick={() => !gath.isClosed && openVoteModal(gath, v)}
                                  className="px-2 py-0.5 rounded-lg bg-white border border-stone-200 text-[11px] font-bold text-stone-600 hover:bg-stone-200"
                                  title="클릭하여 투표 수정"
                                >
                                  {v.name}
                                </button>
                              ))
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col justify-center">
                          <button
                            type="button"
                            disabled={gath.isClosed}
                            onClick={() => openVoteModal(gath)}
                            className={`w-full h-full min-h-[64px] rounded-2xl text-xs sm:text-sm font-extrabold shadow-xs transition-all flex flex-col items-center justify-center gap-1 ${
                              gath.isClosed
                                ? 'bg-stone-200 text-stone-500 cursor-not-allowed'
                                : 'bg-indigo-700 hover:bg-indigo-800 text-white'
                            }`}
                          >
                            <span>🗳️ 참석 여부 & 가능 시간 투표</span>
                            <span className="text-[10px] font-medium opacity-85">
                              (이름 클릭 시 언제든 수정 가능)
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* 실시간 시간대별 종합 대시보드 */}
                      <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-stone-200/80 space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-xs sm:text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                            <Clock className="w-4 h-4 text-indigo-700" />
                            <span>시간대별 참석 가능 인원 실시간 대시보드 (시간 클릭 시 명단·메모 표시)</span>
                          </h4>

                          {bestSlots.length > 0 && (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400/25 text-amber-950 border border-amber-400/60 text-xs font-extrabold">
                              🔥 최다 참석 추천 시간대: {bestSlots.join(', ')} ({maxCount}명)
                            </span>
                          )}
                        </div>

                        <div className="space-y-2">
                          {slotStats.map(({ slot, count, voters }) => {
                            const isBest = maxCount > 0 && count === maxCount;
                            const barPercent =
                              maxCount > 0
                                ? Math.round((count / Math.max(maxCount, 1)) * 100)
                                : 0;
                            const slotKey = `${gath.id}_${slot}`;
                            const isExpanded = !!expandedSlotMap[slotKey];

                            return (
                              <div
                                key={slot}
                                className={`rounded-2xl border transition-all ${
                                  isBest
                                    ? 'bg-amber-50/80 border-amber-300'
                                    : 'bg-white border-stone-200/80'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedSlotMap((prev) => ({
                                      ...prev,
                                      [slotKey]: !prev[slotKey]
                                    }))
                                  }
                                  className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left"
                                >
                                  <span
                                    className={`w-14 text-xs sm:text-sm font-extrabold shrink-0 ${
                                      isBest ? 'text-amber-950' : 'text-stone-800'
                                    }`}
                                  >
                                    {slot}
                                  </span>

                                  <div className="flex-1 h-5 rounded-full bg-stone-100 overflow-hidden relative">
                                    <div
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        isBest
                                          ? 'bg-gradient-to-r from-amber-500 to-indigo-700'
                                          : 'bg-indigo-600'
                                      }`}
                                      style={{ width: `${barPercent}%` }}
                                    />
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {isBest && (
                                      <span className="hidden sm:inline px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[10px] font-extrabold">
                                        🔥 최다 추천
                                      </span>
                                    )}
                                    <span className="text-xs font-extrabold text-stone-800 w-10 text-right">
                                      {count}명
                                    </span>
                                    <ChevronDown
                                      className={`w-4 h-4 text-stone-400 transition-transform ${
                                        isExpanded ? 'rotate-180' : ''
                                      }`}
                                    />
                                  </div>
                                </button>

                                {isExpanded && (
                                  <div className="px-4 pb-3 pt-1 border-t border-stone-100 text-xs space-y-1.5">
                                    {voters.length === 0 ? (
                                      <p className="text-stone-400">
                                        이 시간대에 참석 가능하다고 표시한 인원이 없습니다.
                                      </p>
                                    ) : (
                                      <div className="flex flex-wrap gap-1.5">
                                        {voters.map((v) => (
                                          <span
                                            key={v.id}
                                            className={`px-2.5 py-1 rounded-xl border font-bold ${
                                              v.status === 'maybe'
                                                ? 'bg-amber-50 text-amber-900 border-amber-200'
                                                : 'bg-indigo-50 text-indigo-900 border-indigo-200'
                                            }`}
                                          >
                                            {v.name}
                                            {v.status === 'maybe' ? ' (미정)' : ''}
                                            {v.memo ? ` · "${v.memo}"` : ''}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================================================================
            탭 4: 청년부원 & ⚙️ 그룹·역할 관리
           ================================================================== */}
        {activeTab === 'members' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-stone-200/90 shadow-xs">
              <div>
                <h2 className="text-xl font-extrabold text-stone-900 flex items-center gap-2">
                  <Users className="w-6 h-6 text-indigo-700" />
                  <span>삼성교회 청년부원 명부 ({members.length}명)</span>
                </h2>
                <p className="text-xs sm:text-sm text-stone-500 mt-1">
                  소그룹(셀)과 역할을 자유롭게 추가·이름 변경·삭제할 수 있으며, 명단은 예배 소감과 모임 투표에 연동됩니다.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingGroupTarget(null);
                    setEditingRoleTarget(null);
                    setIsGroupRoleModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 text-xs sm:text-sm font-extrabold transition-colors flex items-center gap-1.5 shadow-xs"
                >
                  <Settings className="w-4 h-4 text-amber-700" />
                  <span>⚙️ 그룹·역할 관리</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyFilteredRoster}
                  className="px-4 py-2.5 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs sm:text-sm font-bold transition-colors flex items-center gap-1.5"
                >
                  <Copy className="w-4 h-4" />
                  <span>전체 명단 카톡 복사</span>
                </button>
                <button
                  type="button"
                  onClick={openNewMemberModal}
                  className="px-5 py-2.5 rounded-2xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs sm:text-sm font-extrabold shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>청년부원 등록</span>
                </button>
              </div>
            </div>

            {/* 검색 & 소그룹·역할 필터 */}
            <div className="bg-white p-4 sm:p-5 rounded-3xl border border-stone-200/90 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="이름, 또래(예: 00또래), 소그룹, 역할, 한줄 소개 검색..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-stone-200 text-sm focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="px-3.5 py-2.5 rounded-2xl border border-stone-200 text-sm bg-stone-50 focus:outline-none focus:border-indigo-600 font-bold"
                  >
                    {roleFilterOptions.map((r) => (
                      <option key={r} value={r}>
                        {r === '전체'
                          ? '모든 역할 보기'
                          : `${r} (${members.filter((m) => m.role === r).length})`}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setManageTab('roles');
                      setIsGroupRoleModalOpen(true);
                    }}
                    className="px-3 py-2.5 rounded-2xl bg-stone-100 hover:bg-indigo-50 text-stone-700 hover:text-indigo-800 border border-stone-200 text-xs font-bold shrink-0"
                  >
                    역할 편집
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {smallGroupFilterOptions.map((grp) => {
                    const count =
                      grp === '전체'
                        ? members.length
                        : members.filter((m) => (m.group || '미배정') === grp).length;
                    return (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setGroupFilter(grp)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition-all flex items-center gap-1 ${
                          groupFilter === grp
                            ? 'bg-indigo-800 text-white shadow-xs'
                            : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                        }`}
                      >
                        <span>{grp}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                            groupFilter === grp
                              ? 'bg-white/20 text-white'
                              : 'bg-stone-200/90 text-stone-600'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setManageTab('groups');
                    setIsGroupRoleModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-extrabold whitespace-nowrap shrink-0 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>그룹 편집</span>
                </button>
              </div>
            </div>

            {/* 부원 카드 목록 */}
            {filteredMembers.length === 0 ? (
              <div className="bg-white p-12 rounded-3xl border border-stone-200 text-center space-y-2">
                <p className="text-sm font-bold text-stone-500">
                  조건에 해당하는 청년부원이 없습니다.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredMembers.map((m) => (
                  <div
                    key={m.id}
                    className="bg-white p-5 rounded-3xl border border-stone-200/90 shadow-xs flex flex-col justify-between space-y-4 hover:border-indigo-300 transition-all"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-800 border border-indigo-200/60 flex items-center justify-center font-extrabold text-base shrink-0">
                            {(m.name || '?').slice(0, 1)}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h3 className="text-base font-extrabold text-stone-900">
                                {m.name}
                              </h3>
                              {m.peerAge && (
                                <span className="text-xs font-bold text-stone-500">
                                  ({m.peerAge})
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-stone-700 text-[11px] font-bold">
                                {m.group || '미배정'}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold border ${getRoleBadgeStyle(
                                  m.role
                                )}`}
                              >
                                {m.role || '부원'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleCopySingleMember(m)}
                            className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 hover:text-indigo-700"
                            title="개별 프로필 공유 복사"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditMemberModal(m)}
                            className="p-1.5 rounded-xl text-stone-400 hover:bg-stone-100 hover:text-indigo-700"
                            title="수정"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(m)}
                            className="p-1.5 rounded-xl text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                            title="삭제"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {m.intro && (
                        <p className="text-xs text-stone-600 bg-[#FAF8F5] p-3 rounded-2xl border border-stone-100 leading-relaxed">
                          “{m.intro}”
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-stone-500 pt-2 border-t border-stone-100">
                      <span>{m.birthday ? `🎂 생일: ${m.birthday}` : '생일 미입력'}</span>
                      <span>{m.phone || ''}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================================================================
            탭 5: 중보기도 (실명/익명 등록, 🙏 함께 기도합니다 카운트, ✨ 기도응답 토글)
           ================================================================== */}
        {activeTab === 'prayers' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-stone-200/90 shadow-xs">
              <div>
                <h2 className="text-xl font-extrabold text-stone-900 flex items-center gap-2">
                  <Heart className="w-6 h-6 text-rose-600" />
                  <span>삼성교회 청년부 중보기도 나눔터</span>
                </h2>
                <p className="text-xs sm:text-sm text-stone-500 mt-1">
                  서로의 기도제목을 놓고 함께 기도하며, 응답받은 기도는 ‘✨ 기도응답’으로 기쁨을 나눕니다.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewPrayerModal}
                className="px-5 py-2.5 rounded-2xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs sm:text-sm font-extrabold shadow-xs flex items-center gap-1.5 self-start sm:self-auto shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>기도제목 올리기</span>
              </button>
            </div>

            {prayers.length === 0 ? (
              <div className="bg-white p-12 rounded-3xl border border-stone-200 text-center space-y-3">
                <p className="text-sm font-bold text-stone-500">
                  등록된 중보기도 제목이 없습니다.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {prayers.map((prayer) => (
                  <div
                    key={prayer.id}
                    className={`p-6 rounded-3xl border shadow-xs flex flex-col justify-between space-y-4 transition-all ${
                      prayer.isAnswered
                        ? 'bg-amber-50/40 border-amber-300'
                        : 'bg-white border-stone-200/90'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${
                              prayer.isAnonymous
                                ? 'bg-stone-100 text-stone-700'
                                : 'bg-rose-50 text-rose-800 border border-rose-200/70'
                            }`}
                          >
                            {prayer.author}
                          </span>
                          {prayer.isAnswered && (
                            <span className="px-2.5 py-1 rounded-full bg-amber-400 text-stone-950 text-xs font-extrabold flex items-center gap-1">
                              <Sparkles className="w-3 h-3" />
                              ✨ 기도응답!
                            </span>
                          )}
                          <span className="text-xs text-stone-400">{prayer.date}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeletePrayer(prayer)}
                          className="p-1.5 rounded-xl text-stone-300 hover:text-rose-600 hover:bg-rose-50"
                          title="삭제"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="text-sm text-stone-700 whitespace-pre-line leading-relaxed">
                        {prayer.content}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handlePrayTogether(prayer)}
                        className="px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-extrabold flex items-center gap-1.5 transition-transform active:scale-95"
                      >
                        <span>🙏 함께 기도합니다</span>
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px]">
                          {prayer.prayCount || 0}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTogglePrayerAnswered(prayer)}
                        className={`px-3 py-1.5 rounded-full text-xs font-extrabold border transition-colors ${
                          prayer.isAnswered
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-stone-100 hover:bg-amber-50 text-stone-600 hover:text-amber-900 border-stone-200'
                        }`}
                      >
                        {prayer.isAnswered ? '✨ 응답 완료됨' : '✨ 기도응답 표시'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {activeTab === 'gallery' && (
  <PhotoGallerySection
    db={db}
    currentUserName={members?.[0]?.name || ''}
  />
)}
        {activeTab === 'notices' && (
  <NoticeSection
    db={db}
    currentUserName={members?.[0]?.name || ''}
  />
)}
      </main>

      {/* 모바일 하단 네비게이션 바 */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-stone-200 px-2 py-1.5">
        <div className="grid grid-cols-5 gap-1">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive ? 'text-indigo-800 font-extrabold' : 'text-stone-400 font-semibold'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px]">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ====================================================================
          모달 1: 표어 & 주제 말씀 수정 모달
         ==================================================================== */}
      {isMottoModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-stone-900">
                청년부 표어 & 주제 말씀 수정
              </h3>
              <button
                type="button"
                onClick={() => setIsMottoModalOpen(false)}
                className="p-2 rounded-xl text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMotto} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">청년부 표어</label>
                <input
                  type="text"
                  value={mottoForm.motto}
                  onChange={(e) => setMottoForm({ ...mottoForm, motto: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">주제 말씀 본문</label>
                <textarea
                  rows={3}
                  value={mottoForm.verseText}
                  onChange={(e) => setMottoForm({ ...mottoForm, verseText: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">말씀 구절 출처</label>
                <input
                  type="text"
                  value={mottoForm.verseRef}
                  onChange={(e) => setMottoForm({ ...mottoForm, verseRef: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsMottoModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold"
                >
                  저장하기
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================
          모달 2: 공식 공유 사이트 주소(siteUrl) 설정 모달
         ==================================================================== */}
      {isUrlModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
                <Link2 className="w-5 h-5 text-indigo-700" />
                <span>공식 공유 사이트 주소 설정</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsUrlModalOpen(false)}
                className="p-2 rounded-xl text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              Vercel 등에 배포 완료된 정식 주소(예: <code>https://samsung-youth.vercel.app</code>)를 저장해 두면, 모든 카톡 공유 메시지 하단에 해당 링크가 자동으로 첨부됩니다.
            </p>

            <form onSubmit={handleSaveSiteUrl} className="space-y-4">
              <input
                type="url"
                placeholder="https://samsung-youth.vercel.app"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-indigo-600"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsUrlModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold"
                >
                  주소 저장
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================
          모달 3: 예배 말씀 요약 등록 / 수정 모달
         ==================================================================== */}
      {isSermonModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-stone-900">
                {editingSermon ? '예배 말씀 요약 수정' : '새 예배 말씀 요약 등록'}
              </h3>
              <button
                type="button"
                onClick={() => setIsSermonModalOpen(false)}
                className="p-2 rounded-xl text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSermon} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">예배 일자</label>
                  <input
                    type="date"
                    value={sermonForm.date}
                    onChange={(e) => setSermonForm({ ...sermonForm, date: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">예배 구분</label>
                  <input
                    type="text"
                    placeholder="청년부 주일예배"
                    value={sermonForm.serviceType}
                    onChange={(e) =>
                      setSermonForm({ ...sermonForm, serviceType: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">설교자</label>
                  <input
                    type="text"
                    placeholder="담임목사님"
                    value={sermonForm.preacher}
                    onChange={(e) => setSermonForm({ ...sermonForm, preacher: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">설교 제목 *</label>
                  <input
                    type="text"
                    required
                    placeholder="설교 제목 입력"
                    value={sermonForm.title}
                    onChange={(e) => setSermonForm({ ...sermonForm, title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">성경 본문</label>
                  <input
                    type="text"
                    placeholder="예: 이사야 43:18-21"
                    value={sermonForm.scripture}
                    onChange={(e) => setSermonForm({ ...sermonForm, scripture: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  핵심 말씀 요약 *
                </label>
                <textarea
                  rows={5}
                  required
                  placeholder="예배 말씀 핵심 내용을 정리해 적어주세요."
                  value={sermonForm.summary}
                  onChange={(e) => setSermonForm({ ...sermonForm, summary: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  삶의 적용 포인트 (선택)
                </label>
                <textarea
                  rows={2}
                  placeholder="이번 한 주간 함께 실천할 적용 포인트"
                  value={sermonForm.application}
                  onChange={(e) => setSermonForm({ ...sermonForm, application: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSermonModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold"
                >
                  {editingSermon ? '수정 저장' : '예배 요약 등록'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================
          모달 4: 모임 개설 / 수정 모달 & 참석 시간 투표 모달
         ==================================================================== */}
      {isGatheringModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-stone-900">
                {editingGathering ? '모임 정보 수정' : '새 모임 & 참석 시간 투표 만들기'}
              </h3>
              <button
                type="button"
                onClick={() => setIsGatheringModalOpen(false)}
                className="p-2 rounded-xl text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGathering} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">모임명 *</label>
                <input
                  type="text"
                  required
                  placeholder="예: 셀리더 모임, 청년부 저녁 교제, 찬양팀 연습"
                  value={gatheringForm.title}
                  onChange={(e) => setGatheringForm({ ...gatheringForm, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">날짜</label>
                  <input
                    type="date"
                    value={gatheringForm.date}
                    onChange={(e) => setGatheringForm({ ...gatheringForm, date: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">장소</label>
                  <input
                    type="text"
                    placeholder="예: 삼성교회 청년부실"
                    value={gatheringForm.location}
                    onChange={(e) =>
                      setGatheringForm({ ...gatheringForm, location: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-[#FAF8F5] border border-stone-200/80">
                <div>
                  <label className="block text-[11px] font-bold text-stone-600 mb-1">
                    시작 후보시간
                  </label>
                  <select
                    value={gatheringForm.startHour}
                    onChange={(e) =>
                      setGatheringForm({
                        ...gatheringForm,
                        startHour: Number(e.target.value)
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold"
                  >
                    {Array.from({ length: 18 }, (_, i) => i + 6).map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-600 mb-1">
                    종료 후보시간
                  </label>
                  <select
                    value={gatheringForm.endHour}
                    onChange={(e) =>
                      setGatheringForm({
                        ...gatheringForm,
                        endHour: Number(e.target.value)
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold"
                  >
                    {Array.from({ length: 18 }, (_, i) => i + 6).map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-600 mb-1">
                    시간 간격
                  </label>
                  <select
                    value={gatheringForm.intervalMinutes}
                    onChange={(e) =>
                      setGatheringForm({
                        ...gatheringForm,
                        intervalMinutes: Number(e.target.value)
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-bold"
                  >
                    <option value={60}>1시간 단위</option>
                    <option value={30}>30분 단위</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  공지 메모 (선택)
                </label>
                <textarea
                  rows={2}
                  placeholder="모임 안내사항이나 준비물 등을 적어주세요."
                  value={gatheringForm.description}
                  onChange={(e) =>
                    setGatheringForm({ ...gatheringForm, description: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsGatheringModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold"
                >
                  {editingGathering ? '수정 저장' : '모임 투표 개설'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 부원 참석 & 가능 시간 투표 모달 */}
      {votingGathering && (
        <div className="fixed inset-0 z-50 bg-stone-950/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-4 my-8">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs font-extrabold text-indigo-700">
                  {votingGathering.date} · {votingGathering.location}
                </span>
                <h3 className="text-lg font-extrabold text-stone-900 mt-0.5">
                  {votingGathering.title} 투표
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVotingGathering(null)}
                className="p-2 rounded-xl text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const modalSlots = generateTimeSlots(
                votingGathering.startHour,
                votingGathering.endHour,
                votingGathering.intervalMinutes
              );

              return (
                <form onSubmit={handleSubmitVote} className="space-y-4">
                  {/* 1. 부원 선택 또는 직접 입력 */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-stone-600">
                      1. 본인 이름 선택 (기존 투표 내역이 있으면 자동으로 불러옵니다)
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={voteForm.selectedMember}
                        onChange={(e) => handleVoteMemberSelectChange(e.target.value)}
                        className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm font-bold bg-white"
                      >
                        {memberSelectOptions.map((opt) => (
                          <option key={opt.id} value={opt.label}>
                            {opt.label} — {opt.group}
                          </option>
                        ))}
                        <option value="__custom__">+ 명단에 없음 (직접 이름 입력)</option>
                      </select>

                      {(voteForm.selectedMember === '__custom__' ||
                        memberSelectOptions.length === 0) && (
                        <input
                          type="text"
                          placeholder="이름 직접 입력"
                          value={voteForm.customName}
                          onChange={(e) =>
                            setVoteForm({
                              ...voteForm,
                              selectedMember: '__custom__',
                              customName: e.target.value
                            })
                          }
                          className="w-36 px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm font-bold"
                        />
                      )}
                    </div>
                  </div>

                  {/* 2. 참석 여부 선택 */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-stone-600">
                      2. 참석 여부 선택
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        {
                          id: 'attend',
                          label: '✅ 참석',
                          activeClass: 'bg-indigo-700 text-white border-indigo-700'
                        },
                        {
                          id: 'maybe',
                          label: '🤔 미정(조율)',
                          activeClass: 'bg-amber-400 text-stone-950 border-amber-500'
                        },
                        {
                          id: 'absent',
                          label: '❌ 불참',
                          activeClass: 'bg-stone-700 text-white border-stone-700'
                        }
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setVoteForm({ ...voteForm, status: opt.id })}
                          className={`py-2.5 rounded-xl border text-xs sm:text-sm font-extrabold transition-all ${
                            voteForm.status === opt.id
                              ? opt.activeClass
                              : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 3. 가능 시간대 다중 클릭 + 원클릭 빠른 선택 */}
                  {voteForm.status !== 'absent' && (
                    <div className="space-y-3 p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200/80">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-extrabold text-stone-800">
                          3. 그날 참석 가능한 시간대 선택 ({voteForm.availableTimes.length}개 선택됨)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setVoteForm({ ...voteForm, availableTimes: [...modalSlots] })
                            }
                            className="px-2 py-1 rounded-lg bg-indigo-100 text-indigo-800 text-[11px] font-bold"
                          >
                            전체 가능
                          </button>
                          <button
                            type="button"
                            onClick={() => setVoteForm({ ...voteForm, availableTimes: [] })}
                            className="px-2 py-1 rounded-lg bg-stone-200 text-stone-700 text-[11px] font-bold"
                          >
                            초기화
                          </button>
                        </div>
                      </div>

                      {/* 원클릭 빠른 선택 버튼 & 드롭다운 */}
                      <div className="flex flex-col sm:flex-row gap-2">
                        <select
                          value={quickStartSlot}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuickStartSlot(val);
                            if (val) {
                              const idx = modalSlots.indexOf(val);
                              if (idx >= 0) {
                                setVoteForm((prev) => ({
                                  ...prev,
                                  availableTimes: modalSlots.slice(idx)
                                }));
                              }
                            }
                          }}
                          className="flex-1 px-2.5 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-bold text-indigo-900"
                        >
                          <option value="">시작 시간 선택 (또는 아래 시간 버튼 클릭)...</option>
                          {modalSlots.map((s) => (
                            <option key={s} value={s}>
                              {s} 도착 가능
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => handleQuickFillFromEarliestSelected(modalSlots)}
                          className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-stone-950 text-xs font-extrabold shrink-0 shadow-xs"
                        >
                          ⚡ 선택한 시간부터 끝까지 가능
                        </button>
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-1">
                        {modalSlots.map((slot) => {
                          const selected = voteForm.availableTimes.includes(slot);
                          return (
                            <button
                              key={slot}
                              type="button"
                              onClick={() => handleToggleVoteSlot(slot)}
                              className={`py-2 rounded-xl text-xs font-extrabold border transition-all flex items-center justify-center gap-1 ${
                                selected
                                  ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                                  : 'bg-white text-stone-700 border-stone-200 hover:border-indigo-300'
                              }`}
                            >
                              {selected && <Check className="w-3 h-3" />}
                              <span>{slot}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 4. 도착 예정 메모 */}
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">
                      도착 예정 메모 (선택)
                    </label>
                    <input
                      type="text"
                      placeholder="예: 퇴근 후 6시 반쯤 도착합니다! / 저녁식사만 참석해요"
                      value={voteForm.memo}
                      onChange={(e) => setVoteForm({ ...voteForm, memo: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setVotingGathering(null)}
                      className="px-4 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold"
                    >
                      취소
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold"
                    >
                      투표 저장하기
                    </button>
                  </div>
                </form>
              );
            })()}
          </div>
        </div>
      )}

      {/* ====================================================================
          모달 5: 청년부원 등록 / 수정 모달
         ==================================================================== */}
      {isMemberModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-stone-900">
                {editingMember ? '청년부원 프로필 수정' : '새 청년부원 직접 등록'}
              </h3>
              <button
                type="button"
                onClick={() => setIsMemberModalOpen(false)}
                className="p-2 rounded-xl text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">이름 *</label>
                  <input
                    type="text"
                    required
                    placeholder="예: 김은혜"
                    value={memberForm.name}
                    onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    기수 / 또래
                  </label>
                  <input
                    type="text"
                    placeholder="예: 00또래, 25기"
                    value={memberForm.peerAge}
                    onChange={(e) => setMemberForm({ ...memberForm, peerAge: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-stone-600">소그룹(셀)</label>
                    <button
                      type="button"
                      onClick={() => {
                        setManageTab('groups');
                        setIsGroupRoleModalOpen(true);
                      }}
                      className="text-[11px] font-extrabold text-indigo-700 hover:underline flex items-center gap-0.5"
                    >
                      <Settings className="w-3 h-3" /> 그룹 관리
                    </button>
                  </div>
                  <select
                    value={memberForm.group}
                    onChange={(e) => setMemberForm({ ...memberForm, group: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm bg-white"
                  >
                    {managedGroups.map((grp) => (
                      <option key={grp} value={grp}>
                        {grp}
                      </option>
                    ))}
                    <option value="미배정">미배정</option>
                    {memberForm.group &&
                      memberForm.group !== '미배정' &&
                      !managedGroups.includes(memberForm.group) && (
                        <option value={memberForm.group}>{memberForm.group}</option>
                      )}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-stone-600">역할</label>
                    <button
                      type="button"
                      onClick={() => {
                        setManageTab('roles');
                        setIsGroupRoleModalOpen(true);
                      }}
                      className="text-[11px] font-extrabold text-indigo-700 hover:underline flex items-center gap-0.5"
                    >
                      <Settings className="w-3 h-3" /> 역할 관리
                    </button>
                  </div>
                  <select
                    value={memberForm.role}
                    onChange={(e) => setMemberForm({ ...memberForm, role: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm bg-white"
                  >
                    {managedRoles.map((r) => (
                      <option key={r.name} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                    {memberForm.role &&
                      !managedRoles.some((r) => r.name === memberForm.role) && (
                        <option value={memberForm.role}>{memberForm.role}</option>
                      )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    생일 (MM-DD)
                  </label>
                  <input
                    type="text"
                    placeholder="예: 12-25"
                    value={memberForm.birthday}
                    onChange={(e) => setMemberForm({ ...memberForm, birthday: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    연락처 (선택)
                  </label>
                  <input
                    type="text"
                    placeholder="예: 010-0000-0000"
                    value={memberForm.phone}
                    onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">한줄 소개</label>
                <textarea
                  rows={2}
                  placeholder="반가운 인사말이나 관심사를 적어주세요!"
                  value={memberForm.intro}
                  onChange={(e) => setMemberForm({ ...memberForm, intro: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsMemberModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold"
                >
                  {editingMember ? '수정 저장' : '부원 등록'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================
          모달 5-2: ⚙️ 그룹·역할 실시간 관리 모달
         ==================================================================== */}
      {isGroupRoleModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl space-y-5 my-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-extrabold text-stone-900 flex items-center gap-2">
                  <Settings className="w-5 h-5 text-indigo-700" />
                  <span>⚙️ 그룹·역할 실시간 관리</span>
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  그룹명·역할명을 변경하거나 삭제하면 소속 부원 데이터도 실시간 DB에서 일괄 자동 업데이트됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingGroupTarget(null);
                  setEditingRoleTarget(null);
                  setIsGroupRoleModalOpen(false);
                }}
                className="p-2 rounded-xl text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-stone-100 p-1.5 rounded-2xl">
              <button
                type="button"
                onClick={() => setManageTab('groups')}
                className={`py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
                  manageTab === 'groups'
                    ? 'bg-white text-indigo-800 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                소그룹(셀) 관리 ({managedGroups.length})
              </button>
              <button
                type="button"
                onClick={() => setManageTab('roles')}
                className={`py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
                  manageTab === 'roles'
                    ? 'bg-white text-indigo-800 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                역할 · 배지 관리 ({managedRoles.length})
              </button>
            </div>

            {/* 소그룹 관리 탭 */}
            {manageTab === 'groups' && (
              <div className="space-y-4">
                <form onSubmit={handleAddSmallGroup} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="새 소그룹 이름 입력 (예: 기쁨셀, 1목장, 찬양셀)"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-indigo-600"
                  />
                  <button
                    type="submit"
                    disabled={isBatchUpdating}
                    className="px-4 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs sm:text-sm font-extrabold shrink-0 flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    <span>그룹 추가</span>
                  </button>
                </form>

                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {managedGroups.length === 0 ? (
                    <p className="text-xs text-stone-400 text-center py-6">
                      등록된 소그룹이 없습니다. 위에서 새 그룹을 추가해 보세요!
                    </p>
                  ) : (
                    managedGroups.map((grp) => {
                      const memberCount = members.filter((m) => m.group === grp).length;
                      const isEditing = editingGroupTarget?.oldName === grp;

                      return (
                        <div
                          key={grp}
                          className="p-3 rounded-2xl bg-[#FAF8F5] border border-stone-200/80 flex items-center justify-between gap-2"
                        >
                          {isEditing ? (
                            <div className="flex-1 flex items-center gap-2">
                              <input
                                type="text"
                                autoFocus
                                value={editingGroupTarget.newName}
                                onChange={(e) =>
                                  setEditingGroupTarget({
                                    ...editingGroupTarget,
                                    newName: e.target.value
                                  })
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleRenameSmallGroup(grp);
                                  } else if (e.key === 'Escape') {
                                    setEditingGroupTarget(null);
                                  }
                                }}
                                className="flex-1 px-3 py-1.5 rounded-xl border border-indigo-400 bg-white text-sm font-bold focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={isBatchUpdating}
                                onClick={() => handleRenameSmallGroup(grp)}
                                className="px-3 py-1.5 rounded-xl bg-indigo-700 text-white text-xs font-bold shrink-0"
                              >
                                변경 저장
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingGroupTarget(null)}
                                className="px-2.5 py-1.5 rounded-xl bg-stone-200 text-stone-700 text-xs font-semibold shrink-0"
                              >
                                취소
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200/70 text-xs font-extrabold truncate">
                                  {grp}
                                </span>
                                <span className="text-xs text-stone-500 font-medium shrink-0">
                                  소속 부원{' '}
                                  <strong className="text-stone-800">{memberCount}명</strong>
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingGroupTarget({ oldName: grp, newName: grp })
                                  }
                                  className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 text-stone-700 hover:text-indigo-800 border border-stone-200 text-xs font-bold flex items-center gap-1"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>이름 변경</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBatchUpdating}
                                  onClick={() => handleDeleteSmallGroup(grp)}
                                  className="p-1.5 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                                  title="그룹 삭제"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/70 text-[11px] sm:text-xs text-amber-950 leading-relaxed">
                  💡 그룹명을 수정하면 소속 부원들의 그룹명도 자동 업데이트되며, 그룹 삭제 시 부원들은 <strong>‘미배정’</strong>으로 안전하게 전환됩니다.
                </div>
              </div>
            )}

            {/* 역할 및 7가지 배지 색상 관리 탭 */}
            {manageTab === 'roles' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddRole}
                  className="p-4 rounded-2xl bg-[#FAF8F5] border border-stone-200/80 space-y-3"
                >
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="새 역할 이름 입력 (예: 교역자, 찬양팀, 총무, 새가족팀)"
                      value={newRoleName}
                      onChange={(e) => setNewRoleName(e.target.value)}
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-sm focus:outline-none focus:border-indigo-600"
                    />
                    <button
                      type="submit"
                      disabled={isBatchUpdating}
                      className="px-4 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs sm:text-sm font-extrabold shrink-0 flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      <span>역할 추가</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-stone-600 mr-1">
                      배지 색상 테마:
                    </span>
                    {ROLE_COLOR_THEMES.map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setNewRoleColor(theme.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1.5 ${
                          theme.badgeClass
                        } ${
                          newRoleColor === theme.id
                            ? 'ring-2 ring-indigo-600 ring-offset-1 scale-105'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${theme.dotClass}`} />
                        <span>{theme.label}</span>
                      </button>
                    ))}
                  </div>
                </form>

                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {managedRoles.map((roleObj) => {
                    const memberCount = members.filter((m) => m.role === roleObj.name).length;
                    const isEditing = editingRoleTarget?.oldName === roleObj.name;
                    const badgeStyle = getRoleBadgeStyle(roleObj.name);

                    return (
                      <div
                        key={roleObj.name}
                        className="p-3 rounded-2xl bg-[#FAF8F5] border border-stone-200/80 space-y-2.5"
                      >
                        {isEditing ? (
                          <div className="space-y-2.5">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                autoFocus
                                value={editingRoleTarget.newName}
                                onChange={(e) =>
                                  setEditingRoleTarget({
                                    ...editingRoleTarget,
                                    newName: e.target.value
                                  })
                                }
                                className="flex-1 px-3 py-1.5 rounded-xl border border-indigo-400 bg-white text-sm font-bold focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={isBatchUpdating}
                                onClick={() => handleUpdateRole(roleObj.name)}
                                className="px-3 py-1.5 rounded-xl bg-indigo-700 text-white text-xs font-bold shrink-0"
                              >
                                저장
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingRoleTarget(null)}
                                className="px-2.5 py-1.5 rounded-xl bg-stone-200 text-stone-700 text-xs font-semibold shrink-0"
                              >
                                취소
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {ROLE_COLOR_THEMES.map((theme) => (
                                <button
                                  key={theme.id}
                                  type="button"
                                  onClick={() =>
                                    setEditingRoleTarget({
                                      ...editingRoleTarget,
                                      color: theme.id
                                    })
                                  }
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                    theme.badgeClass
                                  } ${
                                    editingRoleTarget.color === theme.id
                                      ? 'ring-2 ring-indigo-600'
                                      : 'opacity-70'
                                  }`}
                                >
                                  {theme.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border ${badgeStyle}`}
                              >
                                {roleObj.name}
                              </span>
                              <span className="text-xs text-stone-500 font-medium">
                                해당 인원{' '}
                                <strong className="text-stone-800">{memberCount}명</strong>
                              </span>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingRoleTarget({
                                    oldName: roleObj.name,
                                    newName: roleObj.name,
                                    color: roleObj.color || 'slate'
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 text-stone-700 hover:text-indigo-800 border border-stone-200 text-xs font-bold flex items-center gap-1"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>이름·색상 수정</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBatchUpdating}
                                onClick={() => handleDeleteRole(roleObj.name)}
                                className="p-1.5 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                                title="역할 삭제"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/70 text-[11px] sm:text-xs text-indigo-950 leading-relaxed">
                  💡 역할을 삭제해도 부원 프로필은 유지되며, 기본 역할(<strong>‘부원’</strong> 등)로 안전하게 자동 전환됩니다.
                </div>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  setEditingGroupTarget(null);
                  setEditingRoleTarget(null);
                  setIsGroupRoleModalOpen(false);
                }}
                className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs sm:text-sm font-extrabold"
              >
                관리 완료
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          모달 6: 중보기도 등록 모달
         ==================================================================== */}
      {isPrayerModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-stone-900">중보기도 제목 나누기</h3>
              <button
                type="button"
                onClick={() => setIsPrayerModalOpen(false)}
                className="p-2 rounded-xl text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePrayer} className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-600">작성자</label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prayerForm.isAnonymous}
                      onChange={(e) =>
                        setPrayerForm({ ...prayerForm, isAnonymous: e.target.checked })
                      }
                      className="rounded border-stone-300"
                    />
                    <span>익명으로 올리기</span>
                  </label>
                </div>

                {!prayerForm.isAnonymous && (
                  <div className="flex gap-2">
                    <select
                      value={prayerForm.selectedMember}
                      onChange={(e) =>
                        setPrayerForm({ ...prayerForm, selectedMember: e.target.value })
                      }
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm bg-white font-bold"
                    >
                      {memberSelectOptions.map((opt) => (
                        <option key={opt.id} value={opt.label}>
                          {opt.label}
                        </option>
                      ))}
                      <option value="__custom__">+ 직접 이름 입력</option>
                    </select>

                    {(prayerForm.selectedMember === '__custom__' ||
                      memberSelectOptions.length === 0) && (
                      <input
                        type="text"
                        placeholder="이름 입력"
                        value={prayerForm.customName}
                        onChange={(e) =>
                          setPrayerForm({
                            ...prayerForm,
                            selectedMember: '__custom__',
                            customName: e.target.value
                          })
                        }
                        className="w-36 px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                      />
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  기도제목 내용 *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="함께 기도하고 싶은 제목을 편하게 적어주세요."
                  value={prayerForm.content}
                  onChange={(e) => setPrayerForm({ ...prayerForm, content: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPrayerModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold"
                >
                  기도제목 등록
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================
          커스텀 삭제 확인 모달 (iframe 샌드박스 호환 100%)
         ==================================================================== */}
      {confirmModal && (
        <div className="fixed inset-0 z-[70] bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h4 className="text-base font-extrabold text-stone-900">{confirmModal.title}</h4>
            <p className="text-sm text-stone-600 leading-relaxed">{confirmModal.message}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                disabled={isBatchUpdating}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold"
              >
                취소
              </button>
              <button
                type="button"
                onClick={confirmModal.onConfirm}
                disabled={isBatchUpdating}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold"
              >
                {isBatchUpdating ? '처리 중...' : '삭제하기'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
