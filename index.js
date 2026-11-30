import { AppRegistry } from 'react-native';
import { wake } from './src/lib/wake';
import 'expo-router/entry';

AppRegistry.registerHeadlessTask('PingWake', () => wake);
