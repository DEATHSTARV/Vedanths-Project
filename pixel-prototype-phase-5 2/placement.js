import { noise2D } from "../../press/pen.js";

export function createPlacement(seed,aspect){
  const noise=noise2D("phase5:surface:"+seed);
  const marks={x:0,y:0,size:0,grain:0,patch:0};
  return function place(x,y,side,phase){
    const w=900,h=w/aspect;
    const stretch=noise(x*11+23,y*13+49);
    const grain=noise(x*w*.17+17,y*h*.17+73);
    // Locally related sizes and offsets give tiles something to sit against.
    // Independent patches drift in and out of register; no global tile grid.
    const step=stretch<.40?6.4:stretch<.62?8.2:10.3;
    const displaceX=(noise(x*17+12,y*19+43)-.5)*23;
    const displaceY=(noise(x*18+31,y*15+88)-.5)*22;
    const px=x*w,py=y*h;
    const seating=side>=10?.15:.56;
    const targetX=Math.round((px+displaceX)/step)*step-displaceX;
    const targetY=Math.round((py+displaceY)/step)*step-displaceY;
    marks.x=(px+(targetX-px)*seating+Math.cos(phase)*.62)/w;
    marks.y=(py+(targetY-py)*seating+Math.sin(phase)*.62)/h;
    marks.size=side>=10?side*(.86+grain*.24):Math.min(9.95,Math.max(4.05,step*(.72+grain*.19)+(side-step)*.28));
    marks.grain=grain;
    marks.patch=stretch;
    return marks;
  };
}
