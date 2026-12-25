'use strict';

const {
  toArray,
  positiveInt
} = require('./lib/utils');
const {
  getData,
  normalizeLinks,
  normalizeFriends,
  normalizeMoments,
  normalizeProjects,
  paginate,
  buildSearchIndex,
  buildRss
} = require('./lib/data');

function pageExists(locals, routePath) {
  const pages = toArray(locals.pages);
  const plain = routePath.replace(/index\.html$/, '');
  return pages.some(page => page.path === routePath || page.path === plain);
}

hexo.extend.generator.register('terminal-virtual-pages', function (locals) {
  const theme = hexo.theme.config || {};
  const virtual = theme.virtual_pages || {};
  const enabled = key => virtual[key] !== false;
  const routes = [];

  if (enabled('categories') && !pageExists(locals, 'categories/index.html')) {
    routes.push({
      path: 'categories/index.html',
      layout: ['categories'],
      data: { type: 'categories' }
    });
  }

  const builtInTagIndex = hexo.config.tag_generator && hexo.config.tag_generator.enable_index_page;
  if (enabled('tags') && !builtInTagIndex && !pageExists(locals, 'tags/index.html')) {
    routes.push({
      path: 'tags/index.html',
      layout: ['tags'],
      data: { type: 'tags' }
    });
  }

  if (enabled('links') && !pageExists(locals, 'links/index.html')) {
    routes.push({
      path: 'links/index.html',
      layout: ['links'],
      data: {
        type: 'links',
        groups: normalizeLinks(getData(hexo, 'links'))
      }
    });
  }

  if (enabled('friends') && !pageExists(locals, 'friends/index.html')) {
    const friends = normalizeFriends(hexo, getData(hexo, 'friends'));
    const perPage = positiveInt((theme.friends_page || {}).per_page, 10);
    paginate(friends, perPage, 'friends/').forEach(entry => {
      routes.push({
        path: entry.path,
        layout: ['friends'],
        data: Object.assign({
          type: 'friends',
          friends: { items: entry.items, total: friends.length }
        }, entry.page)
      });
    });
  }

  if (enabled('moments') && !pageExists(locals, 'moments/index.html')) {
    const moments = normalizeMoments(hexo, getData(hexo, 'moments'));
    const perPage = positiveInt((theme.moments_page || {}).per_page, 10);
    paginate(moments, perPage, 'moments/').forEach(entry => {
      routes.push({
        path: entry.path,
        layout: ['moments'],
        data: Object.assign({
          type: 'moments',
          moments: { items: entry.items, total: moments.length }
        }, entry.page)
      });
    });
  }

  if (enabled('portfolio')) {
    const projects = normalizeProjects(hexo, theme, getData(hexo, 'portfolio') || getData(hexo, 'projects'));
    const perPage = positiveInt((theme.portfolio_page || {}).per_page, 9);

    if (!pageExists(locals, 'portfolio/index.html')) {
      paginate(projects, perPage, 'portfolio/').forEach(entry => {
        routes.push({
          path: entry.path,
          layout: ['portfolio'],
          data: Object.assign({
            type: 'portfolio',
            projects: { items: entry.items, total: projects.length }
          }, entry.page)
        });
      });
    }

    projects.forEach(project => {
      const detailPath = `portfolio/${project.slug}/index.html`;
      if (pageExists(locals, detailPath)) return;
      routes.push({
        path: detailPath,
        layout: ['portfolio-detail'],
        data: {
          type: 'portfolio-detail',
          project,
          projectContentHtml: project.contentHtml
        }
      });
    });
  }

  // Hexo 的 archive generator 在没有任何文章时不会创建 /archives/，
  // 这里补一个空归档页，保证归档页面始终可访问。
  if (toArray(locals.posts).length === 0 && !pageExists(locals, 'archives/index.html')) {
    routes.push({
      path: 'archives/index.html',
      layout: ['archive'],
      data: {
        archive: true,
        posts: []
      }
    });
  }

  if (enabled('error')) {
    routes.push({
      path: '404.html',
      layout: ['error'],
      data: { type: 'error', status: 404 }
    });
    routes.push({
      path: '500.html',
      layout: ['error'],
      data: { type: 'error', status: 500 }
    });
  }

  return routes;
});

hexo.extend.generator.register('terminal-search-index', function (locals) {
  const theme = hexo.theme.config || {};
  const index = buildSearchIndex(hexo, locals, theme);
  return [{
    path: 'search.json',
    data: JSON.stringify(index)
  }];
});

hexo.extend.generator.register('terminal-rss', function (locals) {
  const theme = hexo.theme.config || {};
  if (!(theme.sns && theme.sns.rss)) return [];
  return [{
    path: 'rss.xml',
    data: buildRss(hexo, locals, theme)
  }];
});
