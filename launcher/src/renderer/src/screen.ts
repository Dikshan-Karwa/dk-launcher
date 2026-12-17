import type { AccountStatus, AppInfo, AppState, Result } from '../../common/api';
import type { RunAccount } from './screens/Account';

export type ScreenName = 'home' | 'instances' | 'skins' | 'performance' | 'settings' | 'signin' | 'mods';

export interface ScreenProps {
  info: AppInfo;
  state: AppState;
  /** Runs a change, shows any message, and says whether it worked. */
  run: (action: () => Promise<Result>) => Promise<boolean>;
  go: (screen: ScreenName) => void;
  account: AccountStatus;
  runAccount: RunAccount;
  uploadSkin: () => Promise<boolean>;
}
