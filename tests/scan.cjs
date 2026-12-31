// Static inventory only. Never evaluate client scripts or upload the local report.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const base=path.join(__dirname,'../.work');
const files=require(path.join(base,'client-input.json'));
const keys=require('../docs/translation-keys.json'),ru=require('../languages/ru.json').translations;
const api={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/localization/screens.js'),'utf8')+';this.groups=screenScopes',api);
const index=new Map(),rows=[];
for(const [id,item] of Object.entries(keys)){
  const sig=item.match||api.signature(item.source);
  if(!index.has(sig)) index.set(sig,[]);
  index.get(sig).push(id);
}
function area(file){
  if(/seasons[-.]|suggest-post|report-problem/.test(file))return 'social';
  if(/power\.module|creep-tool|creep-name-field|power-info/.test(file))return 'powers';
  if(/server-form|server-start|server-item/.test(file))return 'server';
  if(/enter\.module\/base|enter\.module\/dice/.test(file))return 'modes';
  if(/shards\.module|choose-map/.test(file))return 'map';
  if(/welcome|tips/.test(file))return 'start';
  if(/world-tooltip|world-map|world-preferences/.test(file))return 'map';
  if(/market|transaction|history|inventory|decoration|pixelization|toast|coupon|subscription-|store-|get-access/.test(file))return 'trade';
  if(/profile|\/top\/|overview|timeline|punchcard/.test(file))return 'account';
  if(/\/tutorial\/section/.test(file))return 'lesson';
  if(/\/room\//.test(file))return 'room';
  if(/editor-panel/.test(file))return 'editor';
  if(/dlg-|dialogs/.test(file))return 'dialog';
  if(/simulation|lobby/.test(file))return 'sim';
  if(/enter-base/.test(file))return 'modes';
  if(/menu.component/.test(file))return 'menu';
  return 'review';
}
function add(file,kind,raw,group=area(file)){
  const text=raw.replace(/&nbsp;|\\n/g,' ').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim();
  if(kind==='dialog' && /<\/?[a-z]/i.test(text)){
    for(const part of text.split(/<[^>]+>/))if(part!==text)add(file,kind,part,group);
    return;
  }
  if(!/[a-z]/i.test(text)||text.length>4096)return;
  const shape=text.replace(/{{\s*([^{}]+?)\s*}}/g,(raw,expr)=>{
    if (/\.roomName$/.test(expr))return '{room}';
    if (/^Game\.speed\s*\/\s*100$/.test(expr))return '{number}';
    if (/^powerInfo\.(duration|cooldown)$/.test(expr))return '{tick}';
    if (expr==='powerInfo.range')return '{count}';
    return raw;
  });
  const ids=index.get(api.signature(shape))||[];
  const id=ids.find(x=>x.startsWith(group+'.'));
  let status='missing';
  if(/{{[^}]*(username|message\.text|sign\.text|\.name\b|\.code)/i.test(text))status='user';
  else if(/^(?:[\w/.-]+\.(?:png|html|js)|Ctrl\+.*|Alt\+.*|Game\..*|Steam|GitHub|Facebook|Screeps|Markdown|&\w+;|ID:|CPU:|[XY]:)$/i.test(text))status='technical';
  else if(/^(https?:|[.#/]|[A-Z_]{2,}$)|^[a-z]+\.[\w.]+$/.test(text)||kind==='code')status='technical';
  else if(id && (api.groups[group]||group==='menu') && ru[id])status='mapped';
  else if(ids.some(x=>ru[x]))status='other-scope';
  else if(group==='review'||text.includes('{{')||kind==='literal')status='review';
  rows.push({file,group,kind,text,status,ids});
}
function html(file,source){
  for(const m of source.replace(/<!--[\s\S]*?-->/g,'').matchAll(/<(code|script|style|pre)\b[^>]*>([\s\S]*?)<\/\1>|<[^>]+>|[^<]+/gi)){
    if(m[1])add(file,'code',m[2]);
    else if(m[0][0]!=='<')add(file,'text',m[0]);
    else for(const a of m[0].matchAll(/\s(title|placeholder|aria-label|uib-tooltip|matTooltip|page-title|tooltip|alt)=("([^"]*)"|'([^']*)')/gi)) add(file,a[1],a[3]||a[4]||'');
  }
}
for(const [file,source] of Object.entries(files)){
  if(/\.html?$/.test(file)){html(file,source);continue;}
  for(const m of source.matchAll(/__webpack_exports__\["default"\] = \(("(?:[^"\\\n]|\\.)*")\)/g)){
    const name=source.slice(Math.max(0,m.index-650),m.index).match(/[\w./-]+\.html\b/g)?.pop();
    if(name)html(name,JSON.parse(m[1]));
  }
  if(file==='build.min.js'){
    for(const m of source.matchAll(/(?:message|html|innerHTML):(["'])(.*?)\1/g)){
      if(m[2].includes('<'))html('dialogs/inline.html',m[2]);
    }
  }
  for(const m of source.matchAll(/(["'])([A-Za-z][^'"\r\n\\]{1,512})\1/g)){
    const ctx=source.slice(Math.max(0,m.index-70),m.index);
    if(/(?:alert|ask|confirm)\([^)]*$|(?:message|button\w*Label):\s*$/.test(ctx))add(file,'dialog',m[2],'dialog');
    else if(/\s/.test(m[2]) && !/[{}<>]/.test(m[2]))add(file,'literal',m[2]);
  }
}
fs.writeFileSync(path.join(base,'scan.json'),JSON.stringify(rows,null,2));
const totals={};
for(const r of rows)totals[r.status]=(totals[r.status]||0)+1;
console.log(Object.keys(files).length,'files',totals);
