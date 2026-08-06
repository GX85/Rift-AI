import { Component, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { hasError: boolean; error: Error | null };

// Перехватывает ошибки рендера, чтобы приложение не падало с белым экраном.
// Показывает понятное сообщение и кнопку перезагрузки.
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: unknown): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          className="container center-loading"
          style={{ minHeight: '100vh', flexDirection: 'column', gap: '16px' }}
        >
          <div style={{ fontSize: '48px' }}>😵‍💫</div>
          <h2 style={{ color: 'var(--ink)' }}>Что-то сломалось</h2>
          <p style={{ color: 'var(--soft)', maxWidth: '400px', textAlign: 'center' }}>
            {this.state.error?.message ?? 'Неизвестная ошибка'}
          </p>
          <button
            className="ghost"
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
          >
            Перезагрузить
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
