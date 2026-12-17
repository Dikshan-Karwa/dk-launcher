/** One Fabric instance's mods: what is installed, and one-click installs from Modrinth. */
import { useEffect, useState, type FormEvent } from 'react';
import type { Instance, InstanceMods, ModHit, Result } from '../../../common/api';
import { Button, Page, Panel } from '../ui';

const row = 'flex items-center gap-3 rounded-xl border border-line bg-black/20 px-3 py-2';

export function Mods({ instance, back }: { instance: Instance; back: () => void }) {
  const [mods, setMods] = useState<InstanceMods | null>(null);
  const [hits, setHits] = useState<ModHit[] | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function ask<T>(work: () => Promise<Result<T>>, done: (value: T) => void): Promise<void> {
    setProblem(null);
    try {
      const result = await work();
      if (result.ok) done(result.value);
      else setProblem(result.error);
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : String(cause));
    }
  }
  const change = async (id: string, work: () => Promise<Result<InstanceMods>>) => {
    setBusy(id);
    await ask(work, setMods);
    setBusy(null);
  };
  const search = (event?: FormEvent) => {
    event?.preventDefault();
    setHits(null);
    void ask(() => window.launcher.searchMods(instance.id, query), setHits);
  };

  useEffect(() => {
    void ask(() => window.launcher.listMods(instance.id), setMods);
    search();
  }, [instance.id]);

  const has = (id: string) => mods?.installed.some((mod) => mod.id === id);

  return (
    <Page title={`Mods: ${instance.name}`} actions={<Button onClick={back}>Back</Button>}>
      <p className="mb-3 text-sm text-muted">
        Fabric {instance.version}. Mods come from Modrinth, made by their own authors. Some servers do not allow some mods.
      </p>
      {problem && <p role="alert" className="mb-3 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{problem}</p>}
      <div className="grid grid-cols-[minmax(0,1fr)_16rem] items-start gap-3">
        <Panel title={query ? 'Search results' : 'Popular mods'}>
          <form onSubmit={search} className="mb-3 flex gap-2">
            <input aria-label="Search mods" placeholder="Search Modrinth" value={query} onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-line bg-black/30 px-3 py-2 text-sm" />
            <Button type="submit" kind="primary">Search</Button>
          </form>
          {!hits && !problem && <p className="text-sm text-muted">Loading...</p>}
          {hits?.length === 0 && <p className="text-sm text-muted">No mods found for {instance.version}.</p>}
          <ul className="flex flex-col gap-2">
            {hits?.map((hit) => (
              <li key={hit.id} className={row}>
                {hit.iconUrl ? <img src={hit.iconUrl} alt="" className="size-10 flex-none rounded-lg" /> : <span className="size-10 flex-none rounded-lg bg-white/10" />}
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-sm">{hit.title}</b>
                  <span className="block truncate text-xs text-muted">{hit.description}</span>
                </span>
                <Button kind="primary" disabled={!!busy || !mods || has(hit.id)}
                  onClick={() => void change(hit.id, () => window.launcher.installMod(instance.id, hit.id, hit.title))}>
                  {has(hit.id) ? 'Installed' : busy === hit.id ? 'Installing...' : 'Install'}
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Your mods">
          {mods?.installed.length === 0 && <p className="text-sm text-muted">None yet.</p>}
          <ul className="flex flex-col gap-2">
            {mods?.installed.map((mod) => (
              <li key={mod.id} className={row}>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{mod.title}</span>
                <Button kind="danger" disabled={!!busy} onClick={() => void change(mod.id, () => window.launcher.removeMod(instance.id, mod.id))}>
                  {busy === mod.id ? '...' : 'Remove'}
                </Button>
              </li>
            ))}
          </ul>
          {!!mods?.other.length && (
            <>
              <h3 className="mb-1 mt-4 text-xs font-bold text-muted">Added by hand</h3>
              <ul className="text-xs text-muted">{mods.other.map((name) => <li key={name} className="truncate">{name}</li>)}</ul>
            </>
          )}
          {!!mods?.included.length && (
            <>
              <h3 className="mb-1 mt-4 text-xs font-bold text-muted">Added by DK Launcher when available</h3>
              <p className="text-xs text-muted">{mods.included.join(', ')}</p>
            </>
          )}
        </Panel>
      </div>
    </Page>
  );
}
