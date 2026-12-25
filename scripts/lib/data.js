'use strict';

const fs = require('fs');
const path = require('path');
const {
  toArray,
  plainText,
  truncate,
  slugify,
  positiveInt,
  escapeXml
} = require('./utils');
const {
  formatDate,
  formatDateLabel
} = require('./format');

const themeJsonCache = new Map();

function readThemeJson(hexo, name) {
  const file = path.join(hexo.theme_dir, '_data', `${name}.json`);
  if (!fs.existsSync(file)) return null;
  if (!themeJsonCache.has(file)) {
    themeJsonCache.set(file, JSON.parse(fs.readFileSync(file, 'utf8')));
  }
  return themeJsonCache.get(file);
}

function getData(hexo, name) {
  const siteData = typeof hexo.locals.get === 'function' ? hexo.locals.get('data') : null;
  if (siteData && Object.prototype.hasOwnProperty.call(siteData, name) && siteData[name] != null) {
    return siteData[name];
  }
  return readThemeJson(hexo, name);
}

function urlFor(hexo, target) {
  if (target == null) return '';
  try {
    const helper = hexo.extend.helper.get('url_for');
    if (helper) return helper.call(hexo, target);
  } catch {
    // Fall back to a simple root-aware join.
  }
  const root = `/${String(hexo.config.root || '/').replace(/^\/+|\/+$/g, '')}/`.replace(/\/{2,}/g, '/');
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(String(target))) return target;
  return `${root}${String(target).replace(/^\/+/, '')}`.replace(/\/{2,}/g, '/');
}

function absoluteUrl(hexo, target) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(String(target || ''))) return String(target);
  const site = String(hexo.config.url || '').replace(/\/+$/, '');
  const pathname = urlFor(hexo, target || '/');
  return `${site}${pathname.startsWith('/') ? '' : '/'}${pathname}`;
}

function renderMarkdown(hexo, text) {
  const source = String(text == null ? '' : text);
  if (!source.trim()) return '';
  try {
    return hexo.render.renderSync({ text: source, engine: 'markdown' });
  } catch {
    return source;
  }
}

function pickString() {
  for (let i = 0; i < arguments.length; i += 1) {
    const value = arguments[i];
    if (typeof value === 'string' && value.trim() !== '') return value;
  }
  return '';
}

function normalizeMenu(raw) {
  const items = [];

  function normalizeChildren(value) {
    if (!value) return [];
    return normalizeMenu(value);
  }

  function fromItem(item, fallbackName) {
    if (typeof item === 'string') {
      return { name: fallbackName || item, path: item, target: '', children: [] };
    }
    if (!item || typeof item !== 'object') return null;
    const name = pickString(item.name, item.title, item.label, fallbackName, '');
    const target = pickString(item.target, item.blank ? '_blank' : '', '');
    const children = normalizeChildren(item.children || item.items || item.submenu);
    const link = pickString(item.path, item.url, item.href, item.link, children.length ? '#' : '/');
    if (!name && !link) return null;
    return { name: name || link, path: link, target, children };
  }

  if (Array.isArray(raw)) {
    raw.forEach(item => {
      const normalized = fromItem(item);
      if (normalized) items.push(normalized);
    });
    return items;
  }

  if (raw && typeof raw === 'object') {
    Object.keys(raw).forEach(name => {
      const value = raw[name];
      if (Array.isArray(value)) {
        items.push({ name, path: '#', target: '', children: normalizeMenu(value) });
        return;
      }
      if (typeof value === 'string') {
        items.push({ name, path: value, target: '', children: [] });
        return;
      }
      if (value && typeof value === 'object') {
        const normalized = fromItem(value, name);
        if (normalized) items.push(normalized);
      }
    });
  }

  return items;
}

function normalizeLinks(data) {
  let groups = [];
  if (Array.isArray(data)) {
    groups = data;
  } else if (data && Array.isArray(data.groups)) {
    groups = data.groups;
  } else if (data && Array.isArray(data.items)) {
    groups = data.items;
  } else if (data && Array.isArray(data.links)) {
    groups = [{ name: '', links: data.links }];
  }

  return groups.map(group => {
    if (!group || typeof group !== 'object') return null;
    const spec = group.spec || group;
    const rawLinks = Array.isArray(group.links)
      ? group.links
      : (Array.isArray(spec.links) ? spec.links : []);
    const links = rawLinks.map(link => {
      if (!link || typeof link !== 'object') return null;
      const linkSpec = link.spec || link;
      return {
        name: pickString(linkSpec.displayName, linkSpec.name, link.displayName, link.name, ''),
        url: pickString(linkSpec.url, link.url, '#'),
        logo: pickString(linkSpec.logo, link.logo, ''),
        description: pickString(linkSpec.description, link.description, '')
      };
    }).filter(link => link && (link.name || link.url !== '#'));
    return {
      name: pickString(spec.displayName, spec.name, group.displayName, group.name, ''),
      links
    };
  }).filter(group => group && (group.name || group.links.length));
}

function normalizeFriends(hexo, data) {
  let items = [];
  if (Array.isArray(data)) items = data;
  else if (data && Array.isArray(data.items)) items = data.items;
  else if (data && Array.isArray(data.friends)) items = data.friends;

  return items.map((item, index) => {
    if (!item || typeof item !== 'object') return null;
    const spec = item.spec || item;
    const pubDate = spec.pubDate || spec.date || item.pubDate || item.date || '';
    return {
      index,
      title: pickString(spec.title, item.title, ''),
      postLink: pickString(spec.postLink, spec.url, item.postLink, item.url, '#'),
      author: pickString(spec.author, item.author, ''),
      authorUrl: pickString(spec.authorUrl, spec.author_url, item.authorUrl, item.author_url, ''),
      description: pickString(spec.description, item.description, ''),
      pubDate,
      dateLabel: formatDateLabel(hexo, pubDate)
    };
  }).filter(Boolean).sort((a, b) => {
    const ta = Date.parse(a.pubDate);
    const tb = Date.parse(b.pubDate);
    if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) return tb - ta;
    return a.index - b.index;
  });
}

function normalizeMedia(raw) {
  let list = raw;
  if (!list) return [];
  if (!Array.isArray(list)) list = [list];
  return list.map(item => {
    if (typeof item === 'string') {
      return {
        type: /\.(?:mp4|webm|mov|m4v)(?:\?|$)/i.test(item) ? 'VIDEO' : 'PHOTO',
        url: item
      };
    }
    if (!item || typeof item !== 'object') return null;
    const url = pickString(item.url, item.src, item.path, '');
    if (!url) return null;
    let type = pickString(item.type, item.mediaType, '').toUpperCase();
    if (type !== 'VIDEO' && type !== 'PHOTO') {
      type = /\.(?:mp4|webm|mov|m4v)(?:\?|$)/i.test(url) ? 'VIDEO' : 'PHOTO';
    }
    return { type, url };
  }).filter(Boolean);
}

function normalizeMoments(hexo, data) {
  let items = [];
  if (Array.isArray(data)) items = data;
  else if (data && Array.isArray(data.items)) items = data.items;
  else if (data && Array.isArray(data.moments)) items = data.moments;

  const usedNames = new Set();

  return items.map((item, index) => {
    if (!item || typeof item !== 'object') return null;
    const spec = item.spec || item;
    const contentField = spec.content != null ? spec.content : item.content;
    const contentObject = contentField && typeof contentField === 'object' ? contentField : null;

    let html = pickString(
      item.html,
      item.contentHtml,
      spec.html,
      spec.contentHtml,
      spec.content_html,
      contentObject && contentObject.html,
      ''
    );
    if (!html) {
      const raw = contentObject ? (contentObject.raw || '') : (typeof contentField === 'string' ? contentField : '');
      html = renderMarkdown(hexo, raw);
    }

    const media = normalizeMedia(
      spec.medium || spec.media || item.medium || item.media ||
      (contentObject && (contentObject.medium || contentObject.media))
    );

    const stats = item.stats || spec.stats || {};
    const rawName = pickString(
      item.name,
      item.id,
      item.metadata && item.metadata.name,
      spec.name,
      spec.id,
      `moment-${index + 1}`
    )
      .trim()
      .replace(/\s+/g, '-');
    let name = rawName;
    if (usedNames.has(name)) name = `${rawName}-${index + 1}`;
    usedNames.add(name);

    const releaseTime = spec.releaseTime || spec.date || item.releaseTime || item.date || item.createdAt || '';
    const mediaSize = media.length;
    const mediaGridClass = mediaSize === 1 ? 'grid-cols-1' : (mediaSize < 5 ? 'grid-cols-2' : 'grid-cols-3');
    const upvoteCount = Number(stats.upvote ?? spec.upvote ?? item.upvote ?? item.upvoteCount ?? 0) || 0;
    const commentCount = Number(
      stats.approvedComment ?? stats.comment ?? spec.approvedComment ?? item.commentCount ?? 0
    ) || 0;

    return {
      name,
      html,
      releaseTime,
      dateLabel: formatDateLabel(hexo, releaseTime),
      author: pickString(
        spec.author,
        spec.owner && spec.owner.displayName,
        item.owner && item.owner.displayName,
        item.author,
        hexo.config.author,
        ''
      ),
      media,
      mediaGridClass,
      upvoteCount,
      commentCount,
      commentId: `comment-${name}`,
      galleryId: `gallery-${index}`
    };
  }).filter(Boolean);
}

function stringList(value) {
  if (!Array.isArray(value)) return [];
  return value.map(item => {
    if (typeof item === 'string' || typeof item === 'number') return String(item);
    if (item && typeof item === 'object') return pickString(item.name, item.title, item.label, '');
    return '';
  }).filter(Boolean);
}

function normalizeProjects(hexo, theme, data) {
  let projects = [];
  if (Array.isArray(data)) projects = data;
  else if (data && Array.isArray(data.projects)) projects = data.projects;
  else if (data && Array.isArray(data.items)) projects = data.items;

  const pageConfig = (theme && theme.portfolio_page) || {};
  const platformLabels = pageConfig.platform_labels || {};
  const typeLabels = pageConfig.type_labels || {};
  const usedSlugs = new Set();

  return projects.map((project, index) => {
    if (!project || typeof project !== 'object') return null;
    const spec = project.spec || project;
    const title = pickString(spec.title, project.title, `Project ${index + 1}`);
    let slug = pickString(spec.slug, spec.name, project.slug, '');
    slug = slugify(slug || title) || `project-${index + 1}`;
    if (usedSlugs.has(slug)) {
      let suffix = 2;
      while (usedSlugs.has(`${slug}-${suffix}`)) suffix += 1;
      slug = `${slug}-${suffix}`;
    }
    usedSlugs.add(slug);

    const contentField = spec.content != null ? spec.content : project.content;
    let contentHtml = pickString(
      spec.contentHtml,
      spec.content_html,
      project.contentHtml,
      project.content_html,
      spec.html,
      ''
    );
    if (!contentHtml) {
      if (contentField && typeof contentField === 'object') {
        contentHtml = pickString(contentField.html, '');
      } else if (typeof contentField === 'string') {
        contentHtml = renderMarkdown(hexo, contentField);
      }
    }

    const platform = spec.platform != null ? String(spec.platform) : (project.platform != null ? String(project.platform) : '');
    const type = spec.type != null ? String(spec.type) : (project.type != null ? String(project.type) : '');
    const platformLabel = platform ? (platformLabels[platform] || platform) : '';
    const typeLabel = type ? (typeLabels[type] || type) : '';

    return {
      title,
      slug,
      summary: pickString(spec.summary, spec.description, project.summary, project.description, ''),
      cover: pickString(spec.cover, spec.image, project.cover, project.image, ''),
      featured: spec.featured === true || project.featured === true,
      platform,
      type,
      platformLabel,
      typeLabel,
      tags: stringList(spec.tags != null ? spec.tags : project.tags),
      techStacks: stringList(
        spec.techStacks != null ? spec.techStacks :
          (spec.tech_stacks != null ? spec.tech_stacks : (spec.techStack != null ? spec.techStack : project.techStacks))
      ),
      repoUrl: pickString(spec.repoUrl, spec.repo_url, spec.repository, project.repoUrl, project.repo_url, ''),
      demoUrl: pickString(spec.demoUrl, spec.demo_url, spec.demo, project.demoUrl, project.demo_url, ''),
      docsUrl: pickString(spec.docsUrl, spec.docs_url, spec.docs, project.docsUrl, project.docs_url, ''),
      contentHtml,
      path: `/portfolio/${encodeURIComponent(slug)}/`,
      index
    };
  }).filter(Boolean);
}

function paginate(items, perPage, base) {
  const list = Array.isArray(items) ? items : [];
  const size = positiveInt(perPage, 10);
  const prefix = `${String(base || '').replace(/^\/+|\/+$/g, '')}/`.replace(/^\/$/, '');
  const total = Math.max(1, Math.ceil(list.length / size));
  const pages = [];

  function pageUrl(number) {
    if (number <= 1) return prefix;
    return `${prefix}page/${number}/`;
  }

  for (let current = 1; current <= total; current += 1) {
    const prev = current > 1 ? current - 1 : 0;
    const next = current < total ? current + 1 : 0;
    pages.push({
      path: current === 1 ? `${prefix}index.html` : `${prefix}page/${current}/index.html`,
      items: list.slice((current - 1) * size, current * size),
      page: {
        base: prefix,
        total,
        current,
        current_url: pageUrl(current),
        prev,
        prev_link: prev ? pageUrl(prev) : '',
        next,
        next_link: next ? pageUrl(next) : ''
      }
    });
  }

  return pages;
}

function stripHighlightGutters(html) {
  return String(html || '').replace(/<td\b[^>]*class="[^"]*\bgutter\b[^"]*"[^>]*>[\s\S]*?<\/td>/gi, ' ');
}

function buildSearchIndex(hexo, locals, theme) {
  const posts = toArray(locals.posts)
    .sort((a, b) => Number(b.date) - Number(a.date))
    .map(post => {
      const contentHtml = stripHighlightGutters(post.content || '');
      const excerptSource = post.excerpt || post.description
        ? stripHighlightGutters(post.excerpt || post.description)
        : contentHtml;
      const contentText = plainText(contentHtml);
      return {
        type: 'post',
        title: post.title || '',
        url: urlFor(hexo, post.path),
        date: formatDate(hexo, theme, post.date),
        tags: toArray(post.tags).map(tag => tag.name),
        categories: toArray(post.categories).map(category => category.name),
        excerpt: truncate(plainText(excerptSource), 200),
        content: Array.from(contentText).slice(0, 8000).join('')
      };
    });

  const pages = toArray(locals.pages)
    .filter(page => page.layout !== false && page.layout !== 'off' && page.title)
    .map(page => {
      const contentHtml = stripHighlightGutters(page.content || '');
      const contentText = plainText(contentHtml);
      return {
        type: 'page',
        title: page.title || '',
        url: urlFor(hexo, page.path),
        date: formatDate(hexo, theme, page.date),
        tags: [],
        categories: [],
        excerpt: truncate(plainText(page.description || page.excerpt || contentHtml), 200),
        content: Array.from(contentText).slice(0, 8000).join('')
      };
    });

  return [...posts, ...pages];
}

function buildRss(hexo, locals, theme) {
  const config = hexo.config;
  const siteUrl = String(config.url || '').replace(/\/+$/, '');
  const feedUrl = absoluteUrl(hexo, '/rss.xml');
  const posts = toArray(locals.posts).sort((a, b) => Number(b.date) - Number(a.date));
  const items = posts.map(post => {
    const link = absoluteUrl(hexo, post.path);
    const categories = toArray(post.categories).map(category => category.name);
    const tagXml = toArray(post.tags).map(tag => `      <category>${escapeXml(tag.name)}</category>`).join('\n');
    const categoryXml = categories.map(name => `      <category>${escapeXml(name)}</category>`).join('\n');
    return [
      '    <item>',
      `      <title>${escapeXml(post.title || '')}</title>`,
      `      <link>${escapeXml(link)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `      <pubDate>${new Date(post.date.valueOf()).toUTCString()}</pubDate>`,
      tagXml,
      categoryXml,
      `      <description>${escapeXml(post.content || '')}</description>`,
      '    </item>'
    ].filter(Boolean).join('\n');
  }).join('\n');

  const now = new Date().toUTCString();
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(config.title || '')}</title>`,
    `    <link>${escapeXml(siteUrl || absoluteUrl(hexo, '/'))}</link>`,
    `    <description>${escapeXml(config.description || config.subtitle || config.title || '')}</description>`,
    `    <language>${escapeXml(Array.isArray(config.language) ? (config.language[0] || 'en') : (config.language || 'en'))}</language>`,
    `    <lastBuildDate>${now}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml"/>`,
    items,
    '  </channel>',
    '</rss>',
    ''
  ].filter(Boolean).join('\n');
}

module.exports = {
  readThemeJson,
  getData,
  urlFor,
  absoluteUrl,
  renderMarkdown,
  normalizeMenu,
  normalizeLinks,
  normalizeFriends,
  normalizeMoments,
  normalizeProjects,
  paginate,
  buildSearchIndex,
  buildRss
};
