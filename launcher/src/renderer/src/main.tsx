import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorScreen } from './screens/ErrorScreen';
import './styles.css';

/** If a screen crashes, show a readable message and the log instead of a blank window. */
class Guard extends Component<{ children: ReactNode }, { message: string | null }> {
  state: { message: string | null } = { message: null };

  static getDerivedStateFromError(error: unknown) {
    return { message: error instanceof Error ? error.message : String(error) };
  }

  componentDidCatch(error: unknown) {
    void window.launcher.logError(error instanceof Error ? (error.stack ?? error.message) : String(error));
  }

  render() {
    if (this.state.message === null) return this.props.children;
    return (
      <div className="flex h-full flex-col p-10">
        <ErrorScreen title="This screen crashed" message={this.state.message} onClose={() => location.reload()} />
      </div>
    );
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Guard>
      <App />
    </Guard>
  </StrictMode>,
);
