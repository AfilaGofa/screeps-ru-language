// Narrow ZIP32 reader/writer for the pinned Steam build. Never extract paths.
function archiveTools(spec) {
  const z = require('node:zlib');
  const hash = () => require('node:crypto').createHash('sha256');
  const sha = bytes => hash().update(bytes).digest('hex');
  const normalized = bytes => sha(bytes.toString('utf8').replace(/\r\n/g,'\n'));
  const index = 'index.html', js = 'screeps-ru-language/bootstrap.js', css = 'screeps-ru-language/menu.css';
  const hook = '<link rel="stylesheet" href="screeps-ru-language/menu.css"><script src="screeps-ru-language/bootstrap.js"></script>';
  function check(ok) { if (!ok) throw Error('ZIP'); }

  // Keep the 2293 unrelated records byte-for-byte, except relocated offsets.
  function inspect(b) {
    const end=b.length-22;
    check(b.readUInt32LE(end)===0x06054b50 && !b.readUInt32LE(end+4) && !b.readUInt16LE(end+20));
    const count=b.readUInt16LE(end+10), start=b.readUInt32LE(end+16);
    check((count===2294 || count===2296) && b.readUInt16LE(end+8)===count && start+b.readUInt32LE(end+12)===end);
    const rawHash=hash(), dirHash=hash(), entries=[], own=new Map();
    let i=start, offset=0;
    for(let n=0;n<count;n++){
      check(b.readUInt32LE(i)===0x02014b50 && b.readUInt32LE(i+42)===offset);
      const len=b.readUInt16LE(i+28), next=i+46+len+b.readUInt16LE(i+30)+b.readUInt16LE(i+32);
      const name=b.toString('utf8',i+46,i+46+len);
      const header=Buffer.from(b.subarray(i,next));
      const data=offset+30+len+b.readUInt16LE(offset+28);
      const limit=data+b.readUInt32LE(i+20);
      check(next<=end && limit<=start && b.readUInt32LE(offset)===0x04034b50);
      const local=b.subarray(offset,limit);
      header.writeUInt32LE(0,42);
      if(name===index || name===js || name===css){
        check(!own.has(name) && header.subarray(8,30).equals(local.subarray(6,28)));
        check(header.subarray(46,46+len).equals(local.subarray(30,30+len)));
        check(next===i+46+len && data===offset+30+len && !header.readUInt16LE(8));
        const method=header.readUInt16LE(10), compressed=b.subarray(data,limit);
        check(method===0 || method===8);
        const info=method===8 ? z.inflateRawSync(compressed,{maxOutputLength:2097152,info:true}) : null;
        if(info) check(info.engine.bytesWritten===compressed.length);
        const value=info ? info.buffer : compressed;
        check(value.length===header.readUInt32LE(24) && z.crc32(value)===header.readUInt32LE(16));
        own.set(name,value);
      }else{
        rawHash.update(local); dirHash.update(header);
        entries.push({local,header});
      }
      offset=limit; i=next;
    }
    check(i===end && offset===start && entries.length===2293 && own.has(index));
    const raw=rawHash.digest('hex'), dir=dirHash.digest('hex');
    check(spec.layouts.some(pair=>pair[0]===raw && pair[1]===dir));
    const managed=own.size===3;
    let html=own.get(index).toString('utf8'), version=null;
    if(managed){
      check(html.includes(hook+'</body>'));
      html=html.replace(hook+'</body>','</body>');
      const a=normalized(own.get(js)), c=normalized(own.get(css));
      version=spec.versions.find(v=>v.js===a && v.css===c);
      check(version);
    }
    check(sha(html)===spec.index && Buffer.from(managed?html.replace('</body>',hook+'</body>'):html).equals(own.get(index)));
    return {entries,html,version};
  }

  function record(name,value){
    const data=Buffer.from(value), key=Buffer.from(name);
    const local=Buffer.alloc(30+key.length), header=Buffer.alloc(46+key.length);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20,4);
    local.writeUInt16LE(33,12); // fixed DOS date for deterministic output
    local.writeUInt32LE(z.crc32(data),14);
    local.writeUInt32LE(data.length,18);
    local.writeUInt32LE(data.length,22);
    local.writeUInt16LE(key.length,26);
    key.copy(local,30);
    header.writeUInt32LE(0x02014b50);
    header.writeUInt16LE(20,4);
    local.copy(header,6,4,30);
    key.copy(header,46);
    return {local:Buffer.concat([local,data]),header};
  }
  function assemble(source, pack){
    const entries=source.entries.slice();
    const html=pack ? source.html.replace('</body>',hook+'</body>') : source.html;
    entries.push(record(index,html));
    if(pack) entries.push(record(js,pack.js),record(css,pack.css));
    let offset=0, size=0;
    const files=[], headers=[];
    for(const entry of entries){
      const h=Buffer.from(entry.header);
      h.writeUInt32LE(offset,42);
      headers.push(h); files.push(entry.local);
      offset+=entry.local.length; size+=h.length;
    }
    const end=Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50);
    end.writeUInt16LE(entries.length,8);
    end.writeUInt16LE(entries.length,10);
    end.writeUInt32LE(size,12);
    end.writeUInt32LE(offset,16);
    return Buffer.concat([...files,...headers,end]);
  }
  return {sha,normalized,inspect,assemble};
}
module.exports=archiveTools;
