'use strict';

const path = require('path');
const {
  toArray,
  plainText,
  truncate,
  iconValue,
  escapeHtml,
  positiveInt
} = require('./lib/utils');
const {
  formatDate
} = require('./lib/format');
const {
  getData,
  urlFor,
  normalizeMenu,
  normalizeLinks,
  normalizeFriends,
  normalizeMoments,
  normalizeProjects
} = require('./lib/data');

function themeOf(ctx) {
  return (ctx && ctx.theme) || hexo.theme.config || {};
}

function configOf(ctx) {
  return (ctx && ctx.config) || hexo.config || {};
}

function hasText(value) {
  return value != null && String(value).trim() !== '';
}

function pickText() {
  for (let i = 0; i < arguments.length; i += 1) {
    if (hasText(arguments[i])) return String(arguments[i]);
  }
  return '';
}

function styleBlock(css, extraAttrs = 'data-no-pjax') {
  return `<style ${extraAttrs}>\n${css}\n</style>`;
}

function safeJsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function themeVersion() {
  try {
    return require(path.join(hexo.theme_dir, 'package.json')).version || '3.0.0';
  } catch {
    return '3.0.0';
  }
}

function categoryTree() {
  const categories = toArray(hexo.locals.get('categories'));
  const map = new Map();
  categories.forEach(category => {
    const id = String(category._id);
    map.set(id, {
      id,
      name: category.name,
      path: category.path,
      count: category.length,
      parent: category.parent ? String(category.parent) : '',
      children: []
    });
  });
  const roots = [];
  map.forEach(node => {
    if (node.parent && map.has(node.parent)) {
      map.get(node.parent).children.push(node);
    } else {
      roots.push(node);
    }
  });
  const sortNodes = nodes => {
    nodes.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    nodes.forEach(node => sortNodes(node.children));
  };
  sortNodes(roots);
  return roots;
}

function categoryInfo(name) {
  const categories = toArray(hexo.locals.get('categories'));
  const found = categories.find(category => category.name === name);
  return found ? { name: found.name, path: found.path, count: found.length } : { name, path: '', count: 0 };
}

function tagInfo(name) {
  const tags = toArray(hexo.locals.get('tags'));
  const found = tags.find(tag => tag.name === name);
  return found ? { name: found.name, path: found.path, count: found.length } : { name, path: '', count: 0 };
}

function layoutStyles(ctx) {
  const theme = themeOf(ctx);
  const layout = theme.layout || {};
  const typography = theme.typography || {};
  const globalStyle = theme.global_style || {};
  const colorScheme = theme.color_scheme || {};
  const blocks = [];

  const rootVars = [];
  const addVar = (name, value, raw = false) => {
    if (!hasText(value)) return;
    rootVars.push(`  ${name}: ${raw ? value : String(value).trim()};`);
  };

  if (hasText(layout.media_max_width)) addVar('--width-theme-media-max', layout.media_max_width);
  if (hasText(typography.font_size)) addVar('--size-theme-font', typography.font_size);
  if (hasText(typography.line_height)) addVar('--height-theme-line', typography.line_height);
  if (hasText(typography.post_paragraph_spacing)) addVar('--spacing-theme-post-paragraph', typography.post_paragraph_spacing);
  if (hasText(globalStyle.post_meta_divider)) addVar('--content-theme-post-meta-divider', JSON.stringify(String(globalStyle.post_meta_divider)), true);
  if (hasText(layout.content_padding)) {
    addVar('--spacing-theme-container-padding', layout.content_padding);
    addVar('--spacing-theme-container-padding-mobile', layout.content_padding);
  }
  if (hasText(globalStyle.list_style)) addVar('--list-theme-style', globalStyle.list_style);
  if (hasText(globalStyle.border_width)) addVar('--width-theme-border', globalStyle.border_width);
  if (hasText(globalStyle.border_style)) addVar('--style-theme-border', globalStyle.border_style);
  if (hasText(globalStyle.table_border_width)) addVar('--width-theme-table-border', globalStyle.table_border_width);
  if (hasText(globalStyle.table_border_style)) addVar('--style-theme-table-border', globalStyle.table_border_style);
  if (hasText(globalStyle.title_divider_style)) addVar('--style-theme-title-divider', globalStyle.title_divider_style);
  if (hasText(typography.default_font)) addVar('--family-theme-font', typography.default_font);

  if (rootVars.length) {
    blocks.push(styleBlock(`:root {\n${rootVars.join('\n')}\n}`));
  }

  const schemes = Array.isArray(colorScheme.custom_color_schemes) ? colorScheme.custom_color_schemes : [];
  const schemeRules = [];
  schemes.forEach(scheme => {
    if (!scheme || !hasText(scheme.id)) return;
    const lines = [];
    const push = (name, value) => {
      if (hasText(value)) lines.push(`  ${name}: ${String(value).trim()};`);
    };
    push('--color-theme-background', scheme.background);
    push('--color-theme-text', pickText(scheme.text, scheme.foreground));
    push('--color-theme-accent', pickText(scheme.accent, scheme.action));

    if (hasText(scheme.text_secondary) || hasText(scheme.foreground_muted)) {
      push('--color-theme-text-secondary', pickText(scheme.text_secondary, scheme.foreground_muted));
    }
    if (hasText(scheme.text_muted) || hasText(scheme.muted) || hasText(scheme.meta)) {
      push('--color-theme-text-muted', pickText(scheme.text_muted, scheme.muted, scheme.meta));
    }
    if (hasText(scheme.text_inverse)) push('--color-theme-text-inverse', scheme.text_inverse);
    if (hasText(scheme.text_accent) || hasText(scheme.heading) || hasText(scheme.title)) {
      push('--color-theme-text-accent', pickText(scheme.text_accent, scheme.heading, scheme.title));
    }
    if (hasText(scheme.text_label) || hasText(scheme.label) || hasText(scheme.tag)) {
      push('--color-theme-text-label', pickText(scheme.text_label, scheme.label, scheme.tag));
    }
    if (hasText(scheme.text_link) || hasText(scheme.link)) {
      push('--color-theme-text-link', pickText(scheme.text_link, scheme.link));
    }
    if (hasText(scheme.navigation) || hasText(scheme.menu)) {
      push('--color-theme-navigation', pickText(scheme.navigation, scheme.menu));
    }
    if (hasText(scheme.control) || hasText(scheme.header)) {
      push('--color-theme-control', pickText(scheme.control, scheme.header));
    }
    if (hasText(scheme.border)) push('--color-theme-border', scheme.border);
    if (hasText(scheme.border_accent)) push('--color-theme-border-accent', scheme.border_accent);
    if (hasText(scheme.border_emphasis) || hasText(scheme.framed)) {
      push('--color-theme-border-emphasis', pickText(scheme.border_emphasis, scheme.framed));
    }
    if (hasText(scheme.selection)) push('--color-theme-selection', scheme.selection);
    if (hasText(scheme.caret) || hasText(scheme.framed)) {
      push('--color-theme-caret', pickText(scheme.caret, scheme.framed));
    }
    if (hasText(scheme.code_text)) push('--color-theme-code-text', scheme.code_text);
    if (hasText(scheme.code_background)) push('--color-theme-code-background', scheme.code_background);

    if (lines.length) {
      schemeRules.push(`html[data-theme-color-scheme="${String(scheme.id).trim()}"] {\n${lines.join('\n')}\n}`);
    }
  });
  if (schemeRules.length) blocks.push(styleBlock(schemeRules.join('\n')));

  const customFonts = Array.isArray(typography.custom_fonts) ? typography.custom_fonts : [];
  if (typography.custom_font_enable && customFonts.length) {
    const fontUrl = file => {
      if (!hasText(file)) return '';
      return typeof ctx.url_for === 'function' ? ctx.url_for(String(file).trim()) : String(file).trim();
    };
    const first = customFonts[0] || {};
    let preload = '';
    if (hasText(first.file)) {
      const format = hasText(first.format) ? String(first.format).trim() : 'woff2';
      const mime = format === 'woff2' ? 'font/woff2' :
        (format === 'woff' ? 'font/woff' :
          (format === 'truetype' ? 'font/ttf' :
            (format === 'opentype' ? 'font/otf' : 'application/octet-stream')));
      preload = `<link data-no-pjax rel="preload" href="${escapeHtml(fontUrl(first.file))}" as="font" type="${mime}" crossorigin/>`;
    }

    const faces = [];
    const familyNames = [];
    customFonts.forEach(font => {
      if (!font || !hasText(font.family_name)) return;
      const family = String(font.family_name).trim();
      familyNames.push(JSON.stringify(family));
      if (!hasText(font.file)) return;

      const format = hasText(font.format) ? String(font.format).trim() : 'woff2';
      const localName = hasText(font.postscript_name) ? String(font.postscript_name).trim() : family;
      const advanced = font.advanced === true;
      const lines = [
        '  font-display: swap;',
        `  font-family: ${JSON.stringify(family)};`,
        `  src: local(${JSON.stringify(localName)}), url(${JSON.stringify(fontUrl(font.file))}) format(${JSON.stringify(format)});`,
        `  font-style: ${advanced ? (hasText(font.style) ? String(font.style).trim() : 'normal') : 'normal'};`,
        `  font-weight: ${advanced ? (hasText(font.weight) ? String(font.weight).trim() : '400') : '400'};`,
        `  font-display: ${advanced ? (hasText(font.display) ? String(font.display).trim() : 'swap') : 'swap'};`
      ];
      if (advanced) {
        const optional = [
          ['unicode-range', font.unicode_range],
          ['font-width', font.width],
          ['font-feature-settings', font.feature_settings],
          ['font-variation-settings', font.variation_settings],
          ['size-adjust', font.size_adjust],
          ['ascent-override', font.ascent_override],
          ['descent-override', font.descent_override],
          ['line-gap-override', font.line_gap_override]
        ];
        optional.forEach(([property, value]) => {
          if (hasText(value)) lines.push(`  ${property}: ${String(value).trim()};`);
        });
      }
      faces.push(`@font-face {\n${lines.join('\n')}\n}`);
    });

    let fontCss = faces.join('\n');
    if (familyNames.length) {
      fontCss += `${fontCss ? '\n' : ''}:root {\n  --family-theme-font: ${familyNames.join(', ')};\n}`;
    }
    if (preload || fontCss) {
      blocks.push(`${preload}${fontCss ? styleBlock(fontCss) : ''}`);
    }
  }

  return blocks.join('\n');
}

function commentsEnabled(ctx, page, kind) {
  const theme = themeOf(ctx);
  const comments = theme.comments || {};
  if (!comments.enable) return false;
  if (kind === 'moment') return comments.moments !== false;
  if (page && page.comments === false) return false;
  return true;
}

function commentHtml(ctx, page, kind, name) {
  const theme = themeOf(ctx);
  const comments = theme.comments || {};
  if (!commentsEnabled(ctx, page, kind)) return '';
  const provider = String(comments.provider || 'giscus').trim().toLowerCase();
  const safe = value => escapeHtml(value == null ? '' : String(value));
  const jsString = value => JSON.stringify(value == null ? '' : String(value)).replace(/</g, '\\u003c');
  const uidPart = String(name || (page && page.path) || 'default').replace(/[^a-zA-Z0-9_-]+/g, '-');
  const uid = `${kind || 'comment'}-${uidPart}`;
  const isMoment = kind === 'moment';
  const pagePath = page && page.path ? urlFor(hexo, page.path) : '/';

  if (provider === 'giscus') {
    const cfg = comments.giscus || {};
    if (!hasText(cfg.repo) || !hasText(cfg.repo_id)) return '';
    let mapping = hasText(cfg.mapping) ? String(cfg.mapping).trim() : 'pathname';
    let term = '';
    if (isMoment) {
      mapping = 'specific';
      term = `moment:${name}`;
    } else if (mapping === 'specific') {
      term = hasText(cfg.term) ? String(cfg.term) : (page && page.title ? String(page.title) : pagePath);
    }
    const attrs = [
      ['src', 'https://giscus.app/client.js'],
      ['data-repo', cfg.repo],
      ['data-repo-id', cfg.repo_id],
      ['data-category', cfg.category || ''],
      ['data-category-id', cfg.category_id || ''],
      ['data-mapping', mapping]
    ];
    if (term) attrs.push(['data-term', term]);
    attrs.push(
      ['data-strict', cfg.strict != null ? cfg.strict : '0'],
      ['data-reactions-enabled', cfg.reactions_enabled != null ? cfg.reactions_enabled : '1'],
      ['data-emit-metadata', cfg.emit_metadata != null ? cfg.emit_metadata : '0'],
      ['data-input-position', cfg.input_position || 'top'],
      ['data-theme', cfg.theme || 'preferred_color_scheme'],
      ['data-lang', cfg.lang || 'en'],
      ['data-loading', 'lazy'],
      ['crossorigin', 'anonymous'],
      ['async', '']
    );
    const attrText = attrs.map(([key, value]) => value === '' ? key : `${key}="${safe(value)}"`).join(' ');
    return `<div class="giscus"></div>\n<script data-pjax ${attrText}></script>`;
  }

  if (provider === 'utterances') {
    const cfg = comments.utterances || {};
    if (!hasText(cfg.repo)) return '';
    const issueTerm = isMoment
      ? `moment:${name}`
      : (hasText(cfg.issue_term) ? String(cfg.issue_term).trim() : 'pathname');
    const attrs = [
      ['src', 'https://utteranc.es/client.js'],
      ['repo', cfg.repo],
      ['issue-term', issueTerm],
      ['theme', cfg.theme || 'preferred-color-scheme'],
      ['crossorigin', 'anonymous'],
      ['async', '']
    ];
    if (hasText(cfg.label)) attrs.splice(3, 0, ['label', cfg.label]);
    const attrText = attrs.map(([key, value]) => value === '' ? key : `${key}="${safe(value)}"`).join(' ');
    return `<script data-pjax ${attrText}></script>`;
  }

  if (provider === 'waline') {
    const cfg = comments.waline || {};
    if (!hasText(cfg.server_url)) return '';
    const elId = `waline-${uid}`;
    const commentPath = isMoment
      ? urlFor(hexo, `/moments/${name}/`)
      : (hasText(cfg.path) ? String(cfg.path) : pagePath);
    const options = {
      el: `#${elId}`,
      serverURL: String(cfg.server_url).trim(),
      path: commentPath,
      dark: cfg.dark || 'auto'
    };
    if (hasText(cfg.lang)) options.lang = String(cfg.lang);
    if (cfg.comment === false) options.comment = false;
    const code = `import { init } from 'https://unpkg.com/@waline/client@v3/dist/waline.js';\ninit(${safeJsonForScript(options)});`;
    return `<div id="${safe(elId)}" class="waline-container"></div>\n<script data-pjax type="module">\n${code}\n</script>`;
  }

  if (provider === 'twikoo') {
    const cfg = comments.twikoo || {};
    if (!hasText(cfg.env_id)) return '';
    const elId = `twikoo-${uid}`;
    const commentPath = isMoment ? urlFor(hexo, `/moments/${name}/`) : pagePath;
    const options = {
      envId: String(cfg.env_id).trim(),
      el: `#${elId}`,
      path: commentPath
    };
    if (hasText(cfg.lang)) options.lang = String(cfg.lang);
    const code = `import twikoo from 'https://cdn.jsdelivr.net/npm/twikoo@1/dist/twikoo.min.js';\ntwikoo.init(${safeJsonForScript(options)});`;
    return `<div id="${safe(elId)}" class="twikoo-container"></div>\n<script data-pjax type="module">\n${code}\n</script>`;
  }

  if (provider === 'disqus') {
    const cfg = comments.disqus || {};
    if (!hasText(cfg.shortname) || isMoment) return '';
    const shortname = String(cfg.shortname).trim().replace(/[^a-zA-Z0-9-]/g, '');
    const elId = `disqus_thread-${uid}`;
    const config = {
      page: { url: urlFor(hexo, page && page.path ? page.path : '/'), identifier: page && page.path ? page.path : uid, title: page && page.title ? page.title : '' }
    };
    const code = `window.disqus_config = function () { this.page = ${safeJsonForScript(config.page)}; };\n(function () { var d = document, s = d.createElement('script'); s.src = 'https://${shortname}.disqus.com/embed.js'; s.setAttribute('data-timestamp', String(Date.now())); s.async = true; (d.head || d.body).appendChild(s); })();`;
    return `<div id="${safe(elId)}" class="disqus-container"></div>\n<script data-pjax>\n${code}\n</script>`;
  }

  if (provider === 'custom') {
    const template = String(comments.custom_html || '');
    if (!template.trim()) return '';
    return template.replace(/\{\{\s*(path|name|kind|title)\s*\}\}/g, (match, key) => {
      if (key === 'path') return safe(pagePath);
      if (key === 'name') return safe(name || '');
      if (key === 'kind') return safe(kind || '');
      if (key === 'title') return safe(page && page.title ? page.title : '');
      return match;
    });
  }

  return '';
}

hexo.extend.helper.register('terminal_asset', function (assetPath) {
  const clean = String(assetPath || '').replace(/^\/+/, '');
  const target = `/assets/dist/${clean}`;
  const url = typeof this.url_for === 'function' ? this.url_for(target) : target;
  return `${url}?v=${themeVersion()}`;
});

hexo.extend.helper.register('terminal_icon_value', function (value) {
  return iconValue(value);
});

hexo.extend.helper.register('terminal_date', function (value, format) {
  return formatDate(hexo, themeOf(this), value, format);
});

hexo.extend.helper.register('terminal_author', function (post) {
  return pickText(
    post && post.author,
    post && post.author_name,
    post && post.owner && post.owner.displayName,
    configOf(this).author,
    ''
  );
});

hexo.extend.helper.register('terminal_excerpt', function (post) {
  const theme = themeOf(this);
  const length = positiveInt(theme.index_page && theme.index_page.excerpt_length, 200);
  const explicit = post && (post.excerpt || post.description);
  if (explicit && plainText(explicit)) return plainText(explicit);
  let content = String((post && post.content) || '');
  content = content
    .replace(/<figure\b[^>]*class="[^"]*highlight[^"]*"[^>]*>[\s\S]*?<\/figure>/gi, ' ')
    .replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, ' ');
  return truncate(plainText(content), length);
});

hexo.extend.helper.register('terminal_categories_tree', function () {
  return categoryTree();
});

hexo.extend.helper.register('terminal_category_info', function (name) {
  return categoryInfo(name);
});

hexo.extend.helper.register('terminal_tag_info', function (name) {
  return tagInfo(name);
});

hexo.extend.helper.register('terminal_menu', function () {
  return normalizeMenu(themeOf(this).menu);
});

hexo.extend.helper.register('terminal_links', function () {
  return normalizeLinks(getData(hexo, 'links'));
});

hexo.extend.helper.register('terminal_friends', function () {
  return normalizeFriends(hexo, getData(hexo, 'friends'));
});

hexo.extend.helper.register('terminal_moments', function () {
  return normalizeMoments(hexo, getData(hexo, 'moments'));
});

hexo.extend.helper.register('terminal_projects', function () {
  const data = getData(hexo, 'portfolio') || getData(hexo, 'projects');
  return normalizeProjects(hexo, themeOf(this), data);
});

hexo.extend.helper.register('terminal_layout_styles', function () {
  return layoutStyles(this);
});

hexo.extend.helper.register('terminal_page_lang', function () {
  const language = configOf(this).language;
  if (Array.isArray(language)) return language[0] || 'en';
  return language || 'en';
});

const TERMINAL_LANGUAGE_NAMES = {
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  en: 'English',
  es: 'Español'
};
const TERMINAL_LANGUAGE_ORDER = ['zh-CN', 'en', 'zh-TW', 'es'];
const TERMINAL_MENU_I18N_KEYS = new Set([
  'home', 'archives', 'categories', 'tags', 'friends', 'links', 'moments', 'portfolio'
]);

function themeI18n() {
  return (hexo.theme && hexo.theme.i18n) || null;
}

function availableLanguageCodes() {
  const i18n = themeI18n();
  if (!i18n || typeof i18n.list !== 'function') return ['en'];
  return i18n.list().filter(code => code !== 'default');
}

function normalizeLanguageCode(code) {
  if (!code) return '';
  const lower = String(code).toLowerCase();
  return availableLanguageCodes().find(item => item.toLowerCase() === lower) || '';
}

function defaultSiteLanguage() {
  const language = hexo.config.language;
  const raw = Array.isArray(language) ? language[0] : language;
  return normalizeLanguageCode(raw) || 'en';
}

function translationDict(language) {
  const i18n = themeI18n();
  if (!i18n || typeof i18n.get !== 'function') return {};
  const fallback = i18n.get(['default']) || {};
  const active = i18n.get([language]) || {};
  return Object.assign({}, fallback, active);
}

function terminalLanguageList() {
  const available = availableLanguageCodes();
  const ordered = TERMINAL_LANGUAGE_ORDER.filter(code => available.includes(code));
  available.forEach(code => {
    if (!ordered.includes(code)) ordered.push(code);
  });
  return ordered.map(code => ({
    code,
    name: TERMINAL_LANGUAGE_NAMES[code] || code
  }));
}

function menuI18nKey(name) {
  const normalized = String(name || '').trim().toLowerCase();
  if (!normalized || !TERMINAL_MENU_I18N_KEYS.has(normalized)) return '';
  return `menu.${normalized}`;
}

hexo.extend.helper.register('terminal_languages', function () {
  return terminalLanguageList();
});

hexo.extend.helper.register('terminal_current_language', function () {
  return defaultSiteLanguage();
});

hexo.extend.helper.register('terminal_menu_i18n_key', function (name) {
  const key = menuI18nKey(name);
  if (!key) return '';
  const dict = translationDict(defaultSiteLanguage());
  return Object.prototype.hasOwnProperty.call(dict, key) ? key : '';
});

hexo.extend.helper.register('terminal_menu_label', function (name) {
  const key = menuI18nKey(name);
  if (!key) return name;
  const dict = translationDict(defaultSiteLanguage());
  return dict[key] || name;
});

hexo.extend.helper.register('terminal_document_title', function (page) {
  const theme = themeOf(this);
  const config = configOf(this);
  const siteTitle = config.title || '';
  const join = title => (siteTitle ? `${title} - ${siteTitle}` : title);

  if (!page) return siteTitle;
  if (hasText(page.document_title)) return page.document_title;
  if (page.__index) return siteTitle;
  if (page.archive) {
    const title = hasText(theme.archives_page && theme.archives_page.title)
      ? theme.archives_page.title
      : this.__('page.archives.title');
    return join(title);
  }
  if (hasText(page.category)) return join(`${this.__('page.category.title')}: ${page.category}`);
  if (hasText(page.tag)) return join(`${this.__('page.tag.title')}: ${page.tag}`);

  const type = page.type || '';
  if (type === 'categories') return join(this.__('page.categories.title'));
  if (type === 'tags') return join(this.__('page.tags.title'));
  if (type === 'links') return join(this.__('page.links.title'));
  if (type === 'friends') return join(this.__('page.friends.title'));
  if (type === 'moments') return join(this.__('page.moments.title'));
  if (type === 'portfolio') return join(this.__('page.portfolio.title'));
  if (type === 'portfolio-detail') {
    const projectTitle = page.project && page.project.title ? page.project.title : '';
    return `${projectTitle} - ${this.__('page.portfolio.title')} - ${siteTitle}`.replace(/^ - /, '');
  }
  if (type === 'error') {
    return join(`${page.status || 500}`);
  }
  if (hasText(page.title)) return join(page.title);
  return siteTitle;
});

hexo.extend.helper.register('terminal_search_enabled', function () {
  const search = themeOf(this).search;
  return !(search && search.enable === false);
});

hexo.extend.helper.register('terminal_comments_enabled', function (page, kind) {
  return commentsEnabled(this, page, kind);
});

hexo.extend.helper.register('terminal_comment_html', function (page, kind, name) {
  return commentHtml(this, page, kind, name);
});

hexo.extend.helper.register('terminal_preferences_json', function () {
  const theme = themeOf(this);
  const general = theme.general || {};
  const colorScheme = theme.color_scheme || {};
  const globalStyle = theme.global_style || {};
  const advanced = theme.advanced || {};
  const search = theme.search || {};
  const momentsPage = theme.moments_page || {};
  const t = (key, fallback) => {
    if (typeof this.__ !== 'function') return fallback;
    const value = this.__(key);
    return value === key ? fallback : value;
  };
  const asset = assetPath => {
    const target = `/assets/dist/${String(assetPath).replace(/^\/+/, '')}`;
    const url = typeof this.url_for === 'function' ? this.url_for(target) : target;
    return `${url}?v=${themeVersion()}`;
  };
  const searchIndexUrl = typeof this.url_for === 'function' ? this.url_for('/search.json') : '/search.json';

  const languages = terminalLanguageList();
  const buildLanguage = defaultSiteLanguage();
  if (!languages.some(item => item.code === buildLanguage)) {
    languages.unshift({ code: buildLanguage, name: TERMINAL_LANGUAGE_NAMES[buildLanguage] || buildLanguage });
  }
  const languageDict = {};
  languages.forEach(item => {
    languageDict[item.code] = translationDict(item.code);
  });

  const config = {
    darkTheme: colorScheme.dark_color_scheme || 'night',
    lightTheme: colorScheme.light_color_scheme || 'day',
    customDarkTheme: colorScheme.custom_dark_scheme || '',
    customLightTheme: colorScheme.custom_light_scheme || '',
    defaultAppearance: colorScheme.default_appearance || 'system',
    preferTTL: general.prefer_ttl == null || general.prefer_ttl === '' ? 24 : general.prefer_ttl,
    pixelStyle: globalStyle.pixel_style === true,
    pixelCssHref: asset('pixel.css'),
    customCss: advanced.custom || '',
    moments: {
      upvoteApi: momentsPage.upvote_api || ''
    },
    search: {
      enabled: !(search && search.enable === false),
      indexUrl: searchIndexUrl,
      placeholder: t('search.placeholder', 'Search posts...'),
      empty: t('search.empty', 'No results found.'),
      loading: t('search.loading', 'Searching...'),
      error: t('search.error', 'Search failed. Please try again.'),
      hint: t('search.hint', 'Type keywords to search'),
      navigate: t('search.navigate', 'Navigate'),
      select: t('search.select', 'Open'),
      close: t('search.close', 'Close search')
    },
    messages: {
      currentColorScheme: t('header.color_scheme.current', 'Current color scheme'),
      currentAppearance: t('header.appearance.current', 'Current appearance'),
      appearanceLight: t('header.appearance.light', 'Light'),
      appearanceDark: t('header.appearance.dark', 'Dark'),
      appearanceSystem: t('header.appearance.system', 'System'),
      showToc: t('toc.show', 'Show table of contents'),
      hideToc: t('toc.hide', 'Hide table of contents'),
      networkError: t('moment.network_error', 'Network error. Please try again.'),
      copyCode: t('code.copy', 'Copy'),
      copiedCode: t('code.copied', 'Copied'),
      copyFailed: t('code.copy_failed', 'Copy failed')
    },
    i18n: {
      defaultLanguage: buildLanguage,
      languages,
      dict: languageDict
    }
  };

  return safeJsonForScript(config);
});
