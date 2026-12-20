/* Distance transform adapted from ol тайпер; click-local contour detection. */
globalThis.BubbleDetector = {
  computeDistanceTransform(mask, w, h) {
    const INF = 999999;
    const dist = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      dist[i] = mask[i] ? INF : 0;
    }

    // Прохід 1: Зверху-зліва вниз-вправо
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (dist[idx] > 0) {
          let d = dist[idx];
          if (x > 0) d = Math.min(d, dist[idx - 1] + 1);
          if (y > 0) d = Math.min(d, dist[idx - w] + 1);
          if (x > 0 && y > 0) d = Math.min(d, dist[idx - w - 1] + 1.414);
          if (x < w - 1 && y > 0) d = Math.min(d, dist[idx - w + 1] + 1.414);
          dist[idx] = d;
        }
      }
    }

    // Прохід 2: Знизу-справа вгору-вліво
    for (let y = h - 1; y >= 0; y--) {
      for (let x = w - 1; x >= 0; x--) {
        const idx = y * w + x;
        if (dist[idx] > 0) {
          let d = dist[idx];
          if (x < w - 1) d = Math.min(d, dist[idx + 1] + 1);
          if (y < h - 1) d = Math.min(d, dist[idx + w] + 1);
          if (x < w - 1 && y < h - 1) d = Math.min(d, dist[idx + w + 1] + 1.414);
          if (x > 0 && y < h - 1) d = Math.min(d, dist[idx + w - 1] + 1.414);
          dist[idx] = d;
        }
      }
    }

    return dist;
  },


};
Object.assign(globalThis.BubbleDetector, {
  detect(page, x, y, neighbors = []) {
    if (!page?.cleanImg || x < 0 || y < 0 || x >= page.width || y >= page.height) return null;
    const scale = page.width < 1050 ? 1 : 0.5;
    const radius = Math.max(420, Math.min(1024, page.width*.8));
    const scans = [page, ...neighbors.filter(scan => scan.cleanImg?.width)];
    const local = scans.map(scan => ({
      scan,
      x: (scan.xOffset || 0) - (page.xOffset || 0),
      y: (scan.yOffset || 0) - (page.yOffset || 0)
    }));
    const ox = Math.max(Math.floor((x - radius)*scale)/scale, Math.floor(Math.min(...local.map(scan => scan.x))));
    const oy = Math.max(Math.floor((y - radius)*scale)/scale, Math.min(...local.map(scan => scan.y)));
    const rightEdge = Math.max(...local.map(({scan, x}) => x + scan.width));
    const bottomEdge = Math.max(...local.map(({scan, y}) => y + scan.height));
    const w = Math.ceil(Math.min(rightEdge - ox, 2 * radius) * scale);
    const h = Math.ceil(Math.min(bottomEdge - oy, 2 * radius) * scale);
    const canvas = typeof document === 'undefined' ? new OffscreenCanvas(w,h) : document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    // Fill outside the scans with a barrier. Draw clipped windows in scan order
    // so a contour can continue across a page boundary.
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    for (const {scan, x, y} of local.sort((a, b) => a.y - b.y)) {
      const top = Math.round((y - oy) * scale);
      const bottom = Math.round((y + scan.height - oy) * scale);
      ctx.drawImage(scan.cleanImg, (x - ox) * scale, top, scan.width * scale, bottom - top);
    }
    const data = ctx.getImageData(0, 0, w, h).data;
    let seed = Math.floor((y - oy) * scale) * w + Math.floor((x - ox) * scale);
    const brightness = i => Math.min(data[i*4], data[i*4+1], data[i*4+2]);
    // A speck or an antialiased edge can lie directly under the cursor.
    if (brightness(seed) < 150) {
      let best = Infinity, candidate = seed;
      for (let dy=-5; dy<=5; dy++) for (let dx=-5; dx<=5; dx++) {
        const i = seed + dy*w + dx;
        const distance = dx*dx + dy*dy;
        if (seed%w+dx >= 0 && seed%w+dx < w && distance < best && brightness(i)>205) {
          candidate = i;
          best = distance;
        }
      }
      seed = candidate;
    }
    let peakLight = brightness(seed);
    for(let i=-6;i<=6;i++) for(let j=-6;j<=6;j++) {
      const v = brightness(seed+i*w+j);
      if (v>peakLight) peakLight=v;
    }
    const threshold = peakLight >= 246 ? 235 : Math.max(130,peakLight-27);
    const blocked = new Uint8Array(w * h);
    for (let i = 0, pixel = 0; i < blocked.length; i++, pixel += 4) {
      blocked[i] = data[pixel + 3] <= 240 || brightness(i) < threshold;
    }

    if (blocked[seed]) {
      let closest=81;
      for(let i=-8;i<=8;i++) for(let j=-8;j<=8;j++) {
        const k=Math.floor((y-oy)*scale)*w+Math.floor((x-ox)*scale)+i*w+j;
        if(blocked[k]===0 && i*i+j*j<closest) {seed=k;closest=i*i+j*j;}
      }
      if(blocked[seed]) return null;
    }

    // A real page edge can close a cropped bubble. Never close an arbitrary
    // analysis-window edge or both sides of a page-wide white background.
    const edges = [
      ox === Math.min(...local.map(s=>s.x)),
      ox + w/scale >= rightEdge,
      oy === Math.min(...local.map(s=>s.y)),
      oy + h/scale >= bottomEdge
    ];

    for (const barrierRadius of [0, 1, 3, 6, 10]) {
      const region = this.detectAtThreshold(blocked, w, h, seed, barrierRadius, edges);
      if (!region) continue;
      const { left, right, top, rows } = region;
      return {
        pageId: page.id, x: ox + left / scale, y: oy + top / scale,
        w: (right + 1 - left) / scale, h: rows.length / scale,
        contour: { step: 1 / scale, rows: rows.map(([l, r]) => [(l - left) / scale, (r + 1 - left) / scale]) },
        detected: true
      };
    }
    return null;
  },
  detectAtThreshold(blocked, w, h, seed, barrierRadius, edges = []) {
    if (barrierRadius) {
      const horizontal=new Uint8Array(w*h), vertical=new Uint8Array(w*h), r=barrierRadius;
      for(let y=0;y<h;y++) {
        let sum=0;
        for(let x=0;x<w+r;x++) {
          if(x<w)sum+=blocked[y*w+x];
          if(x>2*r)sum-=blocked[y*w+x-2*r-1];
          if(x>=r)horizontal[y*w+x-r]=Number(sum>0);
        }
      }
      for(let x=0;x<w;x++) {
        let sum=0;
        for(let y=0;y<h+r;y++) {
          if(y<h)sum+=horizontal[y*w+x];
          if(y>2*r)sum-=horizontal[(y-2*r-1)*w+x];
          if(y>=r)vertical[(y-r)*w+x]=Number(sum>0);
        }
      }
      blocked=vertical;
    }
    const bright=i=>!blocked[i];
    if (!bright(seed)) return null;
    const mask=new Uint8Array(w*h), queue=new Int32Array(w*h); let head=0,tail=1;queue[0]=seed;mask[seed]=1;
    let touched = 0;
    while(head<tail) {
      const i=queue[head++], px=i%w,py=Math.floor(i/w);
      if (px===0 || py===0 || px===w-1 || py===h-1) {
        const edge = px===0 ? 0 : px===w-1 ? 1 : py===0 ? 2 : 3;
        if (!edges[edge] || (touched && touched !== edge+1)) return null;
        touched = edge+1;
      }
      if (px && !mask[i-1] && bright(i-1)) { mask[i-1]=1; queue[tail++]=i-1; }
      if (px+1<w && !mask[i+1] && bright(i+1)) { mask[i+1]=1; queue[tail++]=i+1; }
      if (py && !mask[i-w] && bright(i-w)) { mask[i-w]=1; queue[tail++]=i-w; }
      if (py+1<h && !mask[i+w] && bright(i+w)) { mask[i+w]=1; queue[tail++]=i+w; }
    }
    if(tail<80 || (touched && tail>w*h*.2)) return null;
    const component = this.singleLobe(queue, tail, w, h);
    if (component || touched) return component;
    // Only transform the connected component's bounding box.
    let x0=w,x1=0,y0=h,y1=0;
    for(let k=0;k<tail;k++){
      const x=queue[k]%w,y=Math.floor(queue[k]/w);
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    const stride=x1-x0+3, height=y1-y0+3;
    const small=new Uint8Array(stride*height);
    for(let y=y0;y<=y1;y++) small.set(mask.subarray(y*w+x0,y*w+x1+1),(y-y0+1)*stride+1);
    const dist=this.computeDistanceTransform(small,stride,height);
    const distance=i=>dist[(Math.floor(i/w)-y0+1)*stride+i%w-x0+1]||0;
    // Pick a stable centre per connected region. Separate broad lobes
    // by the narrow saddle between them before selecting the nearest one.
    let peak=seed;
    for(let i=0;i<tail;i++) if(distance(queue[i])>distance(peak)) peak=queue[i];
    const radius=distance(peak);
    const centres=[];
    const cutoff=Math.max(6,radius*.58);
    for(let i=0;i<tail;i++) {
      const p=queue[i],d=distance(p);
      if(d<cutoff) continue;
      const x=p%w,y=Math.floor(p/w);
      if(d<distance(p-1)||d<distance(p+1)||d<distance(p-w)||d<distance(p+w)) continue;
      const near=centres.find(q=>(q.x-x)**2+(q.y-y)**2<radius*radius);
      if(!near) centres.push({x,y,p,d});
      else if(near.d<d) Object.assign(near,{x,y,p,d});
      if(centres.length>16) break;
    }
    const score=q=>Math.hypot(q.x-seed%w,q.y-Math.floor(seed/w))/q.d;
    if(centres.length) peak=centres.reduce((a,b)=>score(a)<score(b)?a:b).p;
    const cx=peak%w,cy=Math.floor(peak/w),r=distance(peak); if(r<6) return null;
    const ray=(dx,dy)=>{let n=0;while(n<r*2.2&&mask[(cy+dy*n)*w+cx+dx*n]) n++;return n;};
    const rx=Math.min(ray(-1,0),ray(1,0)),ry=Math.min(ray(0,-1),ray(0,1));
    const left=Math.max(1,Math.ceil(cx-rx+1)),right=Math.min(w-2,Math.floor(cx+rx-1));
    const top=Math.max(1,Math.ceil(cy-ry+1)),bottom=Math.min(h-2,Math.floor(cy+ry-1));
    const rows=[];
    for(let py=top;py<=bottom;py++) {
      let l=cx,rr=cx;
      if(!mask[py*w+cx]) {rows.push([left,left]);continue;}
      while(l>left&&mask[py*w+l-1]) l--;
      while(rr<right&&mask[py*w+rr+1]) rr++;
      rows.push([l,rr]);
    }
    return right > left && rows.length ? { left, right, top, rows } : null;
  },

  singleLobe(queue, length, w, h) {
    const rowCounts = new Uint32Array(h);
    const columnCounts = new Uint32Array(w);
    const starts = new Int32Array(h).fill(w);
    const ends = new Int32Array(h);
    let left = w;
    let right = 0;
    let top = h;
    let bottom = 0;
    for (let i = 0; i < length; i++) {
      const x = queue[i] % w;
      const y = Math.floor(queue[i] / w);
      rowCounts[y]++;
      columnCounts[x]++;
      starts[y] = Math.min(starts[y], x);
      ends[y] = Math.max(ends[y], x);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    if (Math.min(right - left, bottom - top) < 12) return null;
    // A dip between two wide sections often marks the join between two bubbles.
    const hasNeck = (counts, start, end) => {
      let peak = 0;
      let valley = Infinity;
      for (let i = start; i <= end; i++) {
        const width = counts[i];
        if (Math.min(peak, width) > Math.max(12, valley * 1.65)) return true;
        valley = width >= peak ? width : Math.min(valley, width);
        peak = Math.max(peak, width);
      }
      return false;
    };
    // Exclude narrow tails before measuring the usable text area.
    const minRow = Math.max(2, (right-left)*.08);
    while (top < bottom && rowCounts[top] < minRow) top++;
    while (bottom > top && rowCounts[bottom] < minRow) bottom--;
    if (bottom-top < 10) return null;
    const density = length/((right-left+1)*(bottom-top+1));
    if (density < .66 && (hasNeck(rowCounts, top, bottom) || hasNeck(columnCounts, left, right))) return null;
    const rows = [];
    for (let y = top; y <= bottom; y++) {
      if (ends[y] - starts[y] + 1 - rowCounts[y] > Math.max(6,rowCounts[y]*.16)) return null;
      rows.push([starts[y], ends[y]]);
    }
    left = Math.min(...rows.map(row => row[0]));
    right = Math.max(...rows.map(row => row[1]));
    return { left, right, top, rows };
  }
});
