// Runs in the main NW.js window. No network or changes to client settings.
function boot(keys) {
  let files = [];
  try {
    const path = require('path');
    files = discoverLanguages(require('fs'),path,path.join(path.dirname(process.execPath),'languages'));
  } catch {
    console.warn('External languages unavailable');
  }
  start(keys,files);
}
