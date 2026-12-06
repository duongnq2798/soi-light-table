// Where the other sites live. tools/build.mjs fills in each origin per deployment.
const site = (label, url, extra = {}) => {
  const u = new URL(url);
  const base = url.slice(0, url.lastIndexOf("/") + 1);
  return { label, url, host: u.host, origin: u.origin, page: base, rulesUrl: base + "rules.json", ...extra };
};
export const CONFIG = {
  scriptedRouter: "%%SOI_ORIGIN%%/scripted-reader/v1",
  // The default router in agent-manifest.json: the site's free reader, or the scripted one.
  readerRouter: "%%READER_ROUTER%%",
  desks: {
    sending: site("Sending-Side Rules Desk: Vietnam", "%%SENDING_URL%%", { seal: "circle", tool: "sending_rules_vn" }),
    receiving: site("Receiving-Side Rules Desk: Japan", "%%RECEIVING_URL%%", { seal: "square", tool: "receiving_rules_jp" }),
    agency: site("Bến Mới Manpower", "%%AGENCY_URL%%", { seal: "triangle", tool: "ben_moi_manpower" }),
  },
};
