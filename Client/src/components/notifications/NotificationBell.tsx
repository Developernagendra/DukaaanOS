import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Volume2,
  VolumeX,
  Trash2,
  ShoppingBag,
  MessageSquare,
  Package,
  CreditCard,
  ShieldAlert,
  Store,
  Sparkles,
} from 'lucide-react';
import { AppNotification, useNotifications } from '../../context/NotificationContext.js';
import { useLanguage } from '../../context/LanguageContext.js';

interface NotificationBellProps {
  /** Destination for "View all notifications" link */
  viewAllPath: string;
}

function getNotifIcon(type: string) {
  switch (type) {
    case 'ORDER':
      return <ShoppingBag className="w-4 h-4 text-emerald-600" />;
    case 'SUPPORT':
      return <MessageSquare className="w-4 h-4 text-sky-600" />;
    case 'PRODUCT':
    case 'STOCK':
      return <Package className="w-4 h-4 text-amber-600" />;
    case 'PAYMENT':
    case 'REFUND':
    case 'SUBSCRIPTION':
      return <CreditCard className="w-4 h-4 text-teal-600" />;
    case 'SECURITY':
      return <ShieldAlert className="w-4 h-4 text-rose-600" />;
    case 'SHOP':
    case 'VERIFICATION':
      return <Store className="w-4 h-4 text-indigo-600" />;
    default:
      return <Sparkles className="w-4 h-4 text-emerald-600" />;
  }
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ viewAllPath }) => {
  const {
    notifications,
    unreadCount,
    connected,
    soundPrefs,
    audioReady,
    markRead,
    markAllRead,
    deleteNotification,
    updateSoundPrefs,
    enableSound,
  } = useNotifications();
  const { language } = useLanguage();
  const isHi = language === 'hi';
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const handleOpenItem = async (n: AppNotification) => {
    if (!n.isRead) {
      markRead(n.id).catch(() => {});
    }
    setOpen(false);
    if (n.link) {
      navigate(n.link);
    } else {
      navigate(viewAllPath);
    }
  };

  const handleToggleSound = async () => {
    if (!soundPrefs.enabled) {
      await enableSound();
      updateSoundPrefs({ enabled: true });
    } else {
      updateSoundPrefs({ enabled: false });
    }
  };

  const latest = notifications.slice(0, 8);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={isHi ? 'सूचनाएं' : 'Notifications'}
        title={isHi ? 'सूचनाएं' : 'Notifications'}
        className="relative p-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#059669] hover:border-emerald-300 transition-colors"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
        <span
          title={connected ? 'Live updates active' : 'Reconnecting...'}
          className={`absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full border border-white dark:border-slate-900 ${
            connected ? 'bg-emerald-500' : 'bg-amber-400'
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-slate-800 shadow-2xl z-50 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-emerald-50/50 dark:bg-slate-800/50">
            <div>
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>{isHi ? 'सूचनाएं' : 'Notifications'}</span>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px]">
                    {unreadCount}
                  </span>
                )}
              </h3>
              <p className="text-[10px] text-slate-500">
                {connected
                  ? isHi
                    ? 'लाइव कनेक्टेड'
                    : 'Real-time connected'
                  : isHi
                  ? 'कनेक्ट हो रहा है...'
                  : 'Reconnecting...'}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleSound}
                title={soundPrefs.enabled ? 'Mute alert sounds' : 'Enable alert sounds'}
                className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
              >
                {soundPrefs.enabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllRead().catch(() => {})}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-700 border border-emerald-200 dark:border-slate-600 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50"
                >
                  <CheckCheck className="w-3 h-3" />
                  <span>{isHi ? 'सभी पढ़ें' : 'Mark all'}</span>
                </button>
              )}
            </div>
          </div>

          {!audioReady && soundPrefs.enabled && (
            <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200/80 dark:border-amber-800 flex items-center justify-between gap-2 text-[11px] text-amber-800 dark:text-amber-200">
              <span>{isHi ? 'अलर्ट साउंड चालू करें' : 'Enable alert sounds'}</span>
              <button
                type="button"
                onClick={() => enableSound()}
                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0"
              >
                {isHi ? 'चालू करें' : 'Enable Sound'}
              </button>
            </div>
          )}

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {latest.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {isHi ? 'अभी कोई सूचना नहीं है।' : 'No notifications yet.'}
              </div>
            ) : (
              latest.map((n) => (
                <div
                  key={n.id}
                  className={`px-4 py-3 flex items-start gap-2.5 transition-colors cursor-pointer ${
                    n.isRead
                      ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      : 'bg-emerald-50/45 dark:bg-emerald-950/25 hover:bg-emerald-50/75'
                  }`}
                  onClick={() => handleOpenItem(n)}
                >
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                    {getNotifIcon(n.type)}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug line-clamp-1">
                      {n.title}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-snug">
                      {n.message}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteNotification(n.id).catch(() => {});
                    }}
                    aria-label="Delete notification"
                    className="p-1 text-slate-400 hover:text-rose-600 rounded-md shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 text-center">
            <Link
              to={viewAllPath}
              onClick={() => setOpen(false)}
              className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              {isHi ? 'सभी सूचनाएं व साउंड सेटिंग्स देखें →' : 'View All Notifications & Sound Settings →'}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
