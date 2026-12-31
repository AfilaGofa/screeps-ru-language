// Pure catalog. The package builder encloses all modules in one private scope.
function createCatalog(keys, files, warn = () => {}) {
  const validObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const label = x => typeof x === 'string' && x.length <= 2048 && x.trim() &&
    !/[\u0000-\u001f\u007f\ufffd\u202a-\u202e\u2066-\u2069]/u.test(x);
  const params = s => (s.match(/\{[\w.]+\}|%[sd]/g) || []).sort().join('|');
  const languages = new Map([['en', {name:'English', translations:{}}]]);
  for (const [file, read] of files) {
    try {
      const pack = JSON.parse(read().replace(/^\uFEFF/, ''));
      const {meta, translations} = pack;
      if (!validObject(meta) || !validObject(translations) ||
          Object.keys(pack).sort().join() !== 'meta,translations' ||
          Object.keys(meta).sort().join() !== 'code,name' ||
          typeof meta.code !== 'string' || !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(meta.code) ||
          meta.code + '.json' !== file || languages.has(meta.code) ||
          !label(meta.name) || meta.name.length > 48 || !Object.keys(translations).length) {
        throw Error('Invalid language metadata or structure');
      }
      for (const [id, value] of Object.entries(translations)) {
        if (!Object.hasOwn(keys,id) || !label(value) || params(value) !== params(keys[id].source)) {
          throw Error('Invalid translation key, text or placeholders');
        }
      }
      languages.set(meta.code, {name:meta.name, translations});
    } catch (error) {
      warn(file, error);
    }
  }
  return {
    languages,
    text(code, id, original) {
      return languages.get(code)?.translations[id] ?? original;
    }
  };
}

function discoverLanguages(fs, path, dir) {
  return fs.readdirSync(dir, {withFileTypes:true})
    .filter(entry => entry.isFile() && entry.name.endsWith('.json'))
    .map(entry => entry.name).sort().map(name => [name, () => {
      const file = path.join(dir,name);
      if (fs.statSync(file).size > 256 * 1024) throw Error('File too large');
      return new TextDecoder('utf-8', {fatal:true}).decode(fs.readFileSync(file));
    }]);
}
