import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Volume2,
  VolumeX,
  CheckCheck,
  Trash2,
  RefreshCw,
  ShoppingBag,
  MessageSquare,
  Package,
  CreditCard,
  ShieldAlert,
  Store,
  Sparkles,
  Check,
  MailOpen,
  Play,
  Radio,
} from 'lucide-react';
import { AppNotification, useNotifications } from '../context/NotificationContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useToast } from '../context/ToastContext.js';
import { SoundCategory } from '../utils/notificationSound.js';

const FILTER_TABS = [
  { key: 'ALL', en: 'All', hi: 'सभी' },
  { key: 'UNREAD', en: 'Unread', hi: 'अपठित' },
  { key: 'ORDER', en: 'Orders', hi: 'ऑर्डर' },
  { key: 'SUPPORT', en: 'Support', hi: 'सपोर्ट' },
  { key: 'PRODUCT', en: 'Products', hi: 'प्रोडक्ट' },
  { key: 'PAYMENT', en: 'Payments', hi: 'पेमेंट' },
  { key: 'STOCK', en: 'Stock', hi: 'स्टॉक' },
  { key: 'SYSTEM', en: 'System', hi: 'सिस्टम' },
];

function getTypeBadge(type: string) {
  switch (type) {
    case 'ORDER':
      return { icon: <ShoppingBag className="w-4 h-4 text-emerald-600" />, cls: 'bg-emerald-50 border-emerald-200 text-emerald-700' };
    case 'SUPPORT':
      return { icon: <MessageSquare className="w-4 h-4 text-sky-600" />, cls: 'bg-sky-50 border-sky-200 text-sky-700' };
    case 'PRODUCT':
    case 'STOCK':
      return { icon: <Package className="w-4 h-4 text-amber-600" />, cls: 'bg-amber-50 border-amber-200 text-amber-700' };
    case 'PAYMENT':
    case 'REFUND':
    case 'SUBSCRIPTION':
      return { icon: <CreditCard className="w-4 h-4 text-teal-600" />, cls: 'bg-teal-50 border-teal-200 text-teal-700' };
    case 'SECURITY':
      return { icon: <ShieldAlert className="w-4 h-4 text-rose-600" />, cls: 'bg-rose-50 border-rose-200 text-rose-700' };
    case 'SHOP':
    case 'VERIFICATION':
      return { icon: <Store className="w-4 h-4 text-indigo-600" />, cls: 'bg-indigo-50 border-indigo-200 text-indigo-700' };
    default:
      return { icon: <Sparkles className="w-4 h-4 text-emerald-600" />, cls: 'bg-slate-50 border-slate-200 text-slate-700' };
  }
}

export const Notifications: React.FC = () => {
  const {
    notifications,
    unreadCount,
    connected,
    loading,
    soundPrefs,
    audioReady,
    pushPermission,
    refresh,
    markRead,
    markUnread,
    markAllRead,
    deleteNotification,
    updateSoundPrefs,
    enableSound,
    testSound,
    requestPushPermission,
  } = useNotifications();
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isHi = language === 'hi';
  const navigate = useNavigate();

  const [filter, setFilter] = useState('ALL');

  const filtered = notifications.filter((n) => {
    if (filter === 'UNREAD') return !n.isRead;
    if (filter === 'ALL') return true;
    return n.type === filter;
  });

  const handleOpenNotification = async (n: AppNotification) => {
    if (!n.isRead) {
      markRead(n.id).catch(() => {});
    }
    if (n.link) {
      navigate(n.link);
    }
  };

  const handleTest = async (cat: SoundCategory) => {
    const ok = await testSound(cat);
    if (ok) {
      showToast(isHi ? `${cat} साउंड टेस्ट सफल!` : `Played ${cat} alert sound`, 'success');
    } else {
      showToast(
        isHi ? 'ब्राउज़र ने साउंड ब्लॉक किया। कृपया दोबारा क्लिक करें।' : 'Browser blocked audio. Click again to allow sound.',
        'info'
      );
    }
  };

  const handlePush = async () => {
    const perm = await requestPushPermission();
    if (perm === 'granted') {
      showToast(isHi ? 'ब्राउज़र नोटिफिकेशन चालू हो गए!' : 'Browser notifications enabled!', 'success');
    } else if (perm === 'denied') {
      showToast(isHi ? 'ब्राउज़र सेटिंग्स में नोटिफिकेशन की अनुमति दें।' : 'Browser notifications were blocked.', 'info');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#059669] to-[#064E3B] text-white flex items-center justify-center shadow-md">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <span>{isHi ? 'सूचना केंद्र (Notification Center)' : 'Notification Center'}</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-xs font-extrabold">
                  {unreadCount}
                </span>
              )}
            </h1>
            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
              <span
                className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-400'}`}
              />
              <span>
                {connected
                  ? isHi
                    ? 'लाइव अपडेट्स चालू हैं'
                    : 'Real-time Socket.IO connected'
                  : isHi
                  ? 'पुनः कनेक्ट हो रहा है...'
                  : 'Offline / Reconnecting...'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => refresh()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isHi ? 'रिफ्रेश' : 'Refresh'}</span>
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllRead()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>{isHi ? 'सभी पढ़ा चिह्नित करें' : 'Mark All Read'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sound & Push Alert Settings Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {soundPrefs.enabled ? (
              <Volume2 className="w-5 h-5 text-emerald-600" />
            ) : (
              <VolumeX className="w-5 h-5 text-slate-400" />
            )}
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isHi ? 'साउंड और पुश अलर्ट सेटिंग्स' : 'Sound & Browser Push Alert Settings'}
              </h2>
              <p className="text-xs text-slate-500">
                {isHi
                  ? 'ऐप खुला होने पर नए ऑर्डर और सपोर्ट अलर्ट की आवाज़ सुनें।'
                  : 'Play distinct alert chimes while DukaanOS is open. Visual alerts stay active even if sound is blocked.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                if (!soundPrefs.enabled) {
                  await enableSound();
                  updateSoundPrefs({ enabled: true });
                } else {
                  updateSoundPrefs({ enabled: false });
                }
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                soundPrefs.enabled
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {soundPrefs.enabled
                ? isHi
                  ? 'साउंड चालू है'
                  : 'Sound Enabled'
                : isHi
                ? 'साउंड बंद है'
                : 'Sound Muted'}
            </button>

            {pushPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={handlePush}
                disabled={pushPermission === 'granted'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 disabled:opacity-70"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>
                  {pushPermission === 'granted'
                    ? isHi
                      ? 'पुश अलर्ट चालू'
                      : 'Browser Push Active'
                    : isHi
                    ? 'ब्राउज़र पुश चालू करें'
                    : 'Enable Browser Push'}
                </span>
              </button>
            )}
          </div>
        </div>

        {!audioReady && soundPrefs.enabled && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
            <span>
              {isHi
                ? 'ब्राउज़र नियम के अनुसार ऑडियो शुरू करने के लिए नीचे "Enable Audio" पर क्लिक करें।'
                : 'Browser autoplay policy requires one click before playing alert sounds.'}
            </span>
            <button
              type="button"
              onClick={() => handleTest('ORDER')}
              className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
            >
              {isHi ? 'ऑडियो चालू व टेस्ट करें' : 'Enable & Test Audio'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
          {/* Volume Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>{isHi ? 'आवाज़ (Volume)' : 'Alert Volume'}</span>
              <span className="font-mono">{Math.round(soundPrefs.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={soundPrefs.volume}
              onChange={(e) => updateSoundPrefs({ volume: Number(e.target.value) })}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>

          {/* Per-category toggles & Sound Test */}
          <div className="flex flex-wrap items-center gap-2">
            {(['ORDER', 'ADMIN_ORDER', 'SHOP_REGISTRATION', 'SUPPORT', 'GENERAL'] as SoundCategory[]).map((cat) => (
              <div
                key={cat}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <input
                  type="checkbox"
                  id={`sound-cat-${cat}`}
                  checked={soundPrefs.categories[cat]}
                  onChange={(e) =>
                    updateSoundPrefs({
                      categories: { ...soundPrefs.categories, [cat]: e.target.checked },
                    })
                  }
                  className="accent-emerald-600"
                />
                <label htmlFor={`sound-cat-${cat}`} className="font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  {cat}
                </label>
                <button
                  type="button"
                  onClick={() => handleTest(cat)}
                  title={`Test ${cat} sound`}
                  className="p-1 rounded-md text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-slate-700"
                >
                  <Play className="w-3 h-3 fill-current" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {FILTER_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
              filter === t.key
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-300'
            }`}
          >
            {isHi ? t.hi : t.en}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Bell className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
              {isHi ? 'इस श्रेणी में कोई सूचना नहीं है।' : 'No notifications in this filter.'}
            </p>
          </div>
        ) : (
          filtered.map((n) => {
            const badge = getTypeBadge(n.type);
            return (
              <div
                key={n.id}
                onClick={() => handleOpenNotification(n)}
                className={`p-4 sm:p-5 flex items-start gap-3.5 cursor-pointer transition-colors ${
                  n.isRead
                    ? 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    : 'bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/70'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center shrink-0">
                  {badge.icon}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}>
                      {n.type}
                    </span>
                    {!n.isRead && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                        {isHi ? 'नया' : 'NEW'}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{n.message}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {n.isRead ? (
                    <button
                      type="button"
                      onClick={() => markUnread(n.id)}
                      title={isHi ? 'अपठित करें' : 'Mark as unread'}
                      className="p-2 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50"
                    >
                      <MailOpen className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      title={isHi ? 'पढ़ा चिह्नित करें' : 'Mark as read'}
                      className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteNotification(n.id)}
                    title={isHi ? 'हटाएं' : 'Delete notification'}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default Notifications;
