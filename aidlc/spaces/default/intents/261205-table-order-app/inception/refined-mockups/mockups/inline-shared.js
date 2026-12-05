// Puts shared.css and switch.js inside every mockup page, so each page opens on its own.
// Run again after changing either file: node inline-shared.js
const fs = require('fs');
const path = require('path');
const dir = __dirname;
const css = fs.readFileSync(path.join(dir, 'shared.css'), 'utf8');
const js = fs.readFileSync(path.join(dir, 'switch.js'), 'utf8');
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.html'))) {
  const p = path.join(dir, f);
  let s = fs.readFileSync(p, 'utf8');
  s = s.replace(/<style data-shared>[\s\S]*?<\/style>/, () => '<style data-shared>\n' + css + '</style>');
  s = s.replace(/<script data-switch>[\s\S]*?<\/script>/, () => '<script data-switch>\n' + js + '</script>');
  fs.writeFileSync(p, s);
  console.log('inlined', f);
}
