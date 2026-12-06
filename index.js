/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { apiClient } from './src/api/client';
import { installErrorReporter } from './src/utils/errorReporter';

// JS crash reports -> backend relay (a no-op there unless the server has SENTRY_DSN).
installErrorReporter(apiClient.baseUrl);

AppRegistry.registerComponent(appName, () => App);
