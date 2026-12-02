import { app, BrowserWindow, ipcMain, safeStorage, Menu } from 'electron';
import path from 'node:path';
import Store from 'electron-store';

// 开发环境 URL
const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL'];

// 使用 electron-store 存储加密后的数据
const store = new Store({
  name: 'omniflow-secure',
  encryptionKey: 'omniflow-secure-storage-key' // 生产环境应使用更安全的密钥
});

// 安全存储 IPC 处理器
function setupSecureStorageHandlers() {
  // 检查 safeStorage 是否可用
  ipcMain.handle('secure-storage:available', () => {
    return safeStorage.isEncryptionAvailable();
  });

  // 保存加密数据
  ipcMain.handle('secure-storage:set', async (_event, key: string, value: string) => {
    try {
      if (safeStorage.isEncryptionAvailable()) {
        const encrypted = safeStorage.encryptString(value);
        store.set(key, encrypted.toString('base64'));
      } else {
        // 降级到 electron-store 的加密
        store.set(key, value);
      }
    } catch (error) {
      console.error('Failed to encrypt data:', error);
      throw error;
    }
  });

  // 读取加密数据
  ipcMain.handle('secure-storage:get', async (_event, key: string) => {
    try {
      const stored = store.get(key) as string | undefined;
      if (!stored) return null;

      if (safeStorage.isEncryptionAvailable()) {
        const buffer = Buffer.from(stored, 'base64');
        return safeStorage.decryptString(buffer);
      } else {
        return stored;
      }
    } catch (error) {
      console.error('Failed to decrypt data:', error);
      return null;
    }
  });

  // 删除数据
  ipcMain.handle('secure-storage:delete', async (_event, key: string) => {
    store.delete(key);
  });
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    // Native drag regions handle double-click maximize/restore on Windows.
    maximizable: true,
    resizable: true,
    // Hidden native title bar with Windows caption buttons over the app surface.
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#00000000',
      symbolColor: '#e5e5e5',
      height: 36
    },
    autoHideMenuBar: true,
    backgroundColor: '#171717',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // 加载应用
  if (VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  setupSecureStorageHandlers();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
