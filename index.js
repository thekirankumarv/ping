import { AppRegistry } from 'react-native';
import { onFix } from './src/lib/location';
import { wake } from './src/lib/wake';
import 'expo-router/entry';

AppRegistry.registerHeadlessTask('PingWake', () => wake);
AppRegistry.registerHeadlessTask('PingLocation', () => onFix);
