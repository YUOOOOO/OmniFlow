export interface CardRect { x:number; y:number; width:number; height:number }
export function cardsOverlap(a:CardRect,b:CardRect,gap=24) {
  return a.x < b.x+b.width+gap && a.x+a.width+gap > b.x && a.y < b.y+b.height+gap && a.y+a.height+gap > b.y
}
/** Nearest available candidate next to existing edges; all coordinates are in canvas units. */
export function placeCard(preferred:CardRect,occupied:readonly CardRect[],gap=24):CardRect {
  const obstacles=occupied.filter(r=>[r.x,r.y,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0)
  const free=(r:CardRect)=>!obstacles.some(b=>cardsOverlap(r,b,gap))
  if(free(preferred))return {...preferred}
  const xs=new Set([preferred.x]),ys=new Set([preferred.y])
  for(const r of obstacles){xs.add(r.x+r.width+gap);xs.add(r.x-preferred.width-gap);ys.add(r.y+r.height+gap);ys.add(r.y-preferred.height-gap)}
  let best:CardRect|undefined,bestDistance=Infinity
  for(const x of xs)for(const y of ys){const distance=(x-preferred.x)**2+(y-preferred.y)**2;if(distance>=bestDistance)continue;const candidate={...preferred,x,y};if(free(candidate)){best=candidate;bestDistance=distance}}
  return best || {...preferred,x:Math.max(preferred.x,...obstacles.map(r=>r.x+r.width))+gap}
}
