'use strict'

const fs = require('node:fs')
const path = require('node:path')
const config = require('../project.config.json')
const ignored = new Set(config.packOptions.ignore.map(entry => entry.value))
const groups = {}
function scan(file) {
  if (ignored.has(file)) return
  const info = fs.statSync(file)
  if (info.isDirectory()) {
    for (const entry of fs.readdirSync(file)) scan(path.posix.join(file, entry))
    return
  }
  const folder = file.startsWith('assets/') ? path.posix.dirname(file) : 'game'
  groups[folder] = (groups[folder] || 0) + info.size
}
for (const entry of ['game.js', 'game.json', 'game', 'open-data', 'assets']) scan(entry)
const total = Object.values(groups).reduce((a,b) => a+b,0)
console.table(groups)
console.log('Runtime inputs before WeChat packaging:', total, 'bytes,', (total / 1048576).toFixed(2), 'MiB')
