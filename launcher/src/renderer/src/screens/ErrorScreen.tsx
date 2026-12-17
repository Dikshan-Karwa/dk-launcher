import { useEffect, useState } from 'react';
import { Button, Choice } from '../ui';

/** Readable error screen with the launcher log and the game's log. */
export function ErrorScreen({ title, message, onClose }: { title: string; message: string; onClose: () => void }) {
  const [which, setWhich] = useState<'launcher' | 'game'>('launcher');
  const [log, setLog] = useState('Loading the log...');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
    const read = which === 'game' ? window.launcher.readGameLog() : window.launcher.readLog();
    const empty = which === 'game' ? 'No game log yet. It appears after the game has run once for this instance.' : 'The log is empty.';
    read.then((text) => setLog(text || empty)).catch(() => setLog('The log could not be read.'));
  }, [which]);

  const copy = async () => {
    await window.launcher.copyText(`${title}\n${message}\n\n${log}`);
    setCopied(true);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-3">
        <h1 className="mr-auto text-2xl font-extrabold">{title}</h1>
        <Choice label="Which log" value={which} onChange={setWhich}
          options={[{ value: 'launcher', label: 'Launcher log' }, { value: 'game', label: 'Game log' }]} />
      </div>
      <p className="text-sm text-muted">{message}</p>
      <pre className="min-h-0 flex-1 select-text overflow-auto rounded-2xl border border-line bg-black/50 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">{log}</pre>
      <div className="flex gap-2">
        <Button kind="primary" onClick={onClose}>Back</Button>
        <Button onClick={copy}>{copied ? 'Copied' : 'Copy log'}</Button>
        <Button onClick={() => void window.launcher.openLogFolder()}>Open log folder</Button>
      </div>
    </div>
  );
}
