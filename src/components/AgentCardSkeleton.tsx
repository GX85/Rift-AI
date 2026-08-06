import { Skeleton } from './Skeleton';

// Этот компонент имитирует структуру AgentCard, используя скелеты.
// Это дает пользователю четкое представление о том, что загружается.

export function AgentCardSkeleton() {
  return (
    <div className="agent-card">
      <div className="agent-card-top">
        <Skeleton className="avatar-skeleton" />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <Skeleton className="text-skeleton" style={{ width: '70%' }} />
          <Skeleton className="text-skeleton" style={{ width: '40%' }} />
        </div>
      </div>
      <Skeleton className="text-skeleton" style={{ width: '90%', marginTop: '4px' }} />
      <Skeleton className="text-skeleton" style={{ width: '80%' }} />
      <div className="agent-actions">
        <Skeleton className="button-skeleton grow" />
        <Skeleton className="icon-btn-skeleton" />
      </div>
    </div>
  );
}
