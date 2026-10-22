import React from 'react';
import { LucideIcon, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface ModulePlaceholderProps {
  title: string;
  hindiTitle: string;
  phase: string;
  description: string;
  icon: LucideIcon;
}

export const ModulePlaceholder: React.FC<ModulePlaceholderProps> = ({
  title,
  hindiTitle,
  phase,
  description,
  icon: Icon,
}) => {
  const navigate = useNavigate();

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center max-w-2xl mx-auto my-8">
      <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto mb-4">
        <Icon className="w-8 h-8" />
      </div>
      <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-xs uppercase tracking-wider mb-2">
        {phase}
      </span>
      <h2 className="text-xl font-bold text-white mb-1">
        {title} / {hindiTitle}
      </h2>
      <p className="text-xs text-slate-400 max-w-md mx-auto mb-6">
        {description}
      </p>

      <button
        onClick={() => navigate('/')}
        className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-4 py-2.5 rounded-xl border border-slate-700 transition-colors inline-flex items-center space-x-1.5"
      >
        <span>Back to Dashboard</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
