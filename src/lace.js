// An original bobbin-lace design. Heavy contour threads surround open
// mesh, eight rose petals, paired leaves and the curled ends of a trail.
import { CanvasTexture } from 'three';

function laceMask(compact) {
  const canvas = document.createElement('canvas');
  canvas.width = compact ? 384 : 768;
  canvas.height = canvas.width / 2;
  const c = canvas.getContext('2d');
  c.translate(canvas.width/2, canvas.height/2);
  c.scale(canvas.height/216, canvas.height/216);
  c.strokeStyle = c.fillStyle = '#fff';
  c.lineCap = c.lineJoin = 'round';
  const circle = (x,y,r,w) => {
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2);
    if(w) { c.lineWidth=w; c.stroke(); } else c.fill();
  };
  function path(d,w) {
    c.lineWidth = w;
    c.stroke(new Path2D(d));
  }
  function leaf(x,y,angle,length,width) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    c.scale(length/30,width/12);
    const edge = new Path2D('M0 0 Q13 -13 30 0 Q13 13 0 0 Z');
    c.lineWidth=1.7; c.stroke(edge); c.clip(edge);
    for(let i=-5;i<40;i+=2.6) {
      path('M'+i+' -8 l6 8 -6 8',1.45);
    }
    path('M0 0H30',1.55);
    c.restore();
  }
  // The connecting net and scalloped outline are independent of the
  // internal petal contours, leaving the body colour visible between them.
  c.save();
  for(let i=0;i<16;i++){
    c.rotate(Math.PI/8);
    path('M55 -11 Q78 13 92 18 M55 11 Q78 -13 92 -18',1.1);
    path('M79 -16 C103 -18 103 18 79 16',3.3);
    path('M80 -12 C98 -12 98 12 80 12',1.35);
    circle(99,0,2.7,1.35);
    circle(97,6,1.35);
    circle(97,-6,1.35);
    leaf(61,0,0,23,9);
  }
  c.restore();
  circle(0,0,80,2.1);
  circle(0,0,76,1);
  c.save();
  for(let i=0;i<8;i++){
    c.rotate(Math.PI/4);
    path('M14 0 C36 -11 54 -30 67 0 C54 30 36 11 14 0 Z',3.8);
    path('M21 0 C37 -6 54 -25 63 0 C54 25 37 6 21 0 Z',1.5);
    for (let j=0;j<5;j++) {
      const x=35+j*4;
      path('M'+x+' -9 l8 9 -8 9',1.15);
    }
    leaf(17,0,0,20,7);
    c.rotate(Math.PI/8);
    leaf(19,0,0,35,12);
    circle(58,0,3.8,1.7);
    c.rotate(-Math.PI/8);
  }
  c.restore();
  circle(0,0,15,3.5);
  circle(0,0,10,1.5);
  circle(0,0,5);
  for (const sign of [-1,1]) {
    c.save(); c.scale(sign,1);
    path('M90 29 C125 23 141 -52 181 -25 C214 -1 165 27 161 2 Q160 -14 175 -10',3.6);
    path('M94 33 C129 25 143 -46 178 -21 C204 -1 166 20 165 2 Q165 -8 175 -6',1.6);
    circle(176,-8,3);
    leaf(115,9,1.85,43,15);
    leaf(126,-4,-1.77,42,16);
    leaf(138,-16,-1.33,30,11);
    leaf(127,4,.83,35,13);
    leaf(143,-11,.82,40,13);
    leaf(171,16,.21,30,10);
    for(let j=0;j<5;j++)circle(129+j*8,43-2*j,2.1);
    c.restore();
  }
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = compact ? 2 : 4;
  return texture;
}

// Map the mask in the original panel coordinates, before dents, suspension
// and body roll. This keeps the clear coat, colour picker and damage shader
// on the same curved paint surface, with no second shell or extra draw.
export function decorateFico(paint,compact) {
  paint.map=laceMask(compact);
  paint.customProgramCacheKey=()=> 'lepoglava-lace-1';
  paint.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 lacePoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n lacePoint=position;');
    shader.fragmentShader='varying vec3 lacePoint;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
      vec3 pLace=lacePoint;
      vec2 thread=vec2(2.);
      if (pLace.y>1.16) {
        thread=vec2(pLace.z-.25,pLace.x)/vec2(1.58,.79);
      } else if (pLace.z<-.745 && pLace.y>.67) {
        thread=vec2(pLace.x,pLace.z+1.06)/vec2(.88,.49);
      } else if (abs(pLace.x)>.57) {
        thread=vec2(pLace.z+.16,pLace.y-.528)/vec2(.935,.44);
      }
      float lace=texture2D(map,thread+.5).a;
      // Coarse mip levels can tint the trim where projections meet.
      lace*=1.-smoothstep(.475,.5,max(abs(thread.x),abs(thread.y)));
      vec3 linen=mix(vec3(.99,.932,.79),vec3(.014,.116,.088),
        smoothstep(.44,.67,dot(diffuseColor.rgb,vec3(.21,.72,.07))));
      diffuseColor.rgb=mix(diffuseColor.rgb,linen,lace);
    `);
  };
}
