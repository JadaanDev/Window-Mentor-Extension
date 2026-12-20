import { I18N } from "../i18n.js";

let currentLang = "ar";
let currentActiveDomain = "";
let isDomainHidden = false;

function $(id) {
  return document.getElementById(id);
}

function showToast(text, isError = false) {
  const el = $("toast");
  el.textContent = text;
  el.classList.toggle("error", isError);
  el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 2200);
}

function applyLanguage(lang) {
  currentLang = lang === "en" ? "en" : "ar";
  const t = I18N[currentLang];
  document.documentElement.lang = currentLang;
  document.documentElement.dir = t.dir;

  $("brandTitle").textContent = t.brandTitle;
  $("brandSub").textContent = t.brandSub;
  $("langToggle").textContent = t.toggleLang;
  $("reconnectBtn").textContent = t.reconnect;
  $("openDashboardTitle").textContent = t.openDashboard;
  $("openDashboardSub").textContent = t.openDashboardSub;
  $("lblTabs").textContent = t.syncedTabs;
  $("lblAudible").textContent = t.audibleTabs;
  $("lblGroups").textContent = t.groupsCount;
  $("lblMuteAll").textContent = t.muteAll;
  $("secDisplay").textContent = t.sectionDisplay;
  $("lblFavicon").textContent = t.faviconLabel;
  $("optFavReal").textContent = t.faviconReal;
  $("optFavMono").textContent = t.faviconMonogram;
  $("optFavText").textContent = t.faviconText;
  $("secPrivacy").textContent = t.sectionPrivacy;
  $("lblIncognito").textContent = t.incognitoLabel;
  $("optIncHide").textContent = t.incognitoHide;
  $("optIncMask").textContent = t.incognitoMask;
  $("optIncShow").textContent = t.incognitoShow;
  $("lblHideIncAudio").textContent = t.hideIncognitoAudio;
  $("lblBlockIncCmds").textContent = t.blockIncognitoCmds;
  $("lblObsSafe").textContent = t.obsSafeMode;
  $("secBridge").textContent = t.sectionBridge;
  $("lblPort").textContent = t.portLabel;
  $("lblToken").textContent = t.tokenLabel;
  $("tokenInput").placeholder = t.tokenPlaceholder;
  $("autoPairBtn").textContent = t.autoPair;
  $("footerLink").textContent = t.footerLink;
  updateHideDomainButton();
}

function updateHideDomainButton() {
  const t = I18N[currentLang];
  const btn = $("hideDomainBtn");
  const lbl = $("lblHideDomain");
  if (!currentActiveDomain || currentActiveDomain.includes("://")) {
    btn.disabled = true;
    btn.classList.remove("active");
    lbl.textContent = t.noActiveDomain;
    return;
  }
  btn.disabled = false;
  btn.classList.toggle("active", isDomainHidden);
  lbl.textContent = (isDomainHidden ? t.unhideDomain : t.hideDomain) + ` (${currentActiveDomain})`;
}

async function refreshStatus() {
  const data = await chrome.runtime.sendMessage({ type: "get_status" });
  if (!data) return;

  const s = data.settings || {};
  applyLanguage(s.language || "ar");

  const t = I18N[currentLang];
  const badge = $("statusBadge");
  badge.className = "status-badge " + (data.connectionState || "offline");
  if (data.connectionState === "connected") {
    const ms = typeof data.latencyMs === "number" ? ` (${data.latencyMs}ms WS)` : " (WS)";
    $("statusText").textContent = t.statusConnected + ms;
  } else if (data.connectionState === "connecting") {
    $("statusText").textContent = t.statusConnecting;
  } else {
    $("statusText").textContent = t.statusOffline;
  }

  const stats = data.stats || {};
  $("statTabs").textContent = String(stats.tabCount || 0);
  $("statAudible").textContent = String(stats.audibleCount || 0);
  $("statGroups").textContent = String(stats.groupCount || 0);

  currentActiveDomain = data.activeDomain || "";
  isDomainHidden = Boolean(data.isActiveDomainHidden);
  updateHideDomainButton();

  $("faviconMode").value = s.faviconMode || "real";
  $("incognitoMode").value = s.incognitoMode || "hide";
  $("hideIncognitoAudio").checked = s.hideIncognitoAudio !== false;
  $("blockIncognitoCommands").checked = s.blockIncognitoCommands !== false;
  $("obsSafeMode").checked = Boolean(s.obsSafeMode);
  $("portInput").value = String(s.port || 29055);
  $("tokenInput").value = s.token || "";
  $("hiddenCountChip").textContent = `${(s.hiddenDomains || []).length} ${t.hiddenDomainsCount}`;
}

async function savePatch(patch) {
  await chrome.runtime.sendMessage({ type: "update_settings", patch });
  showToast(I18N[currentLang].saved);
  setTimeout(refreshStatus, 200);
}

$("langToggle").addEventListener("click", () => {
  const next = currentLang === "ar" ? "en" : "ar";
  savePatch({ language: next });
});

$("openDashboardBtn").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "open_dashboard" });
  window.close();
});

$("reconnectBtn").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "reconnect" });
  setTimeout(refreshStatus, 400);
});

$("autoPairBtn").addEventListener("click", async () => {
  const res = await chrome.runtime.sendMessage({ type: "auto_pair" });
  if (res && res.ok) {
    showToast(I18N[currentLang].pairedOk);
    setTimeout(refreshStatus, 350);
  } else {
    showToast(I18N[currentLang].pairedFail, true);
  }
});

$("muteAllBtn").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "mute_all" });
  showToast(I18N[currentLang].saved);
  setTimeout(refreshStatus, 250);
});

$("hideDomainBtn").addEventListener("click", async () => {
  if (!currentActiveDomain) return;
  await chrome.runtime.sendMessage({ type: "toggle_domain", domain: currentActiveDomain });
  showToast(I18N[currentLang].saved);
  setTimeout(refreshStatus, 200);
});

$("faviconMode").addEventListener("change", (e) => savePatch({ faviconMode: e.target.value }));
$("incognitoMode").addEventListener("change", (e) => savePatch({ incognitoMode: e.target.value }));
$("hideIncognitoAudio").addEventListener("change", (e) => savePatch({ hideIncognitoAudio: e.target.checked }));
$("blockIncognitoCommands").addEventListener("change", (e) => savePatch({ blockIncognitoCommands: e.target.checked }));
$("obsSafeMode").addEventListener("change", (e) => savePatch({ obsSafeMode: e.target.checked }));
$("portInput").addEventListener("change", (e) => {
  const p = Math.max(1024, Math.min(65535, parseInt(e.target.value, 10) || 29055));
  savePatch({ port: p });
});
$("tokenInput").addEventListener("change", (e) => savePatch({ token: e.target.value.trim() }));

refreshStatus();
setInterval(refreshStatus, 2500);
