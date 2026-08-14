import { forwardRef } from 'react';

export interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg';
  color?: 'accent' | 'white' | 'muted';
}

export const Spinner = forwardRef<HTMLDivElement, SpinnerProps>(
  ({ size = 'md', color = 'accent', className = '', ...props }, ref) => {
    const sizes = {
      sm: 'w-4 h-4 border-2',
      md: 'w-6 h-6 border-2',
      lg: 'w-10 h-10 border-3',
    };

    const colors = {
      accent: 'border-[var(--accent)] border-t-transparent',
      white: 'border-white border-t-transparent',
      muted: 'border-white/30 border-t-transparent',
    };

    return (
      <div
        ref={ref}
        className={`${sizes[size]} ${colors[color]} rounded-full animate-spin ${className}`}
        role="status"
        aria-label="Загрузка"
        {...props}
      >
        <span className="sr-only">Загрузка...</span>
      </div>
    );
  }
);

Spinner.displayName = 'Spinner';