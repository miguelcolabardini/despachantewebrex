import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export function ResumoItem({ icon: Icon, label, value, color }) {
  const colors = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    orange: 'bg-orange-100 text-orange-600',
    purple: 'bg-purple-100 text-purple-600',
  };
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/40">
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${colors[color]}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <p className="text-lg font-bold text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

export function MiniKpi({ label, value, color, suffix = '' }) {
  const colors = {
    blue: 'text-blue-600',
    green: 'text-green-600',
    orange: 'text-orange-600',
    red: 'text-red-600',
    purple: 'text-purple-600',
    yellow: 'text-yellow-600',
    cyan: 'text-cyan-600',
  };
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-base font-bold ${colors[color] || 'text-foreground'}`}>
        {value}{suffix}
      </p>
    </div>
  );
}

export function CardSection({ icon: Icon, iconColor, iconBg, title, badge, children }) {
  return (
    <div className="bg-card rounded-xl border border-border shadow-sm p-5">
      <div className="flex items-center gap-2 mb-4">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${iconBg}`}>
          <Icon className={`w-4 h-4 ${iconColor}`} />
        </div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {badge != null && badge > 0 && (
          <span className="ml-auto w-6 h-6 rounded-full bg-orange-500 text-white text-xs flex items-center justify-center font-bold">
            {badge}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

export function AlertRow({ to, icon: Icon, text, color }) {
  const colors = {
    orange: 'bg-orange-50 border-orange-100 text-orange-800',
    red: 'bg-red-50 border-red-100 text-red-800',
    yellow: 'bg-yellow-50 border-yellow-100 text-yellow-800',
  };
  return (
    <Link to={to} className={`flex items-center gap-3 p-3 rounded-lg border ${colors[color]} hover:opacity-80 transition-opacity`}>
      <Icon className="w-4 h-4 flex-shrink-0" />
      <span className="text-sm font-medium">{text}</span>
      <ArrowRight className="w-3.5 h-3.5 ml-auto flex-shrink-0 opacity-60" />
    </Link>
  );
}

export function EmptyState({ icon: Icon, text }) {
  return (
    <div className="flex flex-col items-center py-6 text-center">
      <Icon className="w-6 h-6 text-green-400 mb-2" />
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}