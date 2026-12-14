import { rng } from "../../../press/pen.js";
import { clamp, dot, smooth, sub, unit } from "../../spatial-particle-prototype/src/math.js";
import { locate } from "./trajectories.js";

const bins = 120;
const bell = (x, center, width) => Math.exp(-((x-center)**2)/(width*width));
const style = {
  guide: [1.38,1.00], transit:[1.05,.89], shoulder:[1.18,.90],
  return:[.94,.82], "return-sweep":[.80,.77], "after-opening":[.63,.70], release:[.76,.74], fragment:[.36,.62]
};

function distribution(path) {
  const rngForPath = rng("density-field:"+path.id);
  const phase = rngForPath.range(0,6.28), notch = rngForPath.range(.42,.78);
  const release = ["release","fragment","after-opening"].includes(path.kind);
  const opening = path.audit.openings[0]?.distance / path.total || .55;
  const cumulative = [0], strengths = [];
  for (let i=0;i<bins;i++) {
    const u = (i+.5)/bins;
    const at = t=>locate(path,clamp(t)*path.total);
    const p = at(u), a = unit(sub(p,at(u-.017))), b = unit(sub(at(u+.017),p));
    const turn = clamp((1-dot(a,b))*16);
    const gather = path.stream === 0 ? .65*bell(u,.21,.12)+.90*bell(u,opening,.085)+.47*bell(u,.74,.105)
      : 1.10*bell(u,.29,.15)+.46*bell(u,.60,.17);
    const pocket = .31 + .69 * (1-.79*bell(u,notch,.034));
    const waves = .81 + .19 * Math.cos(u*34+phase);
    const tail = 1 - (release ? .94 : .66)*smooth(.66,1,u);
    const inlet = .22 + .78*smooth(0,.10,u);
    const breakup = release && u>.47 ? .28 + .72 * (Math.sin(u*74+phase)>.09) : 1;
    const strength = clamp(.22+gather*.33+turn*.34);
    const weight = (.28+gather+1.7*turn)*pocket*waves*tail*inlet*breakup;
    strengths.push(strength);
    cumulative.push(cumulative[i]+weight);
  }
  return { path, cumulative,strengths, mass:cumulative.at(-1)/bins*path.total*style[path.kind][0]*path.importance * (path.stream === 1 ? 1.43 : 1) };
}

export function makeSampler(flow) {
  const fields = flow.paths.map(distribution);
  const mass = fields.reduce((n,field)=>n+field.mass,0);
  return (total,seed) => {
    let assigned = 0, proportion = 0;
    return fields.flatMap(({path,cumulative,strengths,mass:pathMass})=>{
      const previous = assigned;
      proportion += pathMass/mass;
      assigned = Math.round(proportion*total);
      const count = assigned-previous;
      const random = rng("flow-dots:"+seed+":"+path.id), points = [];
      for (let i=0,j=0;i<count;i++) {
        const sample = (i+random.range(.025,.975))/count*cumulative.at(-1);
        while (cumulative[j+1]<sample) j++;
        const local = (sample-cumulative[j])/(cumulative[j+1]-cumulative[j]);
        const s = (j+local)/bins, strength = strengths[j];
        const glint = random.chance(.016+.15*strength);
        points.push({path,s,glint,
          intensity:clamp(.46 + strength*.27 + random.range(0,.20) + (glint ? .14 : 0)),
          size:glint?random.range(2.04,3.40):random.range(.92,1.96),
          alpha:style[path.kind][1]*(.40+.55*strength)*random.range(.64,1),
          speed:random.range(.82,1.16)});
      }
      return points;
    });
  };
}

export function streamPoints(agents, seconds = 0) {
  const points = new Float32Array(agents.length*10);
  agents.forEach((agent,i)=>{
    const {path,s,speed,glint}=agent;
    const t = (s+seconds*path.speed*speed/path.total)%1;
    const p = locate(path,t*path.total);
    const release = ["release","fragment","after-opening"].includes(path.kind);
    const edge = smooth(0,.045,t)*(1-smooth(release ? .65 : .87,1,t));
    const flicker = .83+.17*Math.cos(32*t+2*speed);
    points.set([...p,-.49,.68,.50,agent.size,agent.intensity,
      clamp(agent.alpha*edge*flicker*(glint?1.48:1.12)),24+path.stream],i*10);
  });
  return points;
}

export function densityStats(agents, flow) {
  return flow.families.map(group=>{
    const selected = agents.filter(a=>a.path.stream===group.id);
    const longitudinal = Array(10).fill(0), kinds = {};
    for (const {path,s} of selected) {
      longitudinal[Math.floor(s*10)]++;
      kinds[path.kind] = (kinds[path.kind]??0)+1;
    }
    return {family:group.name,paths:group.paths.length,particles:selected.length,countsByPathDecile:longitudinal,
      countsByKind:kinds, highlights:selected.filter(a=>a.glint).length};
  });
}
