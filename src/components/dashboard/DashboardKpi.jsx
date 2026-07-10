import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';

export default function DashboardKpi({ icon: Icon, label, value, sub, color = 'primary', to }) {
  const colorMap = {
    primary: 'bg-primary/10 text-primary',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    highlight: 'bg-highlight/10 text-highlight',
    danger: 'bg-destructive/10 text-destructive',
    purple: 'bg-purple-500/10 text-purple-500',
  };

  const card = (
    <Card className={`p-4 sm:p-5 shadow-premium transition-shadow duration-200 hover:shadow-premium-lg ${to ? 'cursor-pointer' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm text-muted-foreground font-medium truncate">{label}</p>
          <p className="text-2xl sm:text-3xl font-bold text-foreground mt-1 leading-tight">{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-1 truncate">{sub}</p>}
        </div>
        <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl ${colorMap[color]} flex items-center justify-center flex-shrink-0`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </Card>
  );

  if (to) return <Link to={to}>{card}</Link>;
  return card;
}