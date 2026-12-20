export const DEFAULT_SETTINGS = {
  language: "ar",
  port: 29055,
  token: "",
  faviconMode: "real", // "real" (default) | "monogram" | "text"
  incognitoMode: "hide", // "hide" (default) | "mask" | "show"
  hideIncognitoAudio: true,
  blockIncognitoCommands: true,
  obsSafeMode: false,
  hiddenDomains: ["1password.com"]
};

export function extractDomain(url) {
  if (!url) return "";
  try {
    const u = new URL(url);
    if (u.protocol === "chrome:" || u.protocol === "brave:" || u.protocol === "edge:" || u.protocol === "about:") {
      return u.protocol.replace(":", "") + "://" + (u.hostname || "");
    }
    return (u.hostname || "").replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

export function isDomainBlocked(domain, hiddenDomains) {
  if (!domain || !Array.isArray(hiddenDomains) || hiddenDomains.length === 0) return false;
  const d = domain.toLowerCase();
  for (const rawPattern of hiddenDomains) {
    const p = String(rawPattern || "").trim().toLowerCase();
    if (!p) continue;
    if (p.includes("*")) {
      const escaped = p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
      try {
        if (new RegExp("^" + escaped + "$", "i").test(d)) return true;
      } catch {
        // ignore invalid regex
      }
    } else if (d === p || d.endsWith("." + p) || d.includes(p)) {
      return true;
    }
  }
  return false;
}

export function sanitizeTab(tab, settings, favIconDataUrl) {
  const domain = extractDomain(tab.url || tab.pendingUrl || "");
  const isIncognito = Boolean(tab.incognito);
  const blocked = isDomainBlocked(domain, settings.hiddenDomains);

  if (isIncognito && settings.incognitoMode === "hide") {
    return null;
  }

  const maskedIncognito = isIncognito && settings.incognitoMode === "mask";
  const maskedObs = Boolean(settings.obsSafeMode) && blocked;
  const shouldMask = maskedIncognito || blocked || maskedObs;

  const muted = Boolean(tab.mutedInfo && tab.mutedInfo.muted);
  let audible = Boolean(tab.audible);
  if (isIncognito && settings.hideIncognitoAudio) {
    audible = false;
  }

  return {
    id: tab.id,
    windowId: tab.windowId,
    index: tab.index,
    title: shouldMask ? (isIncognito ? "Private Tab" : "Hidden Tab") : (tab.title || domain || "New Tab"),
    url: shouldMask ? "" : (tab.url || ""),
    domain: shouldMask ? (isIncognito ? "private" : "hidden") : domain,
    active: Boolean(tab.active),
    pinned: Boolean(tab.pinned),
    audible,
    muted,
    incognito: isIncognito,
    groupId: typeof tab.groupId === "number" ? tab.groupId : -1,
    masked: shouldMask,
    sensitive: blocked,
    favIconDataUrl: shouldMask ? "" : (favIconDataUrl || "")
  };
}
