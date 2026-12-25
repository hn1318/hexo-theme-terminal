'use strict';

let originalArchivePerPage;

// Halo 的归档页可以关闭分页。Hexo 的 archive generator 在生成前读取
// config.archive_generator.per_page，因此在这里按主题配置覆盖并在重新开启时恢复。
hexo.extend.filter.register('before_generate', function () {
  const theme = hexo.theme.config || {};
  const archivesPage = theme.archives_page || {};
  const archiveGenerator = hexo.config.archive_generator;
  if (!archiveGenerator) return;

  if (originalArchivePerPage === undefined) {
    originalArchivePerPage = archiveGenerator.per_page;
  }

  if (archivesPage.pagination === false) {
    archiveGenerator.per_page = 0;
  } else if (archiveGenerator.per_page === 0 && originalArchivePerPage !== 0) {
    archiveGenerator.per_page = originalArchivePerPage;
  }
});
