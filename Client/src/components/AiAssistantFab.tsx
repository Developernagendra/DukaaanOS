import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';

export const AiAssistantFab: React.FC = () => {
  const location = useLocation();
  const { activeRole } = useAuth();

  // Hide on POS (keeps billing cart bar clear) and on the AI Assistant page itself
  if (location.pathname === '/pos' || location.pathname === '/dashboard/ai-assistant') {
    return null;
  }

  // Only show for roles allowed to access AI business analytics
  if (activeRole && !['OWNER', 'MANAGER', 'REPORTS_VIEWER'].includes(activeRole)) {
    return null;
  }

  return (
    <Link
      to="/dashboard/ai-assistant"
      aria-label="Open AI Dukaan Assistant"
      title="AI Dukaan Assistant"
      className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6 md:right-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-[#064E3B] to-[#059669] hover:from-[#047857] hover:to-[#10B981] text-white text-xs font-extrabold shadow-xl shadow-emerald-900/30 border border-emerald-400/30 transition-transform hover:scale-105 active:scale-95"
    >
      <Sparkles className="w-4 h-4 text-emerald-200" />
      <span className="hidden sm:inline">AI Assistant</span>
    </Link>
  );
};
