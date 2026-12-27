// Extracted unchanged from the approved Aster Chat edition. Used by
// scripts/release/build_assets.py to render src/assets/familiars.
// Coordinates are measured on 300px square portraits. Each eye records its
// centre, half-width, lid heights, lash angle and horizontal iris offset.
// Masks deliberately have landmarks only for the eye that is actually visible.
const portraitRigs = {
  vesper: [
    {eyes:[[127,138,14,9,8,13,1],[177,137,14,9,8,-15,-1]],mouth:[139,172,166,171]},
    {eyes:[[134,125,13,7,6,16,1],[185,126,13,7,6,-17,-1]],mouth:[148,167,174,168]},
    {eyes:[[129,118,14,7,7,6,0],[176,115,15,7,7,-9,1]],mouth:[144,152,165,151]}
  ],
  cinder: [
    {eyes:[[189,75,11,4,4,13,0]],snout:[213,121,240,117]},
    {eyes:[[193,79,12,4,4,16,0]],snout:[200,117,248,124]},
    {eyes:[[146,69,12,5,4,0,0],[185,75,10,5,4,12,0]],mouth:[148,103,181,105]}
  ],
  orison: [
    {eyes:[[136,81,13,7,7,15,1],[192,81,13,7,7,-16,0]],mouth:[143,130,184,133]},
    {eyes:[[184,73,15,6,6,13,1],[229,78,6,4,4,22,0]],mouth:[197,115,225,116]},
    {eyes:[[159,78,14,6,6,12,0],[203,88,12,5,6,13,1]],mouth:[166,111,190,117]}
  ],
  mirren: [
    {eyes:[[139,98,13,6,5,4,1]],mouth:[153,135,179,135]},
    {eyes:[[162,103,16,7,6,8,1],[213,98,12,6,5,-31,0]],mouth:[178,137,205,133]},
    {eyes:[[123,89,14,6,5,-19,0],[172,73,16,6,5,-10,1]],mouth:[139,118,170,107]}
  ],
  lyra: [
    {eyes:[[178,105,16,12,11,1,1]],snout:[195,119,215,115]},
    {eyes:[[174,47,13,9,9,1,0]],snout:[187,64,209,73]},
    {eyes:[[161,76,14,6,5,10,1],[203,88,11,5,5,15,-1]],mouth:[166,107,191,114]}
  ],
  argus: [
    {eyes:[[188,104,16,11,11,26,1]],snout:[194,127,225,135]},
    {eyes:[[194,56,11,6,6,16,0]],snout:[196,82,231,91]},
    {eyes:[[173,61,13,5,5,15,1],[209,74,9,5,5,22,-1]],mouth:[176,98,202,105]}
  ]
};
function portraitRigForURL(url) {
  if(typeof familiarArt==='undefined')return null;
  for(const [name,forms] of Object.entries(familiarArt)){
    const index=['pic','moderate','full'].findIndex(key=>forms[key]===url);
    if(index!==-1)return portraitRigs[name]?.[index]||null;
  }
  return null;
}
function portraitSurface(size){
  const surface=document.createElement('canvas');surface.width=surface.height=size;
  return surface;
}
function portraitPixel(source,out,index,x,y){
  // Bilinear sampling retains painted lash lines on a slow blink.
  const x0=Math.floor(x),y0=Math.floor(y),px=x-x0,py=y-y0;
  const a=(y0*300+x0)*4,b=a+4,c=a+1200,d=c+4;
  for(let ch=0;ch<3;ch++){
    const upper=source[a+ch]+(source[b+ch]-source[a+ch])*px;
    const lower=source[c+ch]+(source[d+ch]-source[c+ch])*px;
    out[index+ch]=upper+(lower-upper)*py;
  }
}
function portraitEye(context,source,metrics){
  const [cx,cy,w,up,down,degrees,iris]=metrics;
  const angle=degrees*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
  const radius=Math.ceil(w+up+4),left=Math.floor(cx-radius),top=Math.floor(cy-radius);
  const patch=context.getImageData(left,top,radius*2,radius*2);
  const original=patch.data.slice(),points=[];
  for(let y=0;y<patch.height;y++)for(let x=0;x<patch.width;x++){
    const dx=left+x-cx,dy=top+y-cy,u=dx*cos+dy*sin,v=-dx*sin+dy*cos;
    if(Math.abs(u)>=w)continue;
    const rim=Math.sqrt(1-(u/w)**2),upper=-up*rim,lower=down*rim;
    const pad=Math.max(up,down)*.9+1,roof=upper-pad,floor=lower+pad;
    if(v<roof||v>floor)continue;
    points.push({i:(y*patch.width+x)*4,u,v,roof,floor,upper,lower,
      seam:(.20*down)*rim-1.5*(u/w)**2,irisWeight:Math.exp(-1.3*((u-iris)/(w*.63))**2)});
  }
  let previous='';
  return (blink,gaze)=>{
    const shut=Math.round(blink*24)/24,look=Math.round(gaze*16)/16,key=shut+':'+look;
    if(key===previous)return;
    previous=key;
    patch.data.set(original);
    for(const p of points){
      const upper=p.upper+(p.seam-p.upper)*shut;
      const lower=p.lower+(p.seam+.42-p.lower)*shut;
      let v=p.v,u=p.u;
      if(v<upper)v=p.roof+(v-p.roof)*(p.upper-p.roof)/(upper-p.roof);
      else if(v>lower)v=p.lower+(v-lower)*(p.floor-p.lower)/(p.floor-lower);
      else {
        v=p.upper+(v-upper)*(p.lower-p.upper)/Math.max(.1,lower-upper);
        const centre=(p.lower+p.upper)/2;
        const strength=Math.max(0,1-((v-centre)/Math.max(1,(p.lower-p.upper)/2))**2);
        u-=look*w*.27*p.irisWeight*strength;
      }
      portraitPixel(source,patch.data,p.i,cx+u*cos-v*sin,cy+u*sin+v*cos);
      if(shut>.72){
        // The tiny band of lash at full closure uses ink from the portrait.
        const lash=Math.max(0,1-Math.abs(p.v-p.seam)/1.05)*(shut-.72)/.28;
        if(lash>0)for(let channel=0;channel<3;channel++)patch.data[p.i+channel]*=1-lash*.69;
      }
    }
    context.putImageData(patch,left,top);
  };
}
function portraitMouth(context,source,corners,isBeak){
  const [lx,ly,rx,ry]=corners,width=rx-lx,reach=Math.max(6,width*.39);
  const left=Math.floor(lx-reach),top=Math.floor(Math.min(ly,ry)-reach);
  const patch=context.getImageData(left,top,Math.ceil(width+2*reach+1),Math.ceil(Math.abs(ry-ly)+2*reach+1));
  const original=patch.data.slice(),points=[];
  for(let y=0;y<patch.height;y++)for(let x=0;x<patch.width;x++){
    const px=left+x,py=top+y;
    const weight=(cx,cy)=>Math.max(0,1-((px-cx)**2+(py-cy)**2)/(reach*reach))**2;
    const l=weight(lx,ly),r=weight(rx,ry);
    if(l+r>0)points.push({i:(y*patch.width+x)*4,x:px,y:py,
      dx:isBeak?0:(r-l)*2.5,dy:isBeak?(r*.9-l*.7):-(r+l)*3.8});
  }
  let previous=NaN;
  return strength=>{
    strength=Math.round(strength*16)/16;
    if(strength===previous)return;
    previous=strength;patch.data.set(original);
    for(const p of points)portraitPixel(source,patch.data,p.i,p.x-strength*p.dx,p.y-strength*p.dy);
    context.putImageData(patch,left,top);
  };
}
