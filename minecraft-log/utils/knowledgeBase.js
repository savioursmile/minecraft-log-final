'use strict';

const fs = require('fs');
const path = require('path');

const KB_FILE = path.join(__dirname, '../data/knowledgeBase.json');
const COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes

// ── Cooldown tracker (in-memory) ──────────────────────────────────────────────
const cooldowns = new Map(); // key -> lastUsedTimestamp

function loadKB() {
 if (!fs.existsSync(KB_FILE)) fs.writeFileSync(KB_FILE, '[]');
 try { return JSON.parse(fs.readFileSync(KB_FILE, 'utf8')); } catch { return []; }
}

function saveKB(data) {
 fs.writeFileSync(KB_FILE, JSON.stringify(data, null, 2));
}

function addEntry({ question, wrongAnswer, correctAnswer, keywords, addedBy }) {
 const kb = loadKB();
 const entry = {
 id: Date.now().toString(),
 question,
 wrongAnswer: wrongAnswer || '',
 correctAnswer,
 keywords: keywords.map(k => k.toLowerCase().trim()).filter(Boolean),
 addedBy,
 uses: 0,
 createdAt: new Date().toISOString(),
 };
 kb.unshift(entry);
 saveKB(kb);
 return entry;
}

function deleteEntry(id) {
 const kb = loadKB();
 const filtered = kb.filter(e => e.id !== id);
 saveKB(filtered);
 return filtered.length < kb.length;
}

function getAllEntries() {
 return loadKB();
}

/**
 * Find the best matching KB entry for a given query.
 * Returns { entry, onCooldown } or null if no match.
 */
function findMatch(query) {
 const kb = loadKB();
 const lower = query.toLowerCase();

 for (const entry of kb) {
 const matched = entry.keywords.some(kw => lower.includes(kw));
 if (!matched) continue;

 const now = Date.now();
 const lastUsed = cooldowns.get(entry.id) ?? 0;
 const onCooldown = (now - lastUsed) < COOLDOWN_MS;

 return { entry, onCooldown, remaining: Math.ceil((COOLDOWN_MS - (now - lastUsed)) / 60000) };
 }

 return null;
}

/**
 * Mark an entry as used (starts its cooldown).
 */
function markUsed(entryId) {
 cooldowns.set(entryId, Date.now());
 const kb = loadKB();
 const entry = kb.find(e => e.id === entryId);
 if (entry) { entry.uses = (entry.uses || 0) + 1; saveKB(kb); }
}

/**
 * Get all active cooldowns as an array.
 */
function getActiveCooldowns() {
 const now = Date.now();
 const result = [];
 for (const [id, ts] of cooldowns) {
 const remaining = COOLDOWN_MS - (now - ts);
 if (remaining > 0) {
 const kb = loadKB();
 const entry = kb.find(e => e.id === id);
 result.push({
 id,
 question: entry?.question ?? id,
 remaining: Math.ceil(remaining / 60000),
 progress: Math.round(((COOLDOWN_MS - remaining) / COOLDOWN_MS) * 100),
 });
 }
 }
 return result;
}

module.exports = { addEntry, deleteEntry, getAllEntries, findMatch, markUsed, getActiveCooldowns, loadKB };
