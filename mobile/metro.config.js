const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
// `compartido/` está fuera de esta carpeta y lo usa también la web.
config.watchFolders = [path.resolve(__dirname, '../compartido')]
module.exports = config
