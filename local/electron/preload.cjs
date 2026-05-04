// 灵记 LocalSoul · Electron preload
// 把白名单 API 挂到 window.lingji 供渲染端用。所有调用都通过 invoke，禁止暴露 ipcRenderer。

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("lingji", {
  runtime: "electron",

  // 灵签
  soulnote: {
    today: () => ipcRenderer.invoke("soulnote:today"),
    list: (limit) => ipcRenderer.invoke("soulnote:list", { limit }),
    portraitUrl: (filePath) => ipcRenderer.invoke("soulnote:portraitUrl", { filePath }),
    trigger: (force) => ipcRenderer.invoke("soulnote:trigger", { force }),
    onProgress: (cb) => {
      const handler = (_e, msg) => cb(msg);
      ipcRenderer.on("soulnote:progress", handler);
      return () => ipcRenderer.removeListener("soulnote:progress", handler);
    },
  },

  // 日记
  diary: {
    list: (opts) => ipcRenderer.invoke("diary:list", opts ?? {}),
    get: (id) => ipcRenderer.invoke("diary:get", { id }),
    create: (data) => ipcRenderer.invoke("diary:create", data),
    update: (id, data) => ipcRenderer.invoke("diary:update", { id, ...data }),
    delete: (id) => ipcRenderer.invoke("diary:delete", { id }),
    stats: () => ipcRenderer.invoke("diary:stats"),
    embed: (id) => ipcRenderer.invoke("diary:embed", { id }),
    onEmbedded: (cb) => {
      const handler = (_e, payload) => cb(payload);
      ipcRenderer.on("diary:embedded", handler);
      return () => ipcRenderer.removeListener("diary:embedded", handler);
    },
  },

  // 聊天（流式 + RAG）
  chat: {
    meta: () => ipcRenderer.invoke("chat:meta"),
    send: (messages, opts) => ipcRenderer.invoke("chat:send", { messages, ...(opts ?? {}) }),
    abort: (reqId) => ipcRenderer.send("chat:abort", reqId),
    onDelta: (cb) => {
      const handler = (_e, payload) => cb(payload);
      ipcRenderer.on("chat:delta", handler);
      return () => ipcRenderer.removeListener("chat:delta", handler);
    },
    onRag: (cb) => {
      const handler = (_e, payload) => cb(payload);
      ipcRenderer.on("chat:rag", handler);
      return () => ipcRenderer.removeListener("chat:rag", handler);
    },
  },
});
