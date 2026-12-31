function signature(value) {
  let n = 2166136261;
  for (let i=0;i<value.length;i++) n=Math.imul(n ^ value.charCodeAt(i),16777619);
  return value.length + '-' + (n >>> 0).toString(36);
}

// Long passages use a signature of normalized source text plus the screen scope.
// Keep the original text node, all inline markup, and Angular bindings intact.
const screenScopes = {
  social: 'app-seasons,app-seasons-rating,app-seasons-chronicle,app-suggest-post,app-seasons-archive,app2-report-problem',
  server: 'app-nw-server-item,app-nw-server-form,app-nw-server-start',
  powers: 'app-power-base,app-power-creeps,app-power-creep,app-power-level-tool,app-power-info,app-power,app-power-creep-tool,app-power-creep-types,app-power-creeps-available,app-creep-name-field',
  start: 'app-welcome,app-tips,app-dlg-welcome,app-dlg-tips',
  account: 'header.navbar,.navbar-profile,section.profile,.profile-cpu,section.account,.account-block,app\\:account-edit-page,app-account-edit-page,.messages-index,.messages-respondent,.game-overview,.game-overview-room,app2-profile-seasonal-world,.profile-stats,.timeline-stats',
  trade: '.market,.market-all-orders-resource,.market-my-orders,.market-history,app2-market,app-market,app-market-table-orders,app-market-resource,app-target-room,app-history,app-market-my-orders,app-market-all-orders,app-market-resource-orders,app-dlg-resource-orders,app-market-order-details,app-inventory-section-header,app-decorations-base,app-decorations-items,app-decoration,app-decoration-pixelization,app-decoration-convertation-list,app-inventory-steam,app-inventory-resource-keys,app-inventory-resource-unlock,app-inventory-resource-pixels,app-inventory-transfer,app-inventory-success-buy,app-store-pixel,app-store-access-key,app-store-cpu-unlock,app-get-access,app-coupon,app-toast-taking-from-steam,app-toast-transfering-to-steam,app-toast-under-development',
  lesson: '[app-tutorial-content],.tutorial-content',
  modes: 'app-enter-base,enter-dice,section.__persist,section.__ptr,.__intro:has(> .__cup)',
  sim: 'app-simulation-mode,app-tutorial-steps,app-tutorial-alert,.game-lobby,.lobby-generic,.lobby-survival,.lobby-arena,.lobby-power',
  map: '.__room-name,.--ui > .__owner,.--ui > .__stats,.--ui > .__sign,app-world-map-base,app-world-preferences,app-world-tooltip,.world-map,scw-shards,scw-shards-item,scw-shards-item-x,scw-shards-access,.shards,.lobby-world,.dlg-world-activation,.dlg-world-respawn,.choose-map',
  room: '.room-message,.speed,section.room,.dlg-creep,.dlg-flag,.dlg-display-options',
  editor: '.editor-panel,.dlg-clone-branch',
  dialog: '.modal-footer,.modal-header,.dlg-name,app-dlg-alert,app-dlg-confirm,app-alert,app-confirm,.dlg-select,.modal-body.alert',
  tip: '.tooltip-inner,.mat-tooltip,.mat-option-text,.mat-mdc-option .mdc-list-item__primary-text'
};
const screenSelector = Object.values(screenScopes).join(',');
const excluded = 'app-seasons-post h3,app-seasons-post article,app-seasons-rating .__username,app-seasons-archive a span,app-nw-server-item .__name,app-power-creep ._name,._confirm.--save > div:first-child,'+
  '.message-item,.message-text,.message-author,.messages-index .message,.messages-respondent h1,.profile-title h1,'+
  '.account-auth-tokens__token-key,.account-auth-tokens__token-description,div.account-option .value,'+
  '[ng\\:click*="unlink"] .value,[app\\:click-animated*="GitHubRepo"] .value,app-transaction-user-at-room,'+
  'code,pre,script,style,[contenteditable],.ace_editor,.editor,.console-messages-list,'+
  '.console-message,.console-input,.memory-watch-value,.memory-segment-content,.memory-watch-editing .editor,'+
  '.branch-name,.controller-sign__text,.controller-sign__author,.__sign-author,.player-name,.username,'+
  '.room-decoration,[ng\\:if="Me()"][value],[ng-if="Me()"][value],.console-out,.console-in,.console-error,'+
  '.object-properties-id,.room-objects,.room-visual,.pixijs-renderer,[ng-bind-html*="message.text"],'+
  'a[href*="/profile/"]:not(header.navbar .navbar-profile .dropdown-menu a),a[href*="/user/"],.chat,.user-message';
const editorSlots = '.nav-tabs,[tab-heading-transclude],.tab-heading,.tabs-header,.tab-title,.tab-label,'+
  '.console-controls,.memory-controls,.memory-segment-controls,.memory-root-watch .memory-watch-expression,'+
  '.editing-controls,.branch-controls,.branch-active,.branch-note,.branches-list .note,.modules-list .header,'+
  '.module-item__binary,.add-new,.open-folder,.cpu-error,.binary-contents,.popup-desync-error,.dlg-clone-branch';
const roomControls = 'label,button,md-button,md\\:button,.md-button,.md-label,.aside-block-header,'+
  '.construction-note,.construct,.customize,.desc,.learn-more,.construction-available,.construction-not-available,'+
  '.room-controls,.room-message text,.history-no-data,.subscribe-error,'+
  '.history-info,.speed,.room-novice,.room-respawn,.room-disabled,.room-protected,.dlg-display-options,'+
  '.dlg-creep,.dlg-flag,.effects,.body-header,.invasion,.cursor,.room-decorations';
const attributes = ['title','placeholder','aria-label','uib-tooltip','data-uib-tooltip','mattooltip','alt'];
const normalizeSource = text => text.replace(/\s+/g,' ').trim();

function attachScreens(keys, translate) {
  const index = new Map(), originals = new WeakMap(), roots = new Map(), patterns = new Map();
  for (const [id,entry] of Object.entries(keys)) {
    const group = id.split('.')[0];
    if (!Object.hasOwn(screenScopes,group)) continue;
    const token = group + ':' + (entry.match || signature(entry.source));
    if (index.has(token)) throw Error('Duplicate screen phrase: '+id);
    index.set(token,id);
    const marker = entry.source.match(/\{(room|level|count|number|tick)\}/);
    if (marker) {
      const [before,after] = entry.source.split(marker[0]);
      if (entry.plural) continue;
      if (!patterns.has(group)) patterns.set(group,[]);
      patterns.get(group).push({id,before,after,marker:marker[0]});
    }
  }
  function lookup(group,text) {
    return index.get(group+':'+signature(text));
  }
  function allowed(el,group) {
    if (el.closest(excluded)) return false;
    if (group === 'social' && el.closest('app-seasons-post') && !el.matches('footer,.__author')) return false;
    if (group === 'account' && el.closest('.account-block.github .dropdown-menu,.account-block.github ui\\:drop-select')) return false;
    if (group === 'account' && el.matches('.account-block.github option,.account-block.github md-option')) return false;
    if (group === 'editor') return el.matches('a[role=tab],.nav-tabs a') ||
      (!!el.closest(editorSlots) && !el.closest('.module-item:not(.main) > span,.memory-watch-path,.memory-watch-expression input'));
    if (group === 'room') {
      if (el.matches('a:has(img),[ng-if*="Me()"][value],.controller-sign,.controller-sign__date') ||
          el.closest('[ng-repeat*="user in"],[ng-repeat*="player in"]')) return false;
      return !!el.closest(roomControls) || el.matches('.aside-block-content p,.aside-block-content > small,.aside-block-content > em,.aside-block-content > span,md-checkbox,.carry-resource,.body-header') ||
        (!!el.closest('.aside-block-content') && (el.querySelector(':scope > img.resource-type') ||
          /isPowerEnabled|decayTime|calcResources|isPublic/.test(el.getAttribute('ng:if') || el.getAttribute('ng-if') || '')));
    }
    if (group === 'map') {
      if (el.closest('.__owner') && el.matches('span') && el.parentElement.querySelector('img')) return false;
      if (el.matches('.__sign-text,.shard-name,.__shards') || el.closest('.__search-results,.player,.room-name,.shard-select')) return false;
    }
    if (group === 'sim' && el.closest('.lobby-world,td:not(:has(button))')) return false;
    return true;
  }
  function translateValue(node,field,group,el) {
    const value = field ? node.getAttribute(field) : node.data;
    if (!value || value.length > 4096) return;
    const memory = originals.get(node);
    const prev = memory?.get(field);
    if (!prev && !/[a-zA-Z]/.test(value)) return;
    const source = prev && prev.output === value ? prev.source : value;
    let raw = source.trim(), text = normalizeSource(raw);
    if (!text || text.includes('{{')) return;
    if (group === 'map' && !field && node.previousElementSibling?.matches('img.__badge')) return;
    if (group === 'room' && el.matches('.aside-block-header') && /\broom [WE]\d+[NS]\d+$/.test(text)) {
      raw=text=text.slice(text.lastIndexOf('room '));
    }
    if (group === 'map' && (el.matches('.__sign-text') || el.closest('.__sign-author'))) return;
    const tip = field === 'uib-tooltip' || field === 'title' || group === 'tip';
    let id = (tip && lookup('tip',text)) || lookup(group,text);
    if (group==='account' && el.matches('a[href*="/profile/"]') && id!=='account.viewProfile') return;
    if (!id && group === 'tip') {
      if (document.querySelector('app-world-map-base,app-world-preferences,.world-map')) id=lookup('map',text);
      if (!id && document.querySelector('section.room,.editor-panel')) id=lookup('room',text)||lookup('editor',text);
    }
    if (!id && group === 'map' && el.closest('.__stats')) id=lookup('room',text)||lookup('map',text.replace(/:$/,''));
    if (!id && group === 'dialog') {
      if (el.closest('.dlg-clone-branch')) id=lookup('editor',text);
      if (el.closest('.dlg-select')) id=lookup('account',text);
    }
    if (!id && group==='tip' && document.querySelector('section.account,.account-block,.game-overview')) id=lookup('account',text);
    let replacement;
    const orders = group==='trade' && text.match(/^(\d+) orders?$/);
    const players = group==='server' && /^players?$/.test(text) && el.previousElementSibling?.textContent.trim().replace(/[,\s]/g,'');
    if (orders) {
      const phrase=translate('trade.orders',raw,Number(orders[1]));
      replacement=phrase.replace('{count}',orders[1]);
    } else if (players && /^\d+$/.test(players)) {
      replacement=translate('server.playerForm',raw,Number(players));
    } else if (id) {
      replacement=translate(id,raw);
      if (group==='map' && text.endsWith(':') && !replacement.endsWith(':')) replacement+=':';
    } else if (patterns.has(group) && /\d/.test(text)) {
      for (const pattern of patterns.get(group)) {
        const {before,after,marker}=pattern;
        if (!text.startsWith(before) || !text.endsWith(after)) continue;
        const value=text.slice(before.length,text.length-after.length);
        const valid = marker==='{room}' ? /^[WE]\d+[NS]\d+$/ : /^~?[\d][\d., ]*$/;
        if (!valid.test(value)) continue;
        const translated=translate(pattern.id,raw);
        replacement=translated===raw ? raw : translated.replace(marker,()=>value);
        break;
      }
    }
    if (replacement===undefined) return;
    let output = source.replace(raw,()=>replacement);
    if (group==='lesson' && replacement!==raw) {
      if (/^[.,)]/.test(replacement)) output=output.trimStart();
      if (/^[.,]/.test(raw) && /^[\p{L}]/u.test(replacement) && !/^\s/.test(output)) output=' '+output;
    }
    if (output === value && prev?.output === value) return;
    const records = memory || new Map();
    records.set(field,{source,output});
    originals.set(node,records);
    if (output === value) return;
    if (field) node.setAttribute(field,output);
    else node.data=output;
  }
  function visit(node,group) {
    const el = node.nodeType === 3 ? node.parentElement : node;
    if (!el || el.nodeType !== 1) return;
    if (node.nodeType === 3) {
      if (!el.matches('textarea') && allowed(el,group)) translateValue(node,'',group,el);
      return;
    }
    if (el.closest(excluded)) return;
    for (const attr of attributes) if (el.hasAttribute(attr)) translateValue(el,attr,group,el);
  }
  function paint(node,group) {
    visit(node,group);
    if (node.nodeType !== 1) return;
    const walker=document.createTreeWalker(node,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
      acceptNode(n) {
        if (n.nodeType===1 && (n.matches(excluded) || n.matches(screenSelector))) return NodeFilter.FILTER_REJECT;
        if (n.nodeType===3 && !n.data.trim()) return NodeFilter.FILTER_SKIP;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n;
    while ((n=walker.nextNode())) visit(n,group);
  }
  function mount(el) {
    if (!el.isConnected || el.closest(excluded)) return;
    if (roots.has(el)) {
      paint(el,roots.get(el).group);
      return;
    }
    const group=Object.keys(screenScopes).find(key=>el.matches(screenScopes[key]));
    if (!group) return;
    const watcher=new MutationObserver(records=>{
      for (const record of records) {
        if (!record.target.isConnected) continue;
        const holder=record.target.nodeType===3 ? record.target.parentElement : record.target;
        if (holder?.closest(screenSelector)!==el) continue;
        if (group==='server' && holder.nextElementSibling?.matches('span')) {
          const label=holder.nextElementSibling.firstChild;
          if (label?.nodeType===3) visit(label,group);
        }
        if (record.type==='childList') {
          for (const added of record.addedNodes) {
            if (added.isConnected && !added.matches?.(screenSelector)) paint(added,group);
          }
        } else visit(record.target,group);
      }
    });
    roots.set(el,{watcher,group});
    paint(el,group);
    watcher.observe(el,{childList:true,subtree:true,characterData:true,attributeFilter:attributes});
  }
  function discover(node) {
    if (node.nodeType!==1) return;
    if (node.matches(screenSelector)) mount(node);
    if (node.matches('.__cup') && node.parentElement?.matches('.__intro')) mount(node.parentElement);
    node.querySelectorAll(screenSelector).forEach(mount);
  }
  discover(document.documentElement);
  // Only watch mount points here. Text changes are handled inside their own scope.
  const mounts=new MutationObserver(records=>{
    for (const r of records) {
      for (const n of r.addedNodes) if (n.nodeType===1 && n.isConnected && !n.closest(excluded)) discover(n);
    }
    for (const [el,{watcher}] of roots) if (!el.isConnected) { watcher.disconnect(); roots.delete(el); }
  });
  mounts.observe(document.documentElement,{childList:true,subtree:true});
  return {
    refresh(){ for (const [el,{group}] of roots) paint(el,group); },
    close(){ mounts.disconnect(); this.refresh(); for (const {watcher} of roots.values()) watcher.disconnect(); roots.clear(); }
  };
}
