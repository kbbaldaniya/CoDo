import { registerRootComponent } from 'expo';
import { installWebAlert } from './src/utils/webAlert';
import App from './App';

installWebAlert();

registerRootComponent(App);
