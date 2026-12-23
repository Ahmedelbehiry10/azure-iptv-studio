'use strict';
/** The databases of the library index, and how one is copied. */
const fs = require('node:fs');
const FILES = ['library-works-v1.sqlite', 'discovery-v1.sqlite', 'catalog-ratings-v1.sqlite', 'library-metadata-v1.sqlite', 'catalog-v44.sqlite'];
/** Copies a database with its unfinished writes, under other names until all of it is there. */
function copyDatabase(from, to) {
  const parts = ['-wal', ''].filter(end => fs.existsSync(from + end));
  try {
    for (const end of parts) fs.copyFileSync(from + end, to + '.new' + end);
    for (const end of ['-wal', '-shm']) fs.rmSync(to + end, { force: true });
    for (const end of parts) fs.renameSync(to + '.new' + end, to + end);
  } finally { for (const end of ['-wal', '']) fs.rmSync(to + '.new' + end, { force: true }); }
}
module.exports = { FILES, copyDatabase };
