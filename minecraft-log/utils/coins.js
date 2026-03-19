'use strict';

const fs = require('fs');
const path = require('path');

const WALLET_FILE = path.join(__dirname, '../data/wallets.json');
const SHOP_FILE   = path.join(__dirname, '../data/shop.json');

// ─── Wallet I/O ───────────────────────────────────────────────────────────────
function loadWallets() {
  if (!fs.existsSync(WALLET_FILE)) fs.writeFileSync(WALLET_FILE, '{}');
  try { return JSON.parse(fs.readFileSync(WALLET_FILE, 'utf8')); } catch { return {}; }
}
function saveWallets(data) { fs.writeFileSync(WALLET_FILE, JSON.stringify(data, null, 2)); }

function getWallet(guildId, userId) {
  const data = loadWallets();
  if (!data[guildId]) data[guildId] = {};
  if (!data[guildId][userId]) {
    data[guildId][userId] = { coins: 0, lastDaily: 0, lastRob: 0, totalEarned: 0, totalSpent: 0, username: '', inventory: [] };
    saveWallets(data);
  }
  return data[guildId][userId];
}

function saveWallet(guildId, userId, wallet) {
  const data = loadWallets();
  if (!data[guildId]) data[guildId] = {};
  data[guildId][userId] = wallet;
  saveWallets(data);
}

function addCoins(guildId, userId, amount, username = '') {
  const w = getWallet(guildId, userId);
  if (username) w.username = username;
  w.coins += amount;
  if (amount > 0) w.totalEarned = (w.totalEarned || 0) + amount;
  saveWallet(guildId, userId, w);
  return w;
}

function removeCoins(guildId, userId, amount) {
  const w = getWallet(guildId, userId);
  if (w.coins < amount) return false;
  w.coins -= amount;
  w.totalSpent = (w.totalSpent || 0) + amount;
  saveWallet(guildId, userId, w);
  return true;
}

function transferCoins(guildId, fromId, toId, amount) {
  const from = getWallet(guildId, fromId);
  if (from.coins < amount) return false;
  from.coins -= amount;
  from.totalSpent = (from.totalSpent || 0) + amount;
  saveWallet(guildId, fromId, from);
  addCoins(guildId, toId, amount);
  return true;
}

function getLeaderboard(guildId, limit = 10) {
  const data = loadWallets();
  const guild = data[guildId] ?? {};
  return Object.entries(guild)
    .map(([userId, w]) => ({ userId, ...w }))
    .sort((a, b) => b.coins - a.coins)
    .slice(0, limit);
}

// ─── Shop I/O ─────────────────────────────────────────────────────────────────
const DEFAULT_SHOP = [
  { id: 'diamond',       name: 'Diamond',          price: 500,   type: 'item',  description: 'A shiny diamond delivered in-game', emoji: ':gem:' },
  { id: 'iron_ingot',    name: 'Iron Ingot',        price: 100,   type: 'item',  description: '5x iron ingots delivered in-game', emoji: ':tools:' },
  { id: 'gold_ingot',    name: 'Gold Ingot',        price: 150,   type: 'item',  description: '5x gold ingots delivered in-game', emoji: ':yellow_circle:' },
  { id: 'netherite',     name: 'Netherite Ingot',   price: 2000,  type: 'item',  description: 'A netherite ingot delivered in-game', emoji: ':black_circle:' },
  { id: 'emerald',       name: 'Emerald',           price: 300,   type: 'item',  description: '3x emeralds delivered in-game', emoji: ':green_circle:' },
  { id: 'tnt',           name: 'TNT',               price: 400,   type: 'item',  description: '5x TNT delivered in-game', emoji: ':bomb:' },
  { id: 'elytra',        name: 'Elytra',            price: 5000,  type: 'item',  description: 'An elytra delivered in-game', emoji: ':wing:' },
  { id: 'vip_role',      name: 'VIP Role',          price: 3000,  type: 'role',  description: 'Get the VIP Discord role', roleId: null, emoji: ':crown:' },
  { id: 'booster_role',  name: 'Coin Booster',      price: 1500,  type: 'role',  description: '2x coins from chat for 24h', roleId: null, emoji: ':zap:' },
];

function loadShop() {
  if (!fs.existsSync(SHOP_FILE)) {
    fs.writeFileSync(SHOP_FILE, JSON.stringify(DEFAULT_SHOP, null, 2));
    return DEFAULT_SHOP;
  }
  try { return JSON.parse(fs.readFileSync(SHOP_FILE, 'utf8')); } catch { return DEFAULT_SHOP; }
}

function saveShop(data) { fs.writeFileSync(SHOP_FILE, JSON.stringify(data, null, 2)); }

function getShopItem(id) {
  return loadShop().find(i => i.id === id) ?? null;
}

function addToInventory(guildId, userId, itemId, itemName) {
  const w = getWallet(guildId, userId);
  if (!w.inventory) w.inventory = [];
  w.inventory.push({ id: itemId, name: itemName, purchasedAt: new Date().toISOString(), claimed: false });
  saveWallet(guildId, userId, w);
}

// ─── Chat coin cooldown (in-memory) ──────────────────────────────────────────
const chatCooldowns = new Map();
const CHAT_COOLDOWN = 60_000;
const CHAT_COINS_MIN = 1;
const CHAT_COINS_MAX = 5;

function tryEarnFromChat(guildId, userId, username) {
  const key = `${guildId}:${userId}`;
  const now = Date.now();
  if (chatCooldowns.has(key) && now - chatCooldowns.get(key) < CHAT_COOLDOWN) return 0;
  chatCooldowns.set(key, now);
  const earned = Math.floor(Math.random() * (CHAT_COINS_MAX - CHAT_COINS_MIN + 1)) + CHAT_COINS_MIN;
  addCoins(guildId, userId, earned, username);
  return earned;
}

module.exports = {
  getWallet, saveWallet, addCoins, removeCoins, transferCoins,
  getLeaderboard, loadShop, saveShop, getShopItem, addToInventory, tryEarnFromChat,
};