'use strict';

// Levels are now derived from a user's total earned coins — no separate XP system.
// This file reads from the wallets.json and computes level from totalEarned.

const { getWallet } = require('./coins');

// Coins needed to reach each level (total earned, not current balance)
function coinsForLevel(level) {
  if (level <= 0) return 0;
  return Math.floor(200 * Math.pow(1.4, level - 1));
}

function totalCoinsForLevel(level) {
  let total = 0;
  for (let i = 1; i <= level; i++) total += coinsForLevel(i);
  return total;
}

function levelFromCoins(totalEarned) {
  let level = 0;
  while (totalEarned >= totalCoinsForLevel(level + 1)) level++;
  return level;
}

function getUserLevel(guildId, userId) {
  const w = getWallet(guildId, userId);
  const totalEarned = w.totalEarned || 0;
  const level = levelFromCoins(totalEarned);
  const currentThreshold = totalCoinsForLevel(level);
  const nextThreshold    = totalCoinsForLevel(level + 1);
  return {
    level,
    totalEarned,
    coins: w.coins,
    currentThreshold,
    nextThreshold,
    progress: totalEarned - currentThreshold,
    needed:   nextThreshold - currentThreshold,
    username: w.username || '',
  };
}

// In-memory tracking of previous level per user to detect level-ups
const lastKnownLevel = new Map();

/**
 * Called on every chat message. Returns level-up info if user leveled up, else null.
 * Coins are earned via tryEarnFromChat in coins.js — this just watches for level changes.
 */
function checkLevelUp(guildId, userId) {
  const key = `${guildId}:${userId}`;
  const data = getUserLevel(guildId, userId);
  const prev = lastKnownLevel.get(key) ?? data.level;

  if (data.level > prev) {
    lastKnownLevel.set(key, data.level);
    return {
      oldLevel:     prev,
      newLevel:     data.level,
      totalEarned:  data.totalEarned,
      nextThreshold: data.nextThreshold,
    };
  }

  lastKnownLevel.set(key, data.level);
  return null;
}

function getLeaderboard(guildId, limit = 10) {
  const fs   = require('fs');
  const path = require('path');
  const WALLET_FILE = path.join(__dirname, '../data/wallets.json');
  let data = {};
  try { data = JSON.parse(fs.readFileSync(WALLET_FILE, 'utf8')); } catch { return []; }
  const guild = data[guildId] ?? {};
  return Object.entries(guild)
    .map(([userId, w]) => ({
      userId,
      username:    w.username || userId,
      totalEarned: w.totalEarned || 0,
      level:       levelFromCoins(w.totalEarned || 0),
      coins:       w.coins || 0,
    }))
    .sort((a, b) => b.totalEarned - a.totalEarned)
    .slice(0, limit);
}

module.exports = { getUserLevel, checkLevelUp, getLeaderboard, levelFromCoins, totalCoinsForLevel, coinsForLevel };