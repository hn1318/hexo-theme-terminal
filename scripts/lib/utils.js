'use strict';

function toArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value.toArray === 'function') return value.toArray();
  if (typeof value.forEach === 'function' && typeof value.length === 'number') {
    const result = [];
    value.forEach(item => result.push(item));
    return result;
  }
  if (typeof value[Symbol.iterator] === 'function') return Array.from(value);
  return [];
}

function stripHtml(input) {
  return String(input == null ? '' : input)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeEntities(input) {
  const named = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    hellip: '…',
    mdash: '—',
    ndash: '–',
    laquo: '«',
    raquo: '»',
    copy: '©'
  };
  return String(input == null ? '' : input).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
    if (code[0] === '#') {
      const isHex = code[1] === 'x' || code[1] === 'X';
      const number = Number.parseInt(isHex ? code.slice(2) : code.slice(1), isHex ? 16 : 10);
      if (Number.isFinite(number) && number > 0 && number <= 0x10ffff) {
        try {
          return String.fromCodePoint(number);
        } catch {
          return match;
        }
      }
      return match;
    }
    const key = code.toLowerCase();
    return Object.prototype.hasOwnProperty.call(named, key) ? named[key] : match;
  });
}

function plainText(input) {
  return decodeEntities(stripHtml(input)).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function truncate(input, length) {
  const chars = Array.from(String(input == null ? '' : input));
  const limit = Number.isFinite(Number(length)) && Number(length) > 0 ? Number(length) : 200;
  if (chars.length <= limit) return chars.join('');
  return `${chars.slice(0, limit).join('').trimEnd()}...`;
}

function slugify(input) {
  const value = String(input == null ? '' : input)
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/['"`]/g, '')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return value;
}

function iconValue(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    if (typeof value.value === 'string') return value.value;
    if (typeof value.svg === 'string') return value.svg;
  }
  return '';
}

function escapeHtml(input) {
  return String(input == null ? '' : input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(input) {
  return escapeHtml(input);
}

function isExternalUrl(url) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(String(url || ''));
}

function positiveInt(value, fallback) {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

module.exports = {
  toArray,
  stripHtml,
  decodeEntities,
  plainText,
  truncate,
  slugify,
  iconValue,
  escapeHtml,
  escapeXml,
  isExternalUrl,
  positiveInt
};
