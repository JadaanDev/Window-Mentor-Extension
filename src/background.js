import { DEFAULT_SETTINGS, extractDomain, isDomainBlocked, sanitizeTab } from "./privacy.js";
import { getFaviconDataUri } from "./favicon-cache.js";

const EXT_VERSION = "1.0.0";
const KEEPALIVE_ALARM = "wm_brave_keepalive";

let settings = { ...DEFAULT_SETTINGS };
let ws = null;
let connectionState = "offline"; // "connected" | "connecting" | "offline"
let lastLatencyMs = null;
let lastPingSentAt = 0;
let reconnectAttempt = 0;
let reconnectTimer = null;
let syncDebounceTimer = null;
let lastStats = { tabCount: 0, audibleCount: 0, groupCount: 0, sensitiveExposed: false };
const tabLastActiveMap = new Map();

async function loadSettings() {
  const stored = await chrome.storage.local.get("wm_settings");
  settings = { ...DEFAULT_SETTINGS, ...(stored.wm_settings || {}) };
  if (!Array.isArray(settings.hiddenDomains)) settings.hiddenDomains = [...DEFAULT_SETTINGS.hiddenDomains];
  return settings;
}

async function saveSettings(patch, pushToPlugin = true) {
  settings = { ...settings, ...patch };
  await chrome.storage.local.set({ wm_settings: settings });
  if (pushToPlugin) {
    sendWs({ type: "settings_sync", settings: publicSettingsPayload() });
    scheduleSnapshot(60);
  }
}

function publicSettingsPayload() {
  return {
    language: settings.language,
    faviconMode: settings.faviconMode,
    incognitoMode: settings.incognitoMode,
    hideIncognitoAudio: settings.hideIncognitoAudio,
    blockIncognitoCommands: settings.blockIncognitoCommands,
    obsSafeMode: settings.obsSafeMode,
    hiddenDomains: settings.hiddenDomains
  };
}

function sendWs(obj) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return false;
  try {
    ws.send(JSON.stringify(obj));
    return true;
  } catch {
    return false;
  }
}

async function tryAutoPair() {
  try {
    const res = await fetch(`http://127.0.0.1:${settings.port}/api/brave/pair`, { method: "GET" });
    if (!res.ok) return false;
    const data = await res.json();
    if (data && data.token) {
      await saveSettings({ token: data.token }, false);
      return true;
    }
  } catch {
    // Plugin not running yet
  }
  return false;
}

async function connectWebSocket() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  connectionState = "connecting";

  if (!settings.token) {
    await tryAutoPair();
  }

  const url = `ws://127.0.0.1:${settings.port}/ws/brave?token=${encodeURIComponent(settings.token || "")}`;
  try {
    ws = new WebSocket(url);
  } catch {
    connectionState = "offline";
    scheduleReconnect();
    return;
  }

  ws.onopen = () => {
    connectionState = "connected";
    reconnectAttempt = 0;
    sendWs({
      type: "hello",
      version: EXT_VERSION,
      browser: "brave",
      settings: publicSettingsPayload()
    });
    sendPing();
    pushStateSnapshot();
  };

  ws.onmessage = async (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }

    if (msg.type === "pong") {
      if (lastPingSentAt > 0) {
        lastLatencyMs = Math.max(1, Date.now() - lastPingSentAt);
      }
      return;
    }

    if (msg.type === "settings_update" && msg.settings) {
      await saveSettings(msg.settings, false);
      scheduleSnapshot(50);
      return;
    }

    if (msg.type === "request_snapshot") {
      await pushStateSnapshot();
      return;
    }

    if (msg.type === "command") {
      const started = Date.now();
      let ok = true;
      let error = "";
      try {
        await executeCommand(msg.action, msg.payload || {});
      } catch (err) {
        ok = false;
        error = err && err.message ? err.message : String(err);
      }
      sendWs({
        type: "command_ack",
        reqId: msg.reqId || "",
        action: msg.action || "",
        ok,
        error,
        latencyMs: Date.now() - started
      });
      scheduleSnapshot(80);
    }
  };

  ws.onerror = () => {
    // onclose will handle reconnect
  };

  ws.onclose = () => {
    ws = null;
    connectionState = "offline";
    lastLatencyMs = null;
    scheduleReconnect();
  };
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  const delays = [1000, 2000, 3500, 5000];
  const delay = delays[Math.min(reconnectAttempt, delays.length - 1)];
  reconnectAttempt++;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectWebSocket();
  }, delay);
}

function sendPing() {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  lastPingSentAt = Date.now();
  sendWs({ type: "ping", ts: lastPingSentAt });
}

function scheduleSnapshot(delayMs = 120) {
  if (syncDebounceTimer) clearTimeout(syncDebounceTimer);
  syncDebounceTimer = setTimeout(() => {
    syncDebounceTimer = null;
    pushStateSnapshot();
  }, delayMs);
}

async function buildSnapshot() {
  const [windows, tabs, groups] = await Promise.all([
    chrome.windows.getAll({ populate: false }),
    chrome.tabs.query({}),
    chrome.tabGroups ? chrome.tabGroups.query({}) : Promise.resolve([])
  ]);

  let sensitiveExposed = false;
  const sanitizedTabs = [];

  for (const tab of tabs) {
    const domain = extractDomain(tab.url || tab.pendingUrl || "");
    if (tab.active && isDomainBlocked(domain, settings.hiddenDomains)) {
      sensitiveExposed = true;
    }
    let favData = "";
    if (settings.faviconMode === "real" && tab.favIconUrl && !tab.incognito && !isDomainBlocked(domain, settings.hiddenDomains)) {
      favData = await getFaviconDataUri(tab.favIconUrl);
    }
    const clean = sanitizeTab(tab, settings, favData);
    if (clean) {
      clean.lastActive = tabLastActiveMap.get(tab.id) || (tab.active ? Date.now() : 0);
      sanitizedTabs.push(clean);
    }
  }

  const sanitizedWindows = windows
    .filter((w) => !(w.incognito && settings.incognitoMode === "hide"))
    .map((w) => ({
      id: w.id,
      focused: Boolean(w.focused),
      incognito: Boolean(w.incognito),
      state: w.state || "normal",
      left: w.left || 0,
      top: w.top || 0,
      width: w.width || 0,
      height: w.height || 0
    }));

  const sanitizedGroups = (groups || []).map((g) => ({
    id: g.id,
    windowId: g.windowId,
    title: g.title || "",
    color: g.color || "grey",
    collapsed: Boolean(g.collapsed)
  }));

  lastStats = {
    tabCount: sanitizedTabs.length,
    audibleCount: sanitizedTabs.filter((t) => t.audible).length,
    groupCount: sanitizedGroups.length,
    sensitiveExposed
  };

  return {
    type: "state_snapshot",
    ts: Date.now(),
    sensitiveExposed,
    settings: publicSettingsPayload(),
    windows: sanitizedWindows,
    tabs: sanitizedTabs,
    groups: sanitizedGroups
  };
}

async function pushStateSnapshot() {
  const snapshot = await buildSnapshot();
  sendWs(snapshot);
}

async function getTargetTab(payload) {
  if (payload && typeof payload.tabId === "number" && payload.tabId > 0) {
    try {
      return await chrome.tabs.get(payload.tabId);
    } catch {
      return null;
    }
  }
  const active = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return active[0] || null;
}

function guardIncognito(tab) {
  if (tab && tab.incognito && settings.blockIncognitoCommands) {
    throw new Error("Incognito commands are blocked by privacy settings");
  }
}

async function executeCommand(action, payload) {
  switch (action) {
    case "activate_tab": {
      const tab = await getTargetTab(payload);
      if (!tab) return;
      guardIncognito(tab);
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
      tabLastActiveMap.set(tab.id, Date.now());
      return;
    }

    case "activate_or_open_domain": {
      const domain = String(payload.domain || "").trim().toLowerCase();
      const fallbackUrl = String(payload.url || "").trim();
      const all = await chrome.tabs.query({});
      const matches = all.filter((t) => {
        if (t.incognito && settings.blockIncognitoCommands) return false;
        const d = extractDomain(t.url || "");
        return domain && (d === domain || d.endsWith("." + domain) || (t.url || "").toLowerCase().includes(domain));
      });
      if (matches.length > 0) {
        let target = matches[0];
        if (payload.cycle && matches.length > 1) {
          const activeIdx = matches.findIndex((t) => t.active);
          target = matches[(activeIdx + 1) % matches.length];
        }
        await chrome.tabs.update(target.id, { active: true });
        await chrome.windows.update(target.windowId, { focused: true });
      } else if (fallbackUrl || domain) {
        const openUrl = fallbackUrl || (domain.startsWith("http") ? domain : "https://" + domain);
        await chrome.tabs.create({ url: openUrl, active: true });
      }
      return;
    }

    case "close_tab": {
      const tab = await getTargetTab(payload);
      if (!tab) return;
      guardIncognito(tab);
      await chrome.tabs.remove(tab.id);
      return;
    }

    case "reopen_closed": {
      if (chrome.sessions && chrome.sessions.restore) {
        await chrome.sessions.restore();
      }
      return;
    }

    case "close_unpinned": {
      const active = await getTargetTab(payload);
      if (!active) return;
      guardIncognito(active);
      const inWin = await chrome.tabs.query({ windowId: active.windowId, pinned: false });
      const ids = inWin.map((t) => t.id);
      if (ids.length > 0) await chrome.tabs.remove(ids);
      return;
    }

    case "toggle_mute": {
      let tab = await getTargetTab(payload);
      if (!payload.tabId) {
        const audible = await chrome.tabs.query({ audible: true });
        const allowed = audible.filter((t) => !(t.incognito && settings.blockIncognitoCommands));
        if (allowed.length > 0) tab = allowed[0];
      }
      if (!tab) return;
      guardIncognito(tab);
      const muted = Boolean(tab.mutedInfo && tab.mutedInfo.muted);
      await chrome.tabs.update(tab.id, { muted: !muted });
      return;
    }

    case "mute_all": {
      const tabs = await chrome.tabs.query({});
      for (const t of tabs) {
        if (t.incognito && settings.blockIncognitoCommands) continue;
        if (t.audible || (t.mutedInfo && !t.mutedInfo.muted)) {
          await chrome.tabs.update(t.id, { muted: true });
        }
      }
      return;
    }

    case "unmute_all": {
      const tabs = await chrome.tabs.query({ muted: true });
      for (const t of tabs) {
        if (t.incognito && settings.blockIncognitoCommands) continue;
        await chrome.tabs.update(t.id, { muted: false });
      }
      return;
    }

    case "toggle_pin": {
      const tab = await getTargetTab(payload);
      if (!tab) return;
      guardIncognito(tab);
      await chrome.tabs.update(tab.id, { pinned: !tab.pinned });
      return;
    }

    case "duplicate_tab": {
      const tab = await getTargetTab(payload);
      if (!tab) return;
      guardIncognito(tab);
      await chrome.tabs.duplicate(tab.id);
      return;
    }

    case "detach_tab": {
      const tab = await getTargetTab(payload);
      if (!tab) return;
      guardIncognito(tab);
      const createOpts = { tabId: tab.id, focused: true };
      if (typeof payload.left === "number") createOpts.left = Math.round(payload.left);
      if (typeof payload.top === "number") createOpts.top = Math.round(payload.top);
      await chrome.windows.create(createOpts);
      return;
    }

    case "new_tab": {
      const url = payload.url ? String(payload.url) : undefined;
      if (payload.newWindow) {
        await chrome.windows.create({ url, incognito: Boolean(payload.incognito), focused: true });
      } else {
        await chrome.tabs.create({ url, active: true });
      }
      return;
    }

    case "nav": {
      const tab = await getTargetTab(payload);
      if (!tab) return;
      guardIncognito(tab);
      const mode = String(payload.mode || "reload").toLowerCase();
      if (mode === "back") await chrome.tabs.goBack(tab.id);
      else if (mode === "forward") await chrome.tabs.goForward(tab.id);
      else if (mode === "hard_reload") await chrome.tabs.reload(tab.id, { bypassCache: true });
      else await chrome.tabs.reload(tab.id);
      return;
    }

    case "cycle_group": {
      if (!chrome.tabGroups) return;
      const groups = await chrome.tabGroups.query({});
      if (!groups.length) return;
      let group = null;
      if (payload.groupName) {
        const needle = String(payload.groupName).toLowerCase();
        group = groups.find((g) => (g.title || "").toLowerCase().includes(needle));
      }
      if (!group && payload.groupColor) {
        group = groups.find((g) => g.color === payload.groupColor);
      }
      if (!group) group = groups[0];

      const groupTabs = await chrome.tabs.query({ groupId: group.id });
      if (!groupTabs.length) return;
      const idx = groupTabs.findIndex((t) => t.active);
      const next = groupTabs[(idx + 1) % groupTabs.length];
      await chrome.tabs.update(next.id, { active: true });
      await chrome.windows.update(next.windowId, { focused: true });
      return;
    }

    case "toggle_group_collapse": {
      if (!chrome.tabGroups) return;
      const groups = await chrome.tabGroups.query({});
      if (!groups.length) return;
      let group = null;
      if (payload.groupName) {
        const needle = String(payload.groupName).toLowerCase();
        group = groups.find((g) => (g.title || "").toLowerCase().includes(needle));
      }
      if (!group) group = groups[0];
      await chrome.tabGroups.update(group.id, { collapsed: !group.collapsed });
      return;
    }

    case "open_workspace": {
      const urls = Array.isArray(payload.urls) ? payload.urls.filter(Boolean) : [];
      if (!urls.length) return;
      if (payload.newWindow) {
        await chrome.windows.create({ url: urls, focused: true });
      } else {
        const existing = await chrome.tabs.query({});
        let focusedFirst = false;
        for (const u of urls) {
          const dom = extractDomain(u);
          const found = existing.find((t) => extractDomain(t.url || "") === dom && (t.url || "").startsWith(u.split("?")[0]));
          if (found) {
            if (!focusedFirst) {
              await chrome.tabs.update(found.id, { active: true });
              await chrome.windows.update(found.windowId, { focused: true });
              focusedFirst = true;
            }
          } else {
            const created = await chrome.tabs.create({ url: u, active: !focusedFirst });
            if (!focusedFirst) {
              await chrome.windows.update(created.windowId, { focused: true });
              focusedFirst = true;
            }
          }
        }
      }
      return;
    }

    case "close_workspace": {
      const urls = Array.isArray(payload.urls) ? payload.urls.filter(Boolean) : [];
      if (!urls.length) return;
      const all = await chrome.tabs.query({});
      const toClose = all
        .filter((t) => urls.some((u) => (t.url || "").startsWith(u.split("?")[0])))
        .map((t) => t.id);
      if (toClose.length) await chrome.tabs.remove(toClose);
      return;
    }

    case "panic_hide": {
      const all = await chrome.tabs.query({});
      const windows = await chrome.windows.getAll({ populate: true });
      for (const win of windows) {
        if (win.incognito) {
          await chrome.windows.update(win.id, { state: "minimized" });
          continue;
        }
        const activeTab = (win.tabs || []).find((t) => t.active);
        if (activeTab && isDomainBlocked(extractDomain(activeTab.url || ""), settings.hiddenDomains)) {
          const safeTab = (win.tabs || []).find((t) => !isDomainBlocked(extractDomain(t.url || ""), settings.hiddenDomains));
          if (safeTab) {
            await chrome.tabs.update(safeTab.id, { active: true });
          } else {
            await chrome.windows.update(win.id, { state: "minimized" });
          }
        }
      }
      if (payload.toggleObsSafeMode) {
        await saveSettings({ obsSafeMode: !settings.obsSafeMode }, true);
      }
      return;
    }

    case "privacy_cycle": {
      const order = ["hide", "mask", "show"];
      const next = order[(order.indexOf(settings.incognitoMode) + 1) % order.length];
      await saveSettings({ incognitoMode: next }, true);
      return;
    }

    case "block_current_domain": {
      const tab = await getTargetTab(payload);
      if (!tab) return;
      const domain = extractDomain(tab.url || "");
      if (!domain) return;
      const list = new Set(settings.hiddenDomains || []);
      if (list.has(domain)) list.delete(domain);
      else list.add(domain);
      await saveSettings({ hiddenDomains: Array.from(list) }, true);
      return;
    }

    case "media_ctrl": {
      // Optional scripting permission for play/pause/skip in background media tab
      const granted = await chrome.permissions.contains({ permissions: ["scripting"] });
      if (!granted) return;
      let tab = await getTargetTab(payload);
      if (!payload.tabId) {
        const audible = await chrome.tabs.query({ audible: true });
        if (audible.length > 0) tab = audible[0];
      }
      if (!tab) return;
      guardIncognito(tab);
      const op = String(payload.op || "play_pause");
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (operation) => {
          const el = document.querySelector("video, audio");
          if (!el) return;
          if (operation === "skip") el.currentTime = Math.min(el.duration || el.currentTime + 10, el.currentTime + 10);
          else if (el.paused) el.play().catch(() => {});
          else el.pause();
        },
        args: [op]
      });
      return;
    }
  }
}

// Chrome event listeners
chrome.tabs.onActivated.addListener((info) => {
  tabLastActiveMap.set(info.tabId, Date.now());
  scheduleSnapshot(60);
});
chrome.tabs.onUpdated.addListener((_id, changeInfo) => {
  if (changeInfo.title || changeInfo.url || changeInfo.status === "complete" || typeof changeInfo.audible === "boolean" || changeInfo.mutedInfo || typeof changeInfo.pinned === "boolean" || changeInfo.favIconUrl) {
    scheduleSnapshot(100);
  }
});
chrome.tabs.onRemoved.addListener((tabId) => {
  tabLastActiveMap.delete(tabId);
  scheduleSnapshot(80);
});
chrome.tabs.onCreated.addListener(() => scheduleSnapshot(120));
chrome.tabs.onMoved.addListener(() => scheduleSnapshot(120));
chrome.windows.onFocusChanged.addListener(() => scheduleSnapshot(80));
if (chrome.tabGroups) {
  chrome.tabGroups.onCreated.addListener(() => scheduleSnapshot(100));
  chrome.tabGroups.onUpdated.addListener(() => scheduleSnapshot(100));
  chrome.tabGroups.onRemoved.addListener(() => scheduleSnapshot(100));
}

// Keepalive alarm for MV3 service worker + WebSocket heartbeat
chrome.alarms.create(KEEPALIVE_ALARM, { periodInMinutes: 0.4 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== KEEPALIVE_ALARM) return;
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    connectWebSocket();
  } else {
    sendPing();
  }
});

// Messages from Official Companion Popup
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    if (msg.type === "get_status") {
      const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      const activeDomain = activeTab ? extractDomain(activeTab.url || "") : "";
      sendResponse({
        connectionState,
        latencyMs: lastLatencyMs,
        stats: lastStats,
        settings,
        activeDomain,
        isActiveDomainHidden: isDomainBlocked(activeDomain, settings.hiddenDomains),
        dashboardUrl: `http://127.0.0.1:${settings.port}/#brave`
      });
      return;
    }
    if (msg.type === "update_settings") {
      const portOrTokenChanged = (msg.patch.port && msg.patch.port !== settings.port) || (typeof msg.patch.token === "string" && msg.patch.token !== settings.token);
      await saveSettings(msg.patch, true);
      if (portOrTokenChanged && ws) {
        try { ws.close(); } catch { }
        ws = null;
        connectWebSocket();
      }
      sendResponse({ ok: true, settings });
      return;
    }
    if (msg.type === "reconnect") {
      if (ws) { try { ws.close(); } catch { } ws = null; }
      reconnectAttempt = 0;
      await connectWebSocket();
      sendResponse({ ok: true });
      return;
    }
    if (msg.type === "auto_pair") {
      const ok = await tryAutoPair();
      if (ok) {
        if (ws) { try { ws.close(); } catch { } ws = null; }
        await connectWebSocket();
      }
      sendResponse({ ok, token: settings.token });
      return;
    }
    if (msg.type === "mute_all") {
      await executeCommand("mute_all", {});
      scheduleSnapshot(60);
      sendResponse({ ok: true });
      return;
    }
    if (msg.type === "unmute_all") {
      await executeCommand("unmute_all", {});
      scheduleSnapshot(60);
      sendResponse({ ok: true });
      return;
    }
    if (msg.type === "toggle_domain" && msg.domain) {
      const list = new Set(settings.hiddenDomains || []);
      if (list.has(msg.domain)) list.delete(msg.domain);
      else list.add(msg.domain);
      await saveSettings({ hiddenDomains: Array.from(list) }, true);
      sendResponse({ ok: true, hiddenDomains: settings.hiddenDomains });
      return;
    }
    if (msg.type === "open_dashboard") {
      const dashUrl = `http://127.0.0.1:${settings.port}/#brave`;
      const existing = await chrome.tabs.query({ url: `http://127.0.0.1:${settings.port}/*` });
      if (existing.length > 0) {
        await chrome.tabs.update(existing[0].id, { active: true, url: dashUrl });
        await chrome.windows.update(existing[0].windowId, { focused: true });
      } else {
        await chrome.tabs.create({ url: dashUrl, active: true });
      }
      sendResponse({ ok: true });
      return;
    }
    sendResponse({ ok: false });
  })();
  return true;
});

// Boot
loadSettings().then(() => connectWebSocket());
