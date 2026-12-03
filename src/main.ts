import { createApp } from 'vue';
import { createPinia } from 'pinia';
import ElementPlus from 'element-plus';
import 'element-plus/dist/index.css';
import './styles/globals.css';
import './styles/themes.css';
import App from './App.vue';
import './plugins';
import { useWorkspaceStore } from './stores/workspace';
import { useSettingsStore } from './stores/settings';

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(ElementPlus);
useWorkspaceStore(pinia).initialize();
app.mount('#app');
useSettingsStore(pinia).initialize();
