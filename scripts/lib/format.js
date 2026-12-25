'use strict';

const EXACT_FORMATS = {
  "yyyy-MM-dd''T''HH:mm:ssXXX": 'YYYY-MM-DD[T]HH:mm:ssZ',
  "yyyy-MM-dd'' ''HH:mm:ss": 'YYYY-MM-DD HH:mm:ss',
  'yyyy-MM-dd': 'YYYY-MM-DD'
};

const JAVA_TOKENS = [
  ['yyyy', 'YYYY'],
  ['yy', 'YY'],
  ['MMMM', 'MMMM'],
  ['MMM', 'MMM'],
  ['MM', 'MM'],
  ['dd', 'DD'],
  ['HH', 'HH'],
  ['hh', 'hh'],
  ['mm', 'mm'],
  ['ss', 'ss'],
  ['SSS', 'SSS'],
  ['XXX', 'Z'],
  ['XX', 'ZZ'],
  ['EEEE', 'dddd'],
  ['EEE', 'ddd'],
  ['EE', 'dd'],
  ['M', 'M'],
  ['d', 'D'],
  ['H', 'H'],
  ['h', 'h'],
  ['m', 'm'],
  ['s', 's'],
  ['X', 'X'],
  ['Z', 'Z'],
  ['z', 'z'],
  ['a', 'A']
];

function convertJavaDateFormat(pattern) {
  let output = '';
  let index = 0;
  const text = String(pattern || '');

  while (index < text.length) {
    if (text.startsWith("''", index)) {
      const end = text.indexOf("''", index + 2);
      if (end !== -1) {
        output += `[${text.slice(index + 2, end)}]`;
        index = end + 2;
        continue;
      }
      output += "'";
      index += 2;
      continue;
    }

    if (text[index] === "'") {
      const end = text.indexOf("'", index + 1);
      if (end !== -1) {
        output += `[${text.slice(index + 1, end)}]`;
        index = end + 1;
        continue;
      }
    }

    let matched = false;
    for (const [javaToken, momentToken] of JAVA_TOKENS) {
      if (text.startsWith(javaToken, index)) {
        output += momentToken;
        index += javaToken.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      output += text[index];
      index += 1;
    }
  }

  return output;
}

function normalizeDateFormat(pattern) {
  const value = String(pattern == null ? '' : pattern).trim();
  if (!value) return 'YYYY-MM-DD';
  if (Object.prototype.hasOwnProperty.call(EXACT_FORMATS, value)) {
    return EXACT_FORMATS[value];
  }

  const looksLikeJava = /y{2,}|(?:^|[^A-Za-z])d{1,2}(?:[^A-Za-z]|$)|''/.test(value);
  const looksLikeMoment = /Y{2,}|(?:^|[^A-Za-z])D{1,2}(?:[^A-Za-z]|$)/.test(value);
  if (looksLikeJava && !looksLikeMoment) {
    return convertJavaDateFormat(value);
  }
  return value;
}

function resolveDateFormat(theme) {
  const general = (theme && theme.general) || {};
  let style = general.time_style || 'YYYY-MM-DD';
  if (style === 'custom') {
    style = general.custom_time_style || 'YYYY-MM-DD';
  }
  return normalizeDateFormat(style);
}

function fallbackFormatDate(value, format) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (number, length = 2) => String(number).padStart(length, '0');
  return String(format)
    .replace(/YYYY/g, String(date.getFullYear()))
    .replace(/YY/g, String(date.getFullYear()).slice(-2))
    .replace(/MM/g, pad(date.getMonth() + 1))
    .replace(/DD/g, pad(date.getDate()))
    .replace(/HH/g, pad(date.getHours()))
    .replace(/mm/g, pad(date.getMinutes()))
    .replace(/ss/g, pad(date.getSeconds()));
}

function formatWithHexo(hexo, value, format) {
  if (value == null || value === '') return '';
  try {
    const dateHelper = hexo.extend.helper.get('date');
    if (dateHelper) {
      return dateHelper.call({ config: hexo.config, page: {} }, value, format);
    }
  } catch {
    // Fall through to the small built-in formatter.
  }
  return fallbackFormatDate(value, format);
}

function formatDate(hexo, theme, value, explicitFormat) {
  const format = explicitFormat ? normalizeDateFormat(explicitFormat) : resolveDateFormat(theme);
  return formatWithHexo(hexo, value, format);
}

function formatDateLabel(hexo, value) {
  return formatWithHexo(hexo, value, 'YYYY-MM-DD');
}

module.exports = {
  convertJavaDateFormat,
  normalizeDateFormat,
  resolveDateFormat,
  formatWithHexo,
  formatDate,
  formatDateLabel,
  fallbackFormatDate
};
