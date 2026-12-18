import avatar from '../assets/avatar.png';
import { SkinPreview } from '../SkinPreview';
import { StopButton } from '../StopButton';
import { modeName } from '../modes';
import { Choice, Icon } from '../ui';
import type { Instance, RunningGame } from '../../../common/api';
import type { ScreenProps } from '../screen';

function Tile({ art, position, tag, title, text, onClick }: {
  art: 'art-sunset' | 'art-night';
  position: string;
  tag: string;
  title: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick}
      className={`lift relative flex min-w-0 flex-1 flex-col justify-end overflow-hidden rounded-2xl border border-line p-3.5 text-left ${art}`}
      style={{ backgroundPosition: position, backgroundSize: '240%' }}>
      <span className="absolute inset-0 bg-gradient-to-b from-transparent from-20% to-[#070910ee]" />
      <span className="absolute left-3 top-2.5 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-accent">{tag}</span>
      <span className="relative text-base font-extrabold">{title}</span>
      <span className="relative text-xs text-white/80">{text}</span>
    </button>
  );
}

export function Home({ info, state, run, go, play, account, games, stop }: ScreenProps & {
  play: () => void;
  games: RunningGame[];
  stop: (instanceId: string, force: boolean) => void;
}) {
  // Undefined until the player has created an instance.
  const selected: Instance | undefined = state.instances.find((i) => i.id === state.selectedInstanceId) ?? state.instances[0];
  const presetName = selected?.loader === 'fabric' ? modeName(selected.preset) : 'Vanilla';
  const fabric = selected?.loader === 'fabric';
  const game = games.find((running) => running.instanceId === selected?.id);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="drag flex h-12 items-center gap-2 pr-36">
        {state.instances.slice(0, 3).map((instance) => (
          <button key={instance.id} type="button" onClick={() => run(() => window.launcher.selectInstance(instance.id))}
            aria-pressed={instance.id === selected?.id}
            className={`lift max-w-40 truncate rounded-xl border bg-white/5 px-3.5 py-2 text-[13px] font-semibold ${
              instance.id === selected?.id ? 'border-accent' : 'border-line'
            }`}>
            {instance.name}
          </button>
        ))}
        <button type="button" onClick={() => go('instances')} className="lift rounded-xl border border-line bg-white/5 px-3.5 py-2 text-[13px] font-semibold text-muted">
          {state.instances.length > 3 ? 'All' : '+ New'}
        </button>
        <span className="flex-1" />
        <Choice label="Theme" value={state.settings.theme}
          onChange={(theme) => run(() => window.launcher.setTheme(theme))}
          options={[
            { value: 'sunset', label: <><Icon name="sun" size={15} />Sunset</> },
            { value: 'night', label: <><Icon name="moon" size={15} />Night</> },
          ]} />
        <button type="button" onClick={() => go('signin')} className="lift rounded-xl border border-line bg-white/5 px-3.5 py-2 text-[13px] font-semibold">
          {account.username ?? 'Skin account'}
        </button>
      </div>

      <div className="group relative min-h-0 flex-1 overflow-hidden rounded-2xl">
        <div className="scene art-sunset group-hover:scale-[1.03]" style={{ backgroundPosition: '50% 55%' }} />
        <div className="scene art-night group-hover:scale-[1.03]" style={{ backgroundPosition: '50% 45%' }} />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent from-40% to-bg/85" />
        <div className="absolute inset-x-0 bottom-6 flex justify-center">
          {!selected ? (
            <button type="button" onClick={() => go('instances')} className="play flex h-20 w-80 flex-col items-center justify-center rounded-2xl">
              <span className="text-2xl font-black leading-tight tracking-[2px]">CREATE INSTANCE</span>
              <span className="text-xs font-bold opacity-75">Then you can play</span>
            </button>
          ) : game ? (
            <StopButton key={game.since} since={game.since} name={selected.name} onStop={(force) => stop(selected.id, force)} />
          ) : (
            <button type="button" onClick={play} className="play flex h-20 w-80 flex-col items-center justify-center rounded-2xl">
              <span className="text-3xl font-black leading-tight tracking-[3px]">PLAY {selected.version}</span>
              <span className="max-w-72 truncate text-xs font-bold opacity-75">{selected.name}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex h-48 flex-none gap-3">
        <Tile art="art-night" position="8% 70%" tag="PERFORMANCE" title={selected ? `${presetName} mode` : 'Modes'}
          text="Chosen when you create it" onClick={() => go('performance')} />
        <Tile art="art-sunset" position="92% 30%" tag="MODS" title={!selected || fabric ? 'Add more mods' : 'Vanilla: no mods'}
          text={fabric ? 'One-click from Modrinth' : 'Create a Fabric instance'} onClick={() => go('instances')} />
        <Tile art="art-night" position="90% 45%" tag="SKINS" title="Skin studio"
          text="Pick and preview a skin" onClick={() => go('skins')} />
        <div className="relative w-56 flex-none overflow-hidden rounded-2xl border border-line bg-[radial-gradient(circle_at_50%_30%,#2f2450,#12131b_75%)]">
          <div className="flex justify-center pt-1">
            {state.skin ? (
              <SkinPreview skin={state.skin} width={200} height={170} />
            ) : (
              <img src={avatar} alt="Placeholder character" className="h-44 object-contain" draggable={false} />
            )}
          </div>
          <button type="button" onClick={() => go('skins')}
            className="absolute inset-x-0 bottom-0 cursor-pointer bg-gradient-to-b from-transparent to-[#0a0b12] pb-2 pt-5 text-sm font-bold">
            {state.skin ? 'Your skin' : 'Choose a skin'}
          </button>
        </div>
      </div>
    </div>
  );
}