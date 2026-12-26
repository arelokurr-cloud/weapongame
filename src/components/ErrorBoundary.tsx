import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Uncaught app error:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="fixed inset-0 flex items-center justify-center bg-[#1b1533] p-6 text-[#f2ecff]">
          <div className="w-full max-w-sm rounded-xl border border-[#6d55b0] bg-[#171126e8] p-6 text-center">
            <h1 className="mb-2 text-2xl font-bold">Bir hata oluştu</h1>
            <p className="mb-4 text-base text-[#f2ecff]/80">
              Uygulama beklenmeyen bir durumla karşılaştı. Sayfayı yenileyip tekrar deneyin.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full cursor-pointer rounded-lg border-2 border-[#e6b04a] bg-[#e6b04a] px-4 py-2 text-lg font-bold text-[#1d1206]"
            >
              Yeniden Yükle
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
