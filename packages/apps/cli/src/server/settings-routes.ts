import { changeSettingsBody, type SettingsResponse } from '@pairview/shared';
import type { UserSettings } from '../user-settings.js';
import type { Api } from './api.js';

export function registerSettingsRoutes(api: Api, userSettings: UserSettings): void {
  api.get('/settings', (): SettingsResponse => userSettings.read());

  api.put('/settings', { schema: { body: changeSettingsBody } }, (request): SettingsResponse =>
    userSettings.change(request.body),
  );
}
