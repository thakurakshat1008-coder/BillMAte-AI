import React from 'react';
import { BrandLogo } from './BrandLogo';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readable) as { error?: string; operationType?: string };
      if (parsed.error && parsed.operationType) {
        readable = `Database ${parsed.operationType} error: ${parsed.error}`;
      }
    } catch {
      // Keep original message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error): void {
    console.error('BillMate AI ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F9FC] dark:bg-[#0B1220] p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-8 text-center">
          <div className="flex justify-center mb-5">
            <BrandLogo size={36} />
          </div>
          <h1 className="text-xl font-bold text-[#14243A] dark:text-white mb-2">
            Something went wrong
          </h1>
          <p className="text-sm text-[#718096] dark:text-slate-400 mb-6 break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.assign('/')}
            className="px-5 py-2.5 rounded-lg bg-[#14243A] text-white text-sm font-semibold hover:bg-[#1D3250] transition-colors"
          >
            Return to BillMate AI
          </button>
        </div>
      </div>
    );
  }
}
