/// <reference types="vite/client" />
import type { LauncherApi } from '../../common/api';

declare global {
  interface Window {
    launcher: LauncherApi;
  }
}
