// Lightweight, explainable tone heuristics. No ML, no network.

const STOPWORDS = new Set(`a about above after again all also am an and any are as at be because been
before being below between both but by can could did do does doing down during each few for from
further get got had has have having he her here hers him his how i if in into is it its itself just
let me more most my no nor not now of off on once only or other our ours out over own same she should
so some such than that the their theirs them then there these they this those through to too under
until up very was we were what when where which while who whom why will with would you your yours
yourself new one us via per get see use make every way like home page welcome menu login sign log
inc llc ltd co com www http https skip content main click here read learn`.split(/\s+/));

const FORMAL = ['solutions', 'enterprise', 'professional', 'comprehensive', 'ensure', 'leverage',
  'organization', 'organisation', 'compliance', 'services', 'industry', 'expertise', 'deliver',
  'stakeholders', 'optimize', 'optimise', 'strategic', 'excellence', 'integrity', 'clients',
  'commitment', 'furthermore', 'therefore', 'regarding', 'establish', 'facilitate', 'corporate',
  'trusted', 'secure', 'governance', 'reliable', 'institution', 'partners'];
const CASUAL = ['hey', 'awesome', 'cool', 'love', 'super', 'fun', 'yay', 'wow', 'stuff', 'gonna',
  'wanna', 'folks', 'guys', 'totally', 'crazy', 'epic', 'vibes', 'oops', 'kinda', 'okay', 'ok',
  'easy', 'hi', 'hello', 'buddy', 'friends', 'yummy', 'happy', 'lol', 'omg'];
const ENERGETIC = ['fast', 'boost', 'powerful', 'amazing', 'now', 'grow', 'unleash', 'instant',
  'explode', 'supercharge', 'win', 'bold', 'blazing', 'rocket', 'launch', 'go', 'action', 'power',
  'ultimate', 'incredible', 'transform', 'accelerate', 'dynamic', 'energy', 'thrill', 'hustle',
  'viral', 'today', 'limited', 'hurry', 'skyrocket', 'crush', 'level', 'start', 'scale'];
const CALM = ['simple', 'calm', 'gentle', 'peace', 'peaceful', 'care', 'natural', 'quiet', 'mindful',
  'relax', 'balance', 'soft', 'thoughtful', 'slow', 'wellness', 'comfort', 'serene', 'harmony',
  'clean', 'pure', 'timeless', 'craft', 'crafted', 'heritage', 'considered', 'essential', 'breathe',
  'rest', 'nurture', 'sustainable', 'organic', 'honest', 'tradition'];

const words = (text) => text.toLowerCase().match(/[a-z][a-z'’-]*[a-z]|[a-z]/g) ?? [];

function hits(list, tokens) {
  const set = new Set(list);
  return tokens.filter((t) => set.has(t)).length;
}

const clamp = (n) => Math.max(-1, Math.min(1, Math.round(n * 100) / 100));

/**
 * @param {{ headings: string[], title?: string, description?: string, metaKeywords?: string, body?: string }} input
 */
export function analyzeTone({ headings = [], title = '', description = '', metaKeywords = '', body = '' }) {
  const focus = [title, description, ...headings].join(' . ');
  const all = `${focus} . ${body}`;
  const tokens = words(all);
  const n = Math.max(tokens.length, 1);
  const per100 = (x) => (x / n) * 100;

  const contractions = (all.match(/\b\w+['’](s|re|ll|ve|d|t|m)\b/gi) ?? []).length;
  const exclaims = (all.match(/!/g) ?? []).length;
  const emoji = (all.match(/\p{Extended_Pictographic}/gu) ?? []).length;
  const secondPerson = hits(['you', 'your', "you're", 'yours'], tokens);
  const shouting = (focus.match(/\b[A-Z]{3,}\b/g) ?? []).length;

  const formalScore =
    per100(hits(FORMAL, tokens)) * 1.2 -
    per100(hits(CASUAL, tokens)) * 1.5 -
    per100(contractions) * 1.0 -
    per100(emoji) * 2 -
    per100(exclaims) * 0.8 -
    per100(secondPerson) * 0.25;
  const energyScore =
    per100(hits(ENERGETIC, tokens)) * 1.2 +
    per100(exclaims) * 1.5 +
    per100(shouting) * 0.8 +
    per100(emoji) * 0.8 -
    per100(hits(CALM, tokens)) * 1.4;

  const formality = clamp(formalScore / 4);
  const energy = clamp(energyScore / 4);

  return {
    formality: formality > 0.1 ? 'formal' : formality < -0.1 ? 'casual' : 'neutral',
    energy: energy > 0.1 ? 'energetic' : energy < -0.1 ? 'calm' : 'neutral',
    scores: { formality, energy },
    keywords: topKeywords(`${focus} . ${metaKeywords.replace(/,/g, ' ')}`),
  };
}

export function topKeywords(text, limit = 10) {
  const counts = new Map();
  for (const w of words(text)) {
    const t = w.replace(/['’]s$/, '').replace(/^['’-]+|['’-]+$/g, '');
    if (t.length < 3 || STOPWORDS.has(t)) continue;
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([w]) => w);
}
