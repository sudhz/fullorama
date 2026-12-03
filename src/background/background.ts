/**
 * Background entrypoint — handles the keyboard shortcut and registers the
 * uninstall survey URL.
 *
 * This runs once when the service worker (Chrome) or background script
 * (Firefox) starts, and re-runs on each wake. The command listener must be
 * registered synchronously so Chrome can wake the worker for it. The uninstall
 * URL only embeds a `source` label and the extension version — no user
 * identifiers.
 */

import { canSendFeedbackMetadata, extensionApi } from '../platform/extension-api';
import { buildFeedbackUrl, FEEDBACK_URL } from '../feedback';
import { toggleStoredEnabled } from '../storage/state';

declare const TARGET_BROWSER: 'chrome' | 'firefox';

const TOGGLE_COMMAND = 'toggle-fill';

extensionApi.commands.onCommand.addListener((command) => {
    if (command !== TOGGLE_COMMAND) {
        return;
    }
    void toggleStoredEnabled().catch(() => {
        // Storage can be unavailable while the worker is shutting down.
    });
});

const source = TARGET_BROWSER === 'firefox'
    ? 'firefox-uninstall'
    : 'chrome-uninstall';

async function registerUninstallUrl(): Promise<void> {
    const version = extensionApi.runtime.getManifest().version;
    const url = await canSendFeedbackMetadata()
        ? buildFeedbackUrl(source, version)
        : FEEDBACK_URL;
    const registration = extensionApi.runtime.setUninstallURL(url) as unknown as Promise<void>;
    await registration;
}

function refreshUninstallUrl(): void {
    void registerUninstallUrl().catch(() => {
        // Temporary Firefox installs may not support an uninstall URL.
    });
}

refreshUninstallUrl();

if (TARGET_BROWSER === 'firefox') {
    extensionApi.permissions.onAdded.addListener(refreshUninstallUrl);
    extensionApi.permissions.onRemoved.addListener(refreshUninstallUrl);
}
