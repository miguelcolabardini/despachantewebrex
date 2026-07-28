import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';

export default function EmptyState({ icon: Icon, title, description, actionLabel, actionTo, actionOnClick }) {
  return (
    <div className="text-center py-16 px-4">
      <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-muted/50 flex items-center justify-center">
        <Icon className="w-8 h-8 text-muted-foreground/50" />
      </div>
      <p className="font-semibold text-foreground mb-1">{title}</p>
      {description && <p className="text-sm text-muted-foreground mb-4 max-w-sm mx-auto">{description}</p>}
      {actionLabel && (actionTo ? (
        <Link to={actionTo}>
          <Button variant="default" className="gap-2 mt-2">{actionLabel}</Button>
        </Link>
      ) : (
        <Button variant="default" className="gap-2 mt-2" onClick={actionOnClick}>{actionLabel}</Button>
      ))}
    </div>
  );
}