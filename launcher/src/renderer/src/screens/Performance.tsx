import type { Instance } from '../../../common/api';
import { modeName } from '../modes';
import type { ScreenProps } from '../screen';
import { Button, Page, Panel } from '../ui';

export function Performance({ info, state, go }: ScreenProps) {
  const selected: Instance | undefined = state.instances.find((i) => i.id === state.selectedInstanceId) ?? state.instances[0];
  return (
    <Page title="Performance">
      <Panel title="How this instance is set up" className="mb-3">
        <p className="mb-3 text-sm text-muted">
          {selected ? (
            <>
              <b className="text-white">{selected.name}</b> uses{' '}
              <b className="text-white">{selected.loader === 'fabric' ? modeName(selected.preset) : 'Vanilla'}</b>. The mode is
              chosen when an instance is created.
            </>
          ) : (
            'You have no instance yet. The mode is chosen when you create one.'
          )}
        </p>
        <Button onClick={() => go('instances')}>Create an instance</Button>
      </Panel>
      <Panel title="Mods on the list">
        <ul className="grid grid-cols-3 gap-2 text-sm">
          {info.modNames.map((mod) => (
            <li key={mod} className="rounded-lg border border-line bg-black/20 px-3 py-2">{mod}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">
          Added to Balanced and Max FPS instances from Modrinth when you press Play. A mod with no build for that version is skipped.
        </p>
      </Panel>
    </Page>
  );
}
