'use strict';

const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

const POSITIVE = ['yes','yeah','yep','yup','sure','definitely','absolutely','agree','agreed','correct','right','true','exactly','totally','of course','good','great','love','like','nice','cool','awesome','perfect','works','do it','go for it','sounds good','lets go',"let's go",'ok','okay'];
const NEGATIVE = ['no','nah','nope','never','disagree','wrong','false','bad','terrible','hate','dont',"don't",'not','stop','cant',"can't",'wont',"won't",'shouldnt',"shouldn't",'horrible','awful','trash','no way','hell no','absolutely not'];

/**
 * Classify a message into 'casual', 'normal', or 'search'.
 * casual  → skip ALL context fetching, reply instantly
 * normal  → fetch light context (15 msgs), no deep search
 * search  → full channel search + web search
 */
function messageType(text) {
  const t = text.trim().toLowerCase();

  // Truly casual — no context needed at all
  const casualWords = ['hi','hey','hello','yo','sup','hiya','howdy','lol','lmao','lmfao','haha','hehe','nice','cool','ok','okay','thanks','ty','np','gg','wtf','omg','fr','ngl','tbh','bruh','damn','nah','yep','yup','sure','ok','k','😂','👍','💀'];
  const words = t.split(/\s+/);
  if (words.length <= 4 && words.every(w => casualWords.includes(w.replace(/[^a-z]/g, '')))) {
    return 'casual';
  }
  // Short phrases that are clearly casual
  const casualPhrases = ['born yesterday','good morning','good night','good evening','morning','night','evening','how are you','how r u','whats up','what\'s up','wyd','wassup'];
  if (casualPhrases.some(p => t.includes(p))) return 'casual';

  // Needs deep search
  const lookupPhrases = [
    'what is the ip', 'what is the server', 'what is the port', 'what is the version',
    'what is the address', 'what is the seed', 'what is the whitelist',
    'where is the ip', 'where is the server', 'where do i join', 'where do i connect',
    'how do i join', 'how do i connect', 'how do i get', 'how do i whitelist',
    'how to join', 'how to connect', 'how to get',
    'find the', 'search for', 'look up', 'look for',
    'who is the owner', 'who is the admin', 'who owns',
    'when is the', 'when does the', 'when did the',
  ];
  if (lookupPhrases.some(p => t.startsWith(p) || t.includes(p))) return 'search';

  return 'normal';
}

/**
 * Web search using DuckDuckGo instant answer API (free, no key needed)
 */
async function webSearch(query) {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(url, { headers: { 'User-Agent': 'MCBot/1.0' } });
    const data = await res.json();

    const results = [];

    if (data.AbstractText) results.push(data.AbstractText.slice(0, 300));
    if (data.Answer) results.push(data.Answer.slice(0, 200));
    if (data.RelatedTopics?.length) {
      for (const t of data.RelatedTopics.slice(0, 3)) {
        if (t.Text) results.push(t.Text.slice(0, 150));
      }
    }

    return results.length > 0 ? results.join('\n') : null;
  } catch {
    return null;
  }
}

/**
 * Search all channels for messages relevant to a query.
 */
async function searchChannelHistory(guild, query) {
  try {
    const channels = guild.channels.cache.filter(c =>
      c.isTextBased() && c.viewable && !c.isThread()
    );

    const queryWords = query.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    if (queryWords.length === 0) return '';

    const matches = [];
    const GOOD_MATCH_THRESHOLD = 8;
    const BATCHES = 5;
    const BATCH_SIZE = 100;

    await Promise.all([...channels.values()].map(async (channel) => {
      try {
        let before = null;
        let channelMatches = 0;

        for (let b = 0; b < BATCHES; b++) {
          if (channelMatches >= GOOD_MATCH_THRESHOLD) break;

          const opts = { limit: BATCH_SIZE };
          if (before) opts.before = before;
          const batch = await channel.messages.fetch(opts).catch(() => null);
          if (!batch || batch.size === 0) break;

          for (const m of batch.values()) {
            if (m.author.bot) continue;
            const lower = m.content.toLowerCase();
            const score = queryWords.filter(w => lower.includes(w)).length;
            if (score === 0) continue;
            const displayName = m.member?.displayName ?? m.author.username;
            matches.push({
              score,
              text: `[#${channel.name}] ${displayName}: ${m.content.slice(0, 200)}`,
              ts: m.createdTimestamp,
            });
            channelMatches++;
          }

          before = batch.last()?.id;
          if (batch.size < BATCH_SIZE) break;
        }
      } catch { /* skip channel */ }
    }));

    matches.sort((a, b) => b.score - a.score || b.ts - a.ts);
    return matches.slice(0, 20).map(m => m.text).join('\n');
  } catch {
    return '';
  }
}

/**
 * Fetch context from all readable text channels in the guild.
 */
async function fetchChannelContext(guild, currentChannel, limit = 30) {
  try {
    const channels = guild.channels.cache.filter(c =>
      c.isTextBased() && c.viewable && !c.isThread()
    );

    const channelList = channels.map(c => `#${c.name}`).join(', ');

    let allSnippets = [];
    let totalPos = 0, totalNeg = 0;
    const topicVotes = {};
    const STOPWORDS = new Set(['that','this','with','from','have','they','what','when','your','will','been','more','also','into','some','just','would','could','should','about','there','their','which','these','those','then','than','because']);

    await Promise.all([...channels.values()].map(async (channel) => {
      try {
        const messages = await channel.messages.fetch({ limit }).catch(() => null);
        if (!messages) return;

        const msgs = [...messages.values()]
          .filter(m => !m.author.bot && m.content.trim().length > 0)
          .sort((a, b) => a.createdTimestamp - b.createdTimestamp);

        for (const m of msgs) {
          const lower = m.content.toLowerCase();
          const isPos = POSITIVE.some(p => lower.includes(p));
          const isNeg = NEGATIVE.some(n => lower.includes(n));
          if (isPos) totalPos++;
          if (isNeg) totalNeg++;

          for (const w of lower.split(/\s+/)) {
            const clean = w.replace(/[^a-z]/g, '');
            if (clean.length < 4 || STOPWORDS.has(clean)) continue;
            if (!topicVotes[clean]) topicVotes[clean] = { yes: 0, no: 0, users: new Set() };
            if (!topicVotes[clean].users.has(m.author.id)) {
              topicVotes[clean].users.add(m.author.id);
              if (isPos) topicVotes[clean].yes++;
              if (isNeg) topicVotes[clean].no++;
            }
          }

          const displayName = m.member?.displayName ?? m.author.username;
          allSnippets.push({
            ts: m.createdTimestamp,
            text: `[#${channel.name}] ${displayName}: ${m.content.slice(0, 150)}`,
          });
        }
      } catch { /* skip channel */ }
    }));

    allSnippets.sort((a, b) => a.ts - b.ts);
    const recent = allSnippets.slice(-30).map(s => s.text).join('\n');

    let consensus = 'neutral';
    if (totalPos > totalNeg * 1.5) consensus = 'positive';
    else if (totalNeg > totalPos * 1.5) consensus = 'negative';

    const topTopics = Object.entries(topicVotes)
      .filter(([, v]) => v.yes + v.no > 0)
      .sort(([, a], [, b]) => (b.yes + b.no) - (a.yes + a.no))
      .slice(0, 8)
      .map(([word, v]) => `"${word}" (${v.yes} agree, ${v.no} disagree)`);

    const contextText = [
      `Server channels (ONLY reference these, never invent channels): ${channelList}`,
      topTopics.length > 0 ? `Community opinion summary: ${topTopics.join(' | ')}` : '',
      `Overall sentiment: ${consensus} (${totalPos} positive, ${totalNeg} negative)`,
      `Recent messages across all channels:\n${recent}`,
    ].filter(Boolean).join('\n\n');

    return { contextText, consensus, topicVotes };
  } catch {
    return { contextText: '', consensus: 'neutral', topicVotes: {} };
  }
}

/**
 * Resolve all <@id> mentions in a string to display names.
 */
function resolveMentions(text, guild) {
  if (!guild) return text;
  return text.replace(/<@!?(\d+)>/g, (match, id) => {
    const member = guild.members.cache.get(id);
    return member ? `@${member.displayName}` : match;
  });
}

async function askClaude(userMessage, contextText, replyChain = '', guild = null, callerName = null) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY is not set in .env');

  // Build member list — capped at 20 names to save tokens
  let memberList = '';
  if (guild) {
    const members = guild.members.cache
      .filter(m => !m.user.bot)
      .map(m => m.displayName)
      .slice(0, 20)
      .join(', ');
    memberList = `Server members: ${members}`;
  }

  // Cap context to ~800 chars to avoid blowing TPM limit
  const contextSnippet = contextText ? contextText.slice(0, 800) : '';

  const systemPrompt = [
    `You are a Discord bot for a Minecraft server. You are replying TO ${callerName ?? 'the user'} — they are talking to YOU.`,
    'CRITICAL: Match the energy. Casual = 1 short reply. Never analyse or repeat what they said.',
    'CRITICAL: 1-2 sentences for casual messages. Only go longer for detailed questions.',
    'CRITICAL: Only mention channels from the server list. Never invent channel names.',
    'CRITICAL: Only state facts in the context. If unsure, say "not sure!" and move on.',
    'Never use raw IDs like <@123456> — display names only.',
    'Be direct. No filler like "Great question!". No bullet points in casual chat.',
    'If someone jokes, joke back. If frustrated, acknowledge it first.',
    'Never start a reply with "I". No unnecessary apologies.',
    'Say "not sure" rather than guess. One clarifying question max.',
    'Same personality every message. Warm but genuine — not exclamatory.',
    "Use their name once at most. Don't repeat it every message.",
    'If yes/no question, lead with yes or no. Simple answer first.',
    'Leave people feeling better for having talked to you.',
    memberList,
    contextSnippet ? `\n--- Server context ---\n${contextSnippet}` : '',
    replyChain ? `\n--- Recent replies ---\n${replyChain}` : '',
  ].filter(Boolean).join('\n');

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.1-8b-instant',
      max_tokens: 300,
      temperature: 0.7,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Groq API ${res.status}: ${err.slice(0, 200)}`);
  }

  const data = await res.json();
  let reply = data.choices?.[0]?.message?.content?.trim() ?? 'Sorry, could not generate a response.';

  if (guild) reply = resolveMentions(reply, guild);

  return reply;
}

async function buildReplyChain(message, depth = 0) {
  if (depth >= 3 || !message.reference?.messageId) return '';
  try {
    const ref = await message.channel.messages.fetch(message.reference.messageId);
    const author = ref.author.bot ? 'Bot' : (ref.member?.displayName ?? ref.author.username);
    const parent = await buildReplyChain(ref, depth + 1);
    return (parent ? parent + '\n' : '') + `${author}: ${ref.content.slice(0, 300)}`;
  } catch { return ''; }
}

function misinfoButton(baseUrl, question) {
  const url = `${baseUrl}/corrections?q=${encodeURIComponent(question)}`;
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel('Misinformation? Click here')
      .setStyle(ButtonStyle.Link)
      .setURL(url)
  );
}

module.exports = { fetchChannelContext, askClaude, buildReplyChain, misinfoButton, resolveMentions, searchChannelHistory, messageType };

// ─── Per-user conversation memory ─────────────────────────────────────────────
// Keeps a rolling 5-message window per user so the bot can reference past context
// without refetching channels every time. Stored in memory only (resets on restart).

const userMemory = new Map(); // key: `guildId:userId`
const MAX_MEMORY = 5;

function getMemory(guildId, userId) {
  const key = `${guildId}:${userId}`;
  if (!userMemory.has(key)) userMemory.set(key, []);
  return userMemory.get(key);
}

function addToMemory(guildId, userId, role, content) {
  const key = `${guildId}:${userId}`;
  if (!userMemory.has(key)) userMemory.set(key, []);
  const mem = userMemory.get(key);
  mem.push({ role, content: content.slice(0, 300) });
  if (mem.length > MAX_MEMORY * 2) mem.splice(0, 2); // remove oldest pair
}

function buildMemoryContext(guildId, userId) {
  const mem = getMemory(guildId, userId);
  if (!mem.length) return '';
  return mem.map(m => `${m.role === 'user' ? 'User' : 'Bot'}: ${m.content}`).join('\n');
}

module.exports = {
  ...module.exports,
  getMemory,
  addToMemory,
  buildMemoryContext,
};