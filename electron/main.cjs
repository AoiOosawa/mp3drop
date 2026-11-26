const { app, BrowserWindow, protocol, net, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

// app:// という専用の入り口を作る。WebAssembly (変換の辞書) の読み込みを、ブラウザと同じように動かすため。
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

const distDir = path.join(__dirname, '..', 'dist');

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 800,
    autoHideMenuBar: true,
    title: 'うたかな',
  });

  win.loadURL('app://localhost/index.html');

  // 画面内のリンク (GitHub など) は、既定のブラウザーで開く
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  protocol.handle('app', async (request) => {
    const { pathname } = new URL(request.url);
    const relative = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
    const filePath = path.normalize(path.join(distDir, relative));

    // dist フォルダーの外は読ませない
    if (!filePath.startsWith(distDir)) {
      return new Response('Forbidden', { status: 403 });
    }

    const res = await net.fetch(pathToFileURL(filePath).toString());

    // wasm は application/wasm として渡す (これがないと読み込みに失敗することがある)
    if (filePath.endsWith('.wasm')) {
      return new Response(res.body, {
        status: res.status,
        headers: { 'content-type': 'application/wasm' },
      });
    }

    return res;
  });

  createWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});
