Object.assign(CanvasStrip,{
  analyze(page,x,y,auto=false) {
    const i=AppState.pages.indexOf(page);
    const scans=[page];
    if(!auto) {
      if(y<1024 && i>0) scans.push(AppState.pages[i-1]);
      if(y>page.height-1024 && AppState.pages[i+1]) scans.push(AppState.pages[i+1]);
    }
    return new Promise((resolve,reject)=>{
      const worker=new Worker('js/detectWorker.js');
      worker.onmessage=({data})=>{
        worker.terminate();
        if(data.error) reject(new Error(data.error));
        else resolve(data.result);
      };
      worker.onerror=e=>{worker.terminate();reject(new Error(e.message));};
      worker.postMessage({x,y,auto,scans:scans.map(({id,width,height,xOffset,yOffset,cleanBlob,origBlob})=>
        ({id,width,height,xOffset,yOffset,cleanBlob,origBlob}))});
    });
  },

  async recognizeChapter() {
    const scans=AppState.pages.filter(p=>p.origBlob);
    if(!scans.length) return AppDialogs.alert('Спочатку додайте оригінали для порівняння з кліном.');
    if(this.recognizing) return;
    this.recognizing=true;
    const results=[];
    try {
      for(const [i,page] of scans.entries()) {
        this.activity('Пошук баблів · '+(i+1)+' / '+scans.length);
        for(const box of await this.analyze(page,0,0,true)) results.push(box);
        if(!AppState.pages.includes(page)) return;
      }
      let added=0;
      for(const b of results) {
        if(AppState.items.some(a=>a.pageId===b.pageId && a.type==='bubble' &&
          Math.abs(a.x+a.w/2-b.x-b.w/2)<(a.w+b.w)*.28 &&
          Math.abs(a.y+a.h/2-b.y-b.h/2)<(a.h+b.h)*.28)) continue;
        if(!added++) AppState.saveSnapshot();
        AppState.items.push(Object.assign(this.createDefaultItem('bubble',b.pageId,b.x,b.y,b.w,b.h),b));
      }
      if(added) {this.markProjectChanged();this.requestRender();}
      this.activity('Додано баблів · '+added+' · Ctrl+Z для скасування',true);
    } catch(error) {this.activity('Помилка розпізнавання · '+error.message,true);}
    finally {this.recognizing=false;}
  }
});
