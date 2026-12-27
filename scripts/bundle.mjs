// Folds plain ES modules into one script. No packages. Handles `import {a, b as c} from './x.js'`, `import * as x`, `export function|const|let|class`, `export {a, b as c}`, `export {a} from './x.js'`.
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
export function bundle(entry, globalName) {
  const done = new Map(), out = [];
  const visit = file => {
    if (done.has(file)) { if (!done.get(file)) throw new Error('modules import each other in a circle at ' + file); return done.get(file); }
    done.set(file, null);
    let src = readFileSync(file, 'utf8'); const name = '_m' + done.size, ex = [], pre = [];
    const dep = p => visit(resolve(dirname(file), p));
    const list = s => s.split(',').map(x => x.trim()).filter(Boolean).map(x => x.split(/\s+as\s+/));
    src = src.replace(/^[ \t]*import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"];?/gm, (_, l, p) => { pre.push(`const {${list(l).map(([a, b]) => b ? `${a}: ${b}` : a).join(', ')}} = ${dep(p)};`); return ''; });
    src = src.replace(/^[ \t]*import\s*\*\s*as\s+(\w+)\s+from\s*['"]([^'"]+)['"];?/gm, (_, n, p) => { pre.push(`const ${n} = ${dep(p)};`); return ''; });
    src = src.replace(/^[ \t]*export\s*\*\s*from\s*['"]([^'"]+)['"];?/gm, (_, p) => { ex.push(`...${dep(p)}`); return ''; });
    src = src.replace(/^[ \t]*export\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"];?/gm, (_, l, p) => { const d = dep(p); list(l).forEach(([a, b]) => ex.push(`${b || a}: ${d}.${a}`)); return ''; });
    src = src.replace(/^[ \t]*export\s*\{([^}]*)\};?/gm, (_, l) => { list(l).forEach(([a, b]) => ex.push(b ? `${b}: ${a}` : a)); return ''; });
    src = src.replace(/^([ \t]*)export\s+(async\s+)?(function\*?|class)\s+(\w+)/gm, (_, s, a, k, n) => { ex.push(n); return `${s}${a || ''}${k} ${n}`; });
    src = src.replace(/^([ \t]*)export\s+(const|let|var)\s+(\w+)/gm, (_, s, k, n) => { ex.push(n); return `${s}${k} ${n}`; });
    out.push(`const ${name} = (() => {\n${pre.join('\n')}\n${src}\nreturn {${ex.join(', ')}};\n})();`);
    done.set(file, name); return name;
  };
  const top = visit(resolve(entry));
  return out.join('\n') + (globalName ? `\nconst ${globalName} = ${top};` : '');
}
