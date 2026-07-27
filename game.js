'use strict'

const WechatGameRuntime = require('./game/wechat-runtime')

const runtime = new WechatGameRuntime(wx)
runtime.start()

module.exports = runtime
