import { useEffect, useState, type FormEvent } from 'react';
import type { Instance, Loader, Preset, VersionList } from '../../../common/api';
import { gb, MemorySlider } from '../MemorySlider';
import { MODES, modeName } from '../modes';
import type { ScreenProps } from '../screen';
import { Button, Choice, Page, versionRange } from '../ui';

const field = 'w-full rounded-xl border border-line bg-black/30 px-3 py-2 text-sm';

function Card({ instance, index, settingsRam, maxRam, selected, run, openMods }: {
  instance: Instance;
  index: number;
  settingsRam: number;
  maxRam: number;
  selected: boolean;
  run: ScreenProps['run'];
  openMods: () => void;
}) {
  const [mode, setMode] = useState<'view' | 'rename' | 'delete' | 'memory'>('view');
  const [name, setName] = useState(instance.name);
  const [ram, setRam] = useState(instance.ramMb ?? settingsRam);
  useEffect(() => setRam(instance.ramMb ?? settingsRam), [instance.ramMb, settingsRam]);

  const rename = async (event: FormEvent) => {
    event.preventDefault();
    if (await run(() => window.launcher.renameInstance(instance.id, name))) setMode('view');
  };
  const saveRam = () => {
    if (ram !== (instance.ramMb ?? settingsRam)) void run(() => window.launcher.setInstanceRam(instance.id, ram));
  };

  return (
    <article className={`overflow-hidden rounded-2xl border bg-panel ${selected ? 'border-accent' : 'border-line'}`}>
      <div className={`h-24 ${index % 2 ? 'art-night' : 'art-sunset'}`} style={{ backgroundPosition: '50% 60%' }} />
      <div className="p-4">
        {mode === 'rename' ? (
          <form onSubmit={rename} className="flex gap-2">
            <input autoFocus aria-label="New name" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} className={field} />
            <Button type="submit" kind="primary">Save</Button>
          </form>
        ) : (
          <>
            <h2 className="truncate text-base font-extrabold">{instance.name}</h2>
            <p className="text-xs text-muted">
              {instance.version} · {instance.loader === 'fabric' ? `Fabric · ${modeName(instance.preset)}` : 'Vanilla'} · {gb(instance.ramMb ?? settingsRam)}
            </p>
          </>
        )}
        {mode === 'memory' && (
          <div className="mt-2">
            <MemorySlider value={ram} max={maxRam} onChange={setRam} onDone={saveRam} />
            {instance.ramMb !== null && (
              <button type="button" className="cursor-pointer text-xs text-muted underline"
                onClick={() => run(() => window.launcher.setInstanceRam(instance.id, null))}>
                Use the Settings value ({gb(settingsRam)})
              </button>
            )}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {mode === 'delete' ? (
            <>
              <Button kind="danger" onClick={() => run(() => window.launcher.deleteInstance(instance.id))}>Yes, delete</Button>
              <Button onClick={() => setMode('view')}>Keep</Button>
            </>
          ) : (
            <>
              <Button kind={selected ? 'plain' : 'primary'} disabled={selected} onClick={() => run(() => window.launcher.selectInstance(instance.id))}>
                {selected ? 'Selected' : 'Select'}
              </Button>
              <Button onClick={openMods}>{instance.loader === 'fabric' ? 'Mods' : 'Packs'}</Button>
              <Button onClick={() => setMode(mode === 'memory' ? 'view' : 'memory')}>{mode === 'memory' ? 'Done' : 'Memory'}</Button>
              <Button onClick={() => { setName(instance.name); setMode(mode === 'rename' ? 'view' : 'rename'); }}>
                {mode === 'rename' ? 'Cancel' : 'Rename'}
              </Button>
              <Button onClick={() => void window.launcher.openInstanceFolder(instance.id)}>Open folder</Button>
              <Button onClick={() => setMode('delete')}>Delete</Button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

export function Instances({ info, state, run, openMods }: ScreenProps & { openMods: (id: string) => void }) {
  const [name, setName] = useState('');
  const [loader, setLoader] = useState<Loader>('fabric');
  const [version, setVersion] = useState(info.minecraftVersion);
  const [includeBeta, setIncludeBeta] = useState(false);
  const [ram, setRam] = useState<number | null>(null);
  const [preset, setPreset] = useState<Preset>('balanced');
  const [versions, setVersions] = useState<VersionList | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    window.launcher.getVersions()
      .then((result) => (result.ok ? setVersions(result.value) : setProblem(result.error)))
      .catch(() => setProblem('The version list could not be loaded.'));
  }, []);

  const releaseChoices = versions?.[loader] ?? [info.minecraftVersion];
  const releaseSet = new Set(releaseChoices);
  const betaChoices = includeBeta ? (versions?.nonRelease?.[loader] ?? []) : [];
  const choices = Array.from(new Set([...releaseChoices, ...betaChoices]));
  const chosen = choices.includes(version) ? version : (choices[0] ?? info.minecraftVersion);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!(await run(() => window.launcher.createInstance(name, { loader, version: chosen, ramMb: ram, preset })))) return;
    // Back to the usual choices, so the next instance does not silently copy this one.
    setName('');
    setLoader('fabric');
    setVersion(info.minecraftVersion);
    setIncludeBeta(false);
    setRam(null);
    setPreset('balanced');
  };

  return (
    <Page title="Instances">
      <form onSubmit={create} className="mb-3 flex flex-col gap-3 rounded-2xl border border-line bg-panel p-4">
        <div className="flex gap-2">
          <input aria-label="Name for a new instance" placeholder="New instance name" value={name} maxLength={24}
            onChange={(e) => setName(e.target.value)} className={field} />
          <Button type="submit" kind="primary">Create</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Choice label="Type" value={loader} onChange={setLoader}
            options={[{ value: 'fabric', label: 'Fabric (mods)' }, { value: 'vanilla', label: 'Vanilla' }]} />
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-muted">
              Version
              <select value={chosen} onChange={(e) => setVersion(e.target.value)}
                className="rounded-xl border border-line bg-panel px-3 py-2 text-sm text-white">
                {choices.map((id) => (
                  <option key={id} value={id}>
                    {releaseSet.has(id) ? id : `${id} (beta)`}
                  </option>
                ))}
              </select>
            </label>
            <label
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                includeBeta
                  ? 'border-accent bg-accent/15 text-white'
                  : 'border-line bg-panel text-muted hover:text-white'
              }`}>
              <input
                type="checkbox"
                checked={includeBeta}
                onChange={(e) => setIncludeBeta(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--accent)]"
              />
              <span>Beta ({versions?.nonRelease?.[loader]?.length ?? 0})</span>
            </label>
          </div>
          <div className="flex min-w-56 flex-1 items-center gap-2 text-xs text-muted">
            Memory
            <div className="flex-1">
              <MemorySlider value={ram ?? state.settings.ramMb} max={info.maxRamMb} onChange={setRam} />
            </div>
          </div>
        </div>
        {loader === 'fabric' && (
          <div className="flex flex-wrap items-center gap-3">
            <Choice label="Mode" value={preset} onChange={setPreset}
              options={MODES.map((mode) => ({ value: mode.id, label: mode.name }))} />
            <span className="text-xs text-muted">
              {MODES.find((mode) => mode.id === preset)!.text}
              {preset !== 'nomods' && chosen !== info.minecraftVersion && ` The game settings part applies on ${info.minecraftVersion} only.`}
            </span>
          </div>
        )}
        <p className="text-xs text-muted">
          {problem ?? `At least 2 GB is always left for Windows. DK's in-game menu is on ${versionRange(info.modVersions)}.`}
        </p>
      </form>
      {state.instances.length === 0 && (
        <p className="text-sm text-muted">No instances yet. Type a name above and press Create.</p>
      )}
      <div className="grid grid-cols-3 gap-3">
        {state.instances.map((instance, index) => (
          <Card key={instance.id} instance={instance} index={index} settingsRam={state.settings.ramMb} maxRam={info.maxRamMb}
            selected={instance.id === state.selectedInstanceId} run={run}
            openMods={() => openMods(instance.id)} />
        ))}
      </div>
    </Page>
  );
}