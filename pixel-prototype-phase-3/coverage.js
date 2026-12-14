// In design-pixel units, integrate the part of each square that covers each
// budget cell. Positions are never snapped to these cells.
export function createCoverage(aspect){
  const width=900,height=width/aspect,unit=5;
  const cols=Math.ceil(width/unit),rows=Math.ceil(height/unit);
  const load=new Float32Array(cols*rows);
  function accept(x,y,side,opacity){
    const x0=Math.max(0,(x*width-side*.5)/unit), x1=Math.min(cols,(x*width+side*.5)/unit);
    const y0=Math.max(0,(y*height-side*.5)/unit), y1=Math.min(rows,(y*height+side*.5)/unit);
    const left=Math.floor(x0),right=Math.ceil(x1),bottom=Math.floor(y0),top=Math.ceil(y1);
    let surface=0, covered=0, crowded=0;
    for(let row=bottom;row<top;row++) for(let col=left;col<right;col++){
      const area=(Math.min(x1,col+1)-Math.max(x0,col))*(Math.min(y1,row+1)-Math.max(y0,row));
      const used=load[row*cols+col];
      surface+=area;
      covered+=used*area;
      if(used+area*opacity>.95) crowded+=area;
    }
    const average=covered/Math.max(surface,1e-5);
    if(average+opacity*.68>.83 || crowded>surface*.24) return 0;
    const visible=opacity*Math.max(.39,1-average*.69);
    for(let row=bottom;row<top;row++) for(let col=left;col<right;col++){
      const area=(Math.min(x1,col+1)-Math.max(x0,col))*(Math.min(y1,row+1)-Math.max(y0,row));
      load[row*cols+col]+=visible*area;
    }
    return visible;
  }
  return {reset:()=>load.fill(0),accept};
}
