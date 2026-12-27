import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('Application Error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="w-full h-full flex items-center justify-center bg-[#1e2430] p-6 text-center text-[#f3f5f8]">
          <div className="max-w-xs rounded-2xl bg-[#1c222e] border border-[#364154] p-6 shadow-lg">
            <h1 className="text-lg font-bold mb-2">Что-то пошло не так</h1>
            <p className="text-sm text-[#a3b1c6] mb-5">
              Попробуйте обновить приложение. Все локальные рекорды сохранены.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-11 px-5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold cursor-pointer"
            >
              Перезагрузить
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
