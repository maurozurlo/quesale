'use strict';

/**
 * Thin wrapper around the Strapi CLI.
 *
 * On Windows, Vite (used to build the Strapi 5 admin panel) fails with
 * "No matching HTML proxy module found" when the working directory has a
 * lowercase drive letter (e.g. `e:\...`, which is what VS Code terminals use).
 * Normalizing the drive letter before loading the CLI avoids it.
 */
const path = require('path');

let cwd = process.cwd();
if (process.platform === 'win32' && /^[a-z]:/.test(cwd)) {
  cwd = cwd[0].toUpperCase() + cwd.slice(1);
  process.chdir(cwd);
}

require(path.join(cwd, 'node_modules', '@strapi', 'strapi', 'bin', 'strapi.js'));
