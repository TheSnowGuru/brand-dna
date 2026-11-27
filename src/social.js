// Social profile links, ignoring share/intent buttons.

const NETWORKS = [
  ['twitter', /^(?:www\.|mobile\.)?(?:twitter\.com|x\.com)$/],
  ['facebook', /^(?:www\.|m\.)?(?:facebook\.com|fb\.com)$/],
  ['instagram', /^(?:www\.)?instagram\.com$/],
  ['linkedin', /^(?:[a-z]{2,3}\.)?linkedin\.com$/],
  ['youtube', /^(?:www\.|m\.)?(?:youtube\.com|youtu\.be)$/],
  ['tiktok', /^(?:www\.)?tiktok\.com$/],
  ['pinterest', /^(?:[a-z]{2,3}\.)?pinterest\.(?:com|[a-z.]{2,6})$/],
  ['threads', /^(?:www\.)?threads\.(?:net|com)$/],
  ['github', /^(?:www\.)?github\.com$/],
  ['discord', /^(?:www\.)?discord\.(?:gg|com)$/],
  ['telegram', /^(?:www\.)?t\.me$/],
  ['whatsapp', /^(?:www\.|api\.)?(?:wa\.me|whatsapp\.com)$/],
  ['medium', /^(?:[\w-]+\.)?medium\.com$/],
  ['bluesky', /^(?:www\.)?bsky\.app$/],
  ['snapchat', /^(?:www\.)?snapchat\.com$/],
  ['reddit', /^(?:www\.)?reddit\.com$/],
];

const SHARE_PATH = /\/(intent|share|sharer|sharing|shareArticle|pin\/create|dialog|send)\b|[?&](u|url|text)=/i;

/** @param {string[]} hrefs absolute URLs */
export function extractSocial(hrefs) {
  const social = {};
  for (const href of hrefs) {
    let u;
    try { u = new URL(href); } catch { continue; }
    const host = u.hostname.toLowerCase();
    const hit = NETWORKS.find(([, re]) => re.test(host));
    if (!hit || social[hit[0]]) continue;
    if (SHARE_PATH.test(u.pathname + u.search)) continue;
    if (u.pathname === '/' || u.pathname === '') continue;
    social[hit[0]] = u.href;
  }
  return social;
}
