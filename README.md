# 考编刷题应用

一个基于 Vue 的纯前端刷题应用原型，适用于微信小程序/H5 双端思路：

- 每日 10 题
- 再来 10 题
- 错题本
- 环形题库替换机制
- 优先使用 Transformers.js 在前端本地生成题目
- 使用 `wx.setStorage` / `wx.getStorageSync` 做缓存，浏览器环境自动回退到 `localStorage`
- 无后端、无接口、纯前端运行

## 运行方式

直接用浏览器打开 `index.html`，或通过任意静态文件服务器启动。

## 微信小程序接入说明

当前仓库将核心逻辑放在 `src/services` 与 `src/utils` 中；若接入 Vue 系微信小程序框架（如 uni-app / Taro Vue），可直接复用这些逻辑层代码，并保留 `wx` 缓存分支。
