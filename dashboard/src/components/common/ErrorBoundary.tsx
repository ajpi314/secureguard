import React from 'react';

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; message: string }> {
    constructor(props: { children: React.ReactNode }) {
        super(props);
        this.state = { hasError: false, message: '' };
    }

    static getDerivedStateFromError(error: Error) {
        return { hasError: true, message: error?.message || 'Unexpected error' };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        console.error('UI error', error, info);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 px-6">
                    <div className="max-w-md text-center space-y-4">
                        <h1 className="text-xl font-bold text-slate-900 dark:text-white">{'Algo salió mal'}</h1>
                        <p className="text-sm text-slate-600 dark:text-slate-300">{this.state.message}</p>
                        <button
                            onClick={() => window.location.reload()}
                            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700"
                        >
                            Recargar
                        </button>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}
