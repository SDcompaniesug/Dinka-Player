import React from 'react';
import {Check, Copy, RotateCcw} from 'lucide-react';

interface CrashState {
  crashLog: string | null;
  copied: boolean;
}

export class CrashBoundary extends React.Component<
  {children: React.ReactNode},
  CrashState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {crashLog: null, copied: false};
  }

  static getDerivedStateFromError(error: Error): Partial<CrashState> {
    return {
      crashLog: CrashBoundary.formatReport(
        'React Render Error',
        error.message,
        error.stack,
      ),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    this.setState({
      crashLog: CrashBoundary.formatReport(
        'React Render Error',
        error.message,
        `${error.stack || ''}\n\nComponent Stack:${info.componentStack || ''}`,
      ),
    });
  }

  componentDidMount(): void {
    window.addEventListener('error', this.handleWindowError);
    window.addEventListener('unhandledrejection', this.handleRejection);
  }

  componentWillUnmount(): void {
    window.removeEventListener('error', this.handleWindowError);
    window.removeEventListener('unhandledrejection', this.handleRejection);
  }

  private handleWindowError = (event: ErrorEvent) => {
    const err = event.error as Error | undefined;
    this.setState({
      crashLog: CrashBoundary.formatReport(
        'Uncaught Error',
        err?.message || event.message || 'Unknown error',
        err?.stack || `${event.filename}:${event.lineno}:${event.colno}`,
      ),
    });
  };

  private handleRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : JSON.stringify(reason);
    const stack = reason instanceof Error ? reason.stack : undefined;
    this.setState({
      crashLog: CrashBoundary.formatReport('Unhandled Promise Rejection', msg, stack),
    });
  };

  private static formatReport(
    kind: string,
    message: string,
    stack?: string,
  ): string {
    return [
      '=== VESPER MUSIC CRASH LOG ===',
      `Time: ${new Date().toISOString()}`,
      `Type: ${kind}`,
      `Message: ${message}`,
      `User Agent: ${navigator.userAgent}`,
      '',
      '--- STACK TRACE ---',
      stack || '(No stack trace available)',
    ].join('\n');
  }

  private handleCopy = async () => {
    if (!this.state.crashLog) return;
    try {
      await navigator.clipboard.writeText(this.state.crashLog);
      this.setState({copied: true});
      window.setTimeout(() => this.setState({copied: false}), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  render() {
    if (this.state.crashLog) {
      return (
        <div className="min-h-screen bg-[#0B0D14] text-zinc-100 p-5 flex flex-col max-w-2xl mx-auto">
          <h1 className="font-display text-xl font-bold text-white">
            Vesper Music Crash Logs
          </h1>
          <p className="mt-1.5 text-xs text-zinc-400">
            An unexpected error stopped the app. Copy these logs and share them
            to fix the issue.
          </p>

          <div className="mt-4 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void this.handleCopy()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E5A478] text-[#0B0D14] text-sm font-semibold"
            >
              {this.state.copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Logs</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1A1E2B] border border-white/15 text-white text-sm font-medium"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart App</span>
            </button>
          </div>

          <pre className="mt-4 flex-1 rounded-2xl bg-[#141722] border border-white/10 p-4 text-xs font-mono text-zinc-200 overflow-auto whitespace-pre-wrap break-words select-all">
            {this.state.crashLog}
          </pre>
        </div>
      );
    }

    return this.props.children;
  }
}
