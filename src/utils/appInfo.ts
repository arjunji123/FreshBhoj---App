// Single source of truth for the build version shown in the UI. Kept in step
// with package.json (and the native versionName) rather than typed by hand in screens.
const pkg = require('../../package.json') as { version?: string };

export const APP_VERSION: string = pkg?.version ?? '';
