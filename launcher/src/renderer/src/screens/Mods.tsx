/** One instance's mods, resource packs and shaders: what is installed, and one-click installs from Modrinth. */
import { useEffect, useState, type FormEvent } from 'react';
import type { Instance, InstanceMods, InstancePacks, ModHit, PackKind, Result } from '../../../common/api';
import { Button, Choice, Page, Panel } from '../ui';

const row = 'flex items-center gap-3 rounded-xl border border-line bg-black/20 px-3 py-2';

type Tab = 'mods' | PackKind;
type Installed = InstancePacks & Partial<Pick<InstanceMods, 'included'>>;

const TABS: Record<Tab, { label: string; one: string; note: string }> = {
  mods: {
    label: 'Mods',
    one: 'mods',
    note: 'Mods come from Modrinth, made by their own authors. Some servers do not allow some mods.',
  },
  resourcepack: {
    label: 'Resource packs',
    one: 'resource packs',
    note: 'Packs come from Modrinth, made by their own authors. Switch one on in the game: Options, then Resource Packs.',
  },
  shader: {
    label: 'Shaders',
    one: 'shaders',
    note: 'Installing a shader also adds the Iris mod. Switch it on in the game under Video Settings, Shader Packs. Shaders lower FPS.',
  },
};

export function Mods({ instance, back }: { instance: Instance; back: () => void }) {
  const fabric = instance.loader === 'fabric';
  const tabs: Tab[] = fabric ? ['mods', 'resourcepack', 'shader'] : ['resourcepack'];
  const [tab, setTab] = useState<Tab>(tabs[0]);

  return (
    <Page title={`${fabric ? 'Mods' : 'Packs'}: ${instance.name}`} actions={<Button onClick={back}>Back</Button>}>
      {fabric && (
        <div className="mb-3">
          <Choice label="What to add" value={tab} onChange={setTab}
            options={tabs.map((value) => ({ value, label: TABS[value].label }))} />
        </div>
      )}
      <p className="mb-3 text-sm text-muted">
        {fabric ? 'Fabric' : 'Vanilla'} {instance.version}. {TABS[tab].note}
        {!fabric && ' Shaders need a Fabric instance.'}
      </p>
      {/* The key starts each tab with its own search and list. */}
      <Browse key={`${instance.id}:${tab}`} instance={instance} tab={tab} />
    </Page>
  );
}

function Browse({ instance, tab }: { instance: Instance; tab: Tab }) {
  const [list, setList] = useState<Installed | null>(null);
  const [hits, setHits] = useState<ModHit[] | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { one } = TABS[tab];

  const source = tab === 'mods'
    ? {
        list: () => window.launcher.listMods(instance.id),
        search: () => window.launcher.searchMods(instance.id, query),
        install: (hit: ModHit) => window.launcher.installMod(instance.id, hit.id, hit.title),
        remove: (id: string) => window.launcher.removeMod(instance.id, id),
      }
    : {
        list: () => window.launcher.listPacks(instance.id, tab),
        search: () => window.launcher.searchPacks(instance.id, tab, query),
        install: (hit: ModHit) => window.launcher.installPack(instance.id, tab, hit.id, hit.title),
        remove: (id: string) => window.launcher.removePack(instance.id, tab, id),
      };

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
  const change = async (id: string, work: () => Promise<Result<Installed>>) => {
    setBusy(id);
    await ask(work, setList);
    setBusy(null);
  };
  const search = (event?: FormEvent) => {
    event?.preventDefault();
    setHits(null);
    void ask(source.search, setHits);
  };

  useEffect(() => {
    void ask(source.list, setList);
    search();
  }, []);

  const has = (id: string) => list?.installed.some((item) => item.id === id);

  return (
    <>
      {problem && <p role="alert" className="mb-3 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{problem}</p>}
      <div className="grid grid-cols-[minmax(0,1fr)_16rem] items-start gap-3">
        <Panel title={query ? 'Search results' : `Popular ${one}`}>
          <form onSubmit={search} className="mb-3 flex gap-2">
            <input aria-label={`Search ${one}`} placeholder="Search Modrinth" value={query} onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-line bg-black/30 px-3 py-2 text-sm" />
            <Button type="submit" kind="primary">Search</Button>
          </form>
          {!hits && !problem && <p className="text-sm text-muted">Loading...</p>}
          {hits?.length === 0 && <p className="text-sm text-muted">No {one} found for {instance.version}.</p>}
          <ul className="flex flex-col gap-2">
            {hits?.map((hit) => (
              <li key={hit.id} className={row}>
                {hit.iconUrl ? <img src={hit.iconUrl} alt="" className="size-10 flex-none rounded-lg" /> : <span className="size-10 flex-none rounded-lg bg-white/10" />}
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-sm">{hit.title}</b>
                  <span className="block truncate text-xs text-muted">{hit.description}</span>
                </span>
                <Button kind="primary" disabled={!!busy || !list || has(hit.id)}
                  onClick={() => void change(hit.id, () => source.install(hit))}>
                  {has(hit.id) ? 'Installed' : busy === hit.id ? 'Installing...' : 'Install'}
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title={`Your ${one}`}>
          {list?.installed.length === 0 && <p className="text-sm text-muted">None yet.</p>}
          <ul className="flex flex-col gap-2">
            {list?.installed.map((item) => (
              <li key={item.id} className={row}>
                <span title={item.title} className="min-w-0 flex-1 truncate text-sm font-semibold">{item.title}</span>
                <Button kind="danger" disabled={!!busy} onClick={() => void change(item.id, () => source.remove(item.id))}>
                  {busy === item.id ? '...' : 'Remove'}
                </Button>
              </li>
            ))}
          </ul>
          {!!list?.other.length && (
            <>
              <h3 className="mb-1 mt-4 text-xs font-bold text-muted">Added by hand</h3>
              <ul className="text-xs text-muted">{list.other.map((name) => <li key={name} className="truncate">{name}</li>)}</ul>
            </>
          )}
          {!!list?.included?.length && (
            <>
              <h3 className="mb-1 mt-4 text-xs font-bold text-muted">Added by DK Launcher when available</h3>
              <p className="text-xs text-muted">{list.included.join(', ')}</p>
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
