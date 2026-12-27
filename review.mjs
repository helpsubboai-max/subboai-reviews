// Netlify function. API key sirf Netlify env me. Naya client: SHOPS me ek line jodo.
const SHOPS = {
  dadapure: "DADAPURE COLLECTION",
  classic: "CLASSIC COLLECTION"
};
const LANG = {
  en: 'simple, everyday Indian English',
  hi: 'Hinglish (Hindi written in Roman letters mixed with common English words; no Devanagari)',
  mr: 'natural spoken Marathi in Devanagari script'
};
const clean = a => (Array.isArray(a) ? a : []).slice(0, 12).map(x => String(x).slice(0, 40));

const STYLES = [
  'very short, just one or two lines.',
  'start with the thing liked most.',
  'start with how the visit felt.',
  'plain and matter-of-fact, no praise words like great or best.',
  'relaxed, like messaging a friend.',
  'three short sentences of different lengths.'
];

export default async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  const b = (await req.json().catch(() => null)) || {};
  const rating = Number(b.rating);
  if (!Object.hasOwn(SHOPS, b.shop) || !LANG[b.lang] || !(rating >= 1 && rating <= 5)) return new Response(null, { status: 400 });
  // har client ki alag key (optional), warna common key
  const key = (process.env['ANTHROPIC_API_KEY_' + b.shop.toUpperCase()] || process.env.ANTHROPIC_API_KEY || '').trim();
  const sub = (Array.isArray(b.sub) ? b.sub : []).slice(0, 4).map(n => Number(n) || 0);

  const system = `You draft a Google review that a real customer will edit and post.
Shop: ${SHOPS[b.shop]}, Solapur (men's unstitched fabric).
Write in ${LANG[b.lang]}. 2 to 4 short sentences, first person, casual, like a normal person typing on a phone.
Use ONLY the facts given. Never invent purchases, prices, names, events or occasions.
Match the star rating honestly; mention the complaints if any. No hashtags, no emojis, no marketing words.
Never write star numbers or scores in the text. Do not say the customer bought something, and add nothing that was not selected.
Do not list every point; pick only one to three. Do not start with "Maine" or the shop name. No closing recommendation line.
Style for this draft: ${STYLES[Math.floor(Math.random() * STYLES.length)]}
Reply with the review text only.`;
  const facts = `Stars: ${rating}/5
Liked: ${clean(b.picks).join(', ') || 'nothing selected'}
Could be better: ${clean(b.issues).join(', ') || 'nothing selected'}
Sub-ratings out of 5 (fabric, colours, staff, value): ${sub.join(', ')}`;

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 1000, output_config: { effort: 'low' }, system, messages: [{ role: 'user', content: facts }] })
    });
    const d = await r.json();
    const review = (d.content || []).filter(c => c.type === 'text').map(c => c.text).join('').trim();
    if (!r.ok || !review) { console.error(r.status, JSON.stringify(d)); return new Response(null, { status: 502 }); }
    return Response.json({ review });
  } catch (e) { console.error(e); return new Response(null, { status: 502 }); }
};

export const config = { path: '/api/review' };
