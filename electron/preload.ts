import { contextBridge, ipcRenderer } from 'electron';

export interface ElectronAPI {
  isElectron: boolean;
  platform: string;
  minimizeWindow: () => void;
  maximizeWindow: () => void;
  closeWindow: () => void;
  isWindowMaximized: () => Promise<boolean>;
  toggleVoiceAssistant: () => void;
  showNotification: (title: string, body: string) => void;
  onGlobalHotkey: (channel: string, callback: () => void) => () => void;
}

const api: ElectronAPI = {
  isElectron: true,
  platform: process.platform,
  minimizeWindow: () => {
    ipcRenderer.send('window-minimize');
  },
  maximizeWindow: () => {
    ipcRenderer.send('window-maximize');
  },
  closeWindow: () => {
    ipcRenderer.send('window-close');
  },
  isWindowMaximized: () => {
    return ipcRenderer.invoke('window-is-maximized');
  },
  toggleVoiceAssistant: () => {
    ipcRenderer.send('voice-toggle');
  },
  showNotification: (title: string, body: string) => {
    ipcRenderer.send('show-notification', { title, body });
  },
  onGlobalHotkey: (channel: string, callback: () => void) => {
    const validChannels = ['hotkey-quick-task', 'hotkey-alex-voice', 'hotkey-toggle-window'];
    if (validChannels.includes(channel)) {
      const handler = () => callback();
      ipcRenderer.on(channel, handler);
      return () => {
        ipcRenderer.removeListener(channel, handler);
      };
    }
    return () => {};
  }
};

contextBridge.exposeInMainWorld('electronAPI', api);
