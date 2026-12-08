'use strict';
// المستخدمون: أدمن واحد + 3 مستخدمين كحد أقصى. كلمات المرور مشفّرة بـ scrypt.

const crypto = require('crypto');

const MAX_USERS = 3; // عدا الأدمن
const SESSION_HOURS = 12;

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(pw, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, 'hex');
  const b = crypto.scryptSync(String(pw), salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

class Sessions {
  constructor() { this.map = new Map(); }
  create(userId) {
    const token = crypto.randomBytes(32).toString('hex');
    this.map.set(token, { userId, exp: Date.now() + SESSION_HOURS * 3600e3 });
    return token;
  }
  get(token) {
    const s = token && this.map.get(token);
    if (!s) return null;
    if (s.exp < Date.now()) { this.map.delete(token); return null; }
    return s;
  }
  destroy(token) { this.map.delete(token); }
  destroyUser(userId) { for (const [t, s] of this.map) if (s.userId === userId) this.map.delete(t); }
}

function publicUser(u) {
  return u && { id: u.id, username: u.username, fullName: u.fullName, role: u.role, active: u.active !== false };
}

function validateNewUser({ username, password }, users, excludeId) {
  if (!username || !/^[\p{L}\p{N}_.-]{3,30}$/u.test(username)) return 'اسم المستخدم من 3 إلى 30 حرفاً بدون مسافات';
  if (users.some((u) => u.id !== excludeId && u.username.toLowerCase() === username.toLowerCase())) return 'اسم المستخدم مستخدم مسبقاً';
  if (password !== undefined && String(password).length < 6) return 'كلمة المرور 6 أحرف على الأقل';
  return null;
}

module.exports = { hashPassword, verifyPassword, Sessions, publicUser, validateNewUser, MAX_USERS };
