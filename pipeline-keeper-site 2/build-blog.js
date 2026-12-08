// Runs on every Netlify deploy: turns content/blog/*.md into /blog/<slug>.html and /blog/posts.json
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, 'content', 'blog'), out = path.join(__dirname, 'blog');
fs.mkdirSync(out, { recursive: true });
const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function inline(t){ return esc(t).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/(^|[^*])\*(?!\s)(.+?)\*/g,'$1<em>$2</em>').replace(/\[(.+?)\]\((https?:[^)\s]+|\/[^)\s]*|mailto:[^)\s]+)\)/g,'<a href="$2">$1</a>'); }
function md(body){
  const lines = body.replace(/\r/g,'').split('\n'); let html = '', list = null, para = [];
  const flush = () => { if (para.length){ html += '<p>'+inline(para.join(' '))+'</p>\n'; para = []; } };
  const close = () => { if (list){ html += '</'+list+'>\n'; list = null; } };
  for (const l of lines){
    let m;
    if (!l.trim()){ flush(); close(); }
    else if ((m = l.match(/^(#{1,4})\s+(.*)/))){ flush(); close(); const n = Math.min(m[1].length+1,4); html += `<h${n}>${inline(m[2])}</h${n}>\n`; }
    else if ((m = l.match(/^\s*[-*]\s+(.*)/))){ flush(); if (list!=='ul'){ close(); html += '<ul>'; list='ul'; } html += '<li>'+inline(m[1])+'</li>'; }
    else if ((m = l.match(/^\s*\d+\.\s+(.*)/))){ flush(); if (list!=='ol'){ close(); html += '<ol>'; list='ol'; } html += '<li>'+inline(m[1])+'</li>'; }
    else if ((m = l.match(/^!\[(.*?)\]\((.+?)\)/))){ flush(); close(); html += `<img src="${m[2]}" alt="${esc(m[1])}">\n`; }
    else { close(); para.push(l.trim()); }
  }
  flush(); close(); return html;
}
function parse(file){
  const raw = fs.readFileSync(file,'utf8'); const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/); if (!m) return null;
  const fm = {}; m[1].split('\n').forEach(l => { const i = l.indexOf(':'); if (i>0) fm[l.slice(0,i).trim()] = l.slice(i+1).trim().replace(/^["']|["']$/g,''); });
  return { fm, body: m[2] };
}
const page = (p) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)} — Pipeline Keeper</title><meta name="description" content="${esc(p.excerpt||'')}">
<style>body{margin:0;background:#040605;color:#e9f3ee;font:17px/1.75 Inter,system-ui,sans-serif}a{color:#1dff8f}
.w{max-width:720px;margin:0 auto;padding:40px 24px 90px}.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:50px;font-size:15px}
.top a{text-decoration:none;color:#8da398}.top b{color:#e9f3ee}h1{font-size:clamp(32px,5vw,46px);line-height:1.15;margin:8px 0 10px}
small{color:#1dff8f;letter-spacing:.1em;text-transform:uppercase;font-size:12px;font-weight:600}h2,h3,h4{margin:36px 0 8px;line-height:1.3}p,li{color:#c9d9d0}img{max-width:100%;border-radius:14px}
.cta{margin-top:56px;padding:28px;border:1px solid rgba(29,255,143,.35);border-radius:20px;background:rgba(29,255,143,.05)}
.cta a.b{display:inline-block;margin-top:10px;background:#1dff8f;color:#03120a;padding:12px 22px;border-radius:999px;font-weight:700;text-decoration:none}</style></head>
<body><div class="w"><div class="top"><a href="/"><b>● Pipeline Keeper</b></a><a href="/#blog">← All articles</a></div>
<small>${esc(p.date||'')}</small><h1>${esc(p.title)}</h1>${md(p.body)}
<div class="cta"><b>Want this running inside your CRM?</b><br><span style="color:#8da398">I don't sell leads. I give you your time back.</span><br><a class="b" href="/#audit">Get your free CRM audit →</a></div></div></body></html>`;
const posts = [];
for (const f of fs.existsSync(src) ? fs.readdirSync(src).filter(f => f.endsWith('.md')) : []){
  const p = parse(path.join(src,f)); if (!p) continue; const slug = f.replace(/\.md$/,'');
  fs.writeFileSync(path.join(out, slug+'.html'), page({ ...p.fm, body: p.body }));
  posts.push({ title: p.fm.title, date: p.fm.date, excerpt: p.fm.excerpt||'', url: '/blog/'+slug+'.html' });
}
posts.sort((a,b) => String(b.date).localeCompare(String(a.date)));
fs.writeFileSync(path.join(out,'posts.json'), JSON.stringify(posts,null,2));
console.log('Built', posts.length, 'post(s)');
