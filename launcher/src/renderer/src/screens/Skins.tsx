import { useEffect, useState, type FormEvent } from 'react';
import { CAPE_PNG } from '../../../../../shared/capes';
import { CAPES, type Cape } from '../../../../../shared/cosmetics';
import type { ScreenProps } from '../screen';
import { SkinPreview } from '../SkinPreview';
import { Button, Choice, Page, Panel } from '../ui';

const capeUrl = (cape: Cape) => (cape === 'none' ? undefined : `data:image/png;base64,${CAPE_PNG[cape]}`);
const CAPE_NAMES: Record<Cape, string> = { none: 'None', lightning: 'Lightning', sunset: 'Sunset', night: 'Night' };

/** The outside of a cape: the 10x16 pixels at (1, 1) of its 64x32 texture, drawn large. */
function CapeSwatch({ cape }: { cape: Cape }) {
  const url = capeUrl(cape);
  return (
    <span aria-hidden="true" className="block h-16 w-10 rounded bg-white/10"
      style={url ? { backgroundImage: `url(${url})`, backgroundSize: '256px 128px', backgroundPosition: '-4px -4px', imageRendering: 'pixelated' } : undefined} />
  );
}

export function Skins({ state, run, go, account, runAccount, uploadSkin }: ScreenProps) {
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const upload = async () => {
    setSending(true);
    setCopied(false);
    await uploadSkin();
    setSending(false);
  };
  const { skin } = state;
  const [name, setName] = useState(state.settings.playerName ?? '');
  useEffect(() => {
    setName(state.settings.playerName ?? '');
  }, [state.settings.playerName]);
  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    await run(() => window.launcher.setPlayerName(name));
  };
  return (
    <Page title="Skins">
      <div className="flex min-h-full items-start gap-3">
        <div className="sticky top-0 grid h-[480px] w-[360px] flex-none place-items-center overflow-hidden rounded-2xl border border-line bg-[radial-gradient(circle_at_50%_40%,#2f2450,#12131b_75%)]">
          {skin ? (
            <SkinPreview skin={skin} cape={capeUrl(account.cape)} width={340} height={440} />
          ) : (
            <p className="px-8 text-center text-sm text-muted">No skin chosen yet. Pick a PNG to see it here in 3D.</p>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Panel title="Your skin file">
            <p className="mb-3 text-sm text-muted">A PNG, 64x64 or 64x32 pixels, under 64 KB.</p>
            <div className="flex gap-2">
              <Button kind="primary" onClick={() => run(() => window.launcher.chooseSkin())}>Choose PNG</Button>
              {skin && <Button onClick={() => run(() => window.launcher.removeSkin())}>Remove</Button>}
            </div>
            {skin && <p className="mt-3 text-xs text-muted">Loaded: {skin.width}x{skin.height}</p>}
          </Panel>
          <Panel title="Arm style">
            <Choice label="Arm style" value={skin?.model ?? 'classic'}
              onChange={(model) => run(() => window.launcher.setSkinModel(model))}
              options={[{ value: 'classic', label: 'Classic (wide)' }, { value: 'slim', label: 'Slim (thin)' }]} />
          </Panel>
          <Panel title="Your Minecraft name">
            <p className="mb-3 text-sm text-muted">The skin mod needs your exact in-game name to show your skin.</p>
            <form onSubmit={saveName} className="flex items-center gap-2">
              <input aria-label="Minecraft name" value={name} maxLength={16} onChange={(e) => setName(e.target.value)}
                className="w-56 rounded-xl border border-line bg-black/30 px-3 py-2 text-sm" />
              <Button type="submit">Save name</Button>
              {state.settings.playerName === name.trim() && name && <span className="text-xs text-accent">Saved</span>}
            </form>
          </Panel>
          <Panel title="Cape">
            <p className="mb-3 text-sm text-muted">
              {account.username
                ? 'DK Launcher players see it on you in Fabric instances, under your account name.'
                : 'Capes come with a skin account.'}
            </p>
            <div role="radiogroup" aria-label="Cape" className="flex gap-2">
              {CAPES.map((cape) => (
                <button key={cape} type="button" role="radio" aria-checked={account.cape === cape} disabled={!account.username}
                  onClick={() => void runAccount({ type: 'setCape', cape })}
                  className={`lift flex flex-col items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
                    account.cape === cape ? 'border-accent bg-accent/15' : 'border-line bg-white/5'
                  }`}>
                  <CapeSwatch cape={cape} />
                  {CAPE_NAMES[cape]}
                </button>
              ))}
            </div>
          </Panel>
          <Panel title="Show it to others">
            {!account.username ? (
              <>
                <p className="mb-3 text-sm text-muted">
                  A skin account lets other DK Launcher players use your shared skin.
                </p>
                <Button onClick={() => go('signin')}>Skin account</Button>
              </>
            ) : (
              <>
                <p className="mb-3 text-sm text-muted">
                  {account.skinUrl ? 'A skin is shared under your name.' : 'No skin is shared yet.'} Seen by DK Launcher players,
                  and on SkinsRestorer servers with the /skin command.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button kind="primary" disabled={!skin || sending} onClick={() => void upload()}>
                    {sending ? 'Uploading...' : 'Upload this skin'}
                  </Button>
                  <Button disabled={!account.skinUrl} onClick={() => {
                    void window.launcher.copyText(`/skin url "${account.skinUrl}"`);
                    setCopied(true);
                  }}>{copied ? 'Copied' : 'Copy /skin command'}</Button>
                  <Button disabled={!account.skinUrl} onClick={() => void runAccount({ type: 'removeSkin' })}>Stop sharing</Button>
                </div>
              </>
            )}
          </Panel>
        </div>
      </div>
    </Page>
  );
}