// Google Docs writes direct formatting as WordprocessingML run properties.
async function readDocx(file) {
  const zip=await EditorFiles.loadZip();
  const data=zip.unzipSync(new Uint8Array(await file.arrayBuffer()),{
    filter:entry=>entry.name==='word/document.xml'
  })['word/document.xml'];
  if(!data) throw new Error('Відсутній текст DOCX');
  const doc=new DOMParser().parseFromString(new TextDecoder().decode(data),'application/xml');
  if(doc.querySelector('parsererror')) throw new Error('Пошкоджений документ');
  const lines=[];
  for(const p of doc.getElementsByTagNameNS('*','p')) {
    let text='',mark='';
    const flush=()=>{
      const line=text.trim();
      if(line) lines.push(/^[#/]/.test(line) ? line : mark+line+mark);
      text=mark='';
    };
    for(const run of p.getElementsByTagNameNS('*','r')) {
      const has=name=>{
        const prop=run.getElementsByTagNameNS('*',name)[0];
        return prop && !['none','off','false','0'].includes(prop.getAttribute('w:val'));
      };
      const format=has('u')?'__':has('b')?'**':has('i')?'*':'';
      for(const node of run.children) {
        if(node.localName==='br'||node.localName==='cr') flush();
        if(node.localName==='tab') text+=' ';
        if(node.localName==='t') {
          text+=node.textContent;
          if(node.textContent.trim() && (format==='__'||!mark)) mark=format;
        }
      }
    }
    flush();
  }
  if(!lines.length) throw new Error('Немає абзаців');
  return lines.join('\n');
}
