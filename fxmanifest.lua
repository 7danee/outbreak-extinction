fx_version 'cerulean'
game 'gta5'
lua54 'yes'

author '7danee'
description 'Outbreak Extinction — standalone survival/PvP extinction gamemode (TypeScript + React NUI)'
version '0.9.0'
repository 'https://github.com/7danee/outbreak-extinction'

-- Compiled by esbuild (npm run build)
client_script 'dist/client.js'
server_script 'dist/server.js'

-- React NUI, built by Vite (npm run build:web)
-- Single self-contained NUI file (JS/CSS/fonts inlined by vite-plugin-singlefile).
ui_page 'web/dist/index.html'

-- Branded loading screen that blends into the login. Manual shutdown lets the
-- client dismiss it exactly when the login NUI is ready (seamless hand-off).
loadscreen 'web-load/index.html'
loadscreen_manual_shutdown 'yes'

files {
    'web/dist/index.html',
    'web-load/index.html',
}
