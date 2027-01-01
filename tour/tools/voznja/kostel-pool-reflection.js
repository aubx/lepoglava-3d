// The pool only sees the low pavilion facades, trees and sky. Intersect
// the reflected ray with the two measured fronts in their own coordinates.
// This keeps their reflections attached to the boardwalk as the viewpoint
// moves, without redrawing the entire valley to a second render target.
const reflection=`
{
  vec3 n=inverseTransformDirection(normal,viewMatrix);
  vec3 incident=normalize(pondPosition-cameraPosition);
  vec3 r=reflect(incident,n);
  float nearRipple=texture2D(winterMap,pondPosition.xz*.066).g-.51;
  r.xz+=vec2(.007,-.009)*nearRipple;
  r.y=max(.0001,r.y+.008*nearRipple);
  vec2 farPoint=pondPosition.xz+r.xz*173.;
  float leaves=texture2D(winterMap,farPoint*.0043).r;
  float fine=texture2D(winterMap,farPoint*.044).g;
  float hillHeight=.09+.459*smoothstep(-.05,.72,-r.x)+.13*max(0.,-r.z);
  float sky=smoothstep(hillHeight-.035,hillHeight+.01,r.y+.083*(leaves-.5)+.036*(fine-.5));
  vec3 forest=mix(vec3(.006,.016,.009),vec3(.062,.103,.038),leaves*.77+fine*.23);
  vec3 backdrop=mix(forest,mix(vec3(.216,.326,.398),vec3(.339,.417,.461),weather.y),sky);
  vec2 wall=vec2(.998642,.052082);
  vec2 offset=pondPosition.xz-vec2(68.02,-124.79);
  float t=dot(offset,wall)/max(.0001,-dot(r.xz,wall));
  float u=dot(offset+t*r.xz,vec2(wall.y,-wall.x));
  float head=t*r.y-.16;
  if(u>0.&&u<47.43&&head>0.&&head<4.75){
    float pane=step(10.24,u)*step(u,26.15)*step(head,3.246);
    float rack=step(35.12,u)*step(u,45.)*step(head,2.1);
    float board=.834+.147*sin(floor(u*7.24)*5.19);
    vec3 surface=mix(vec3(.336,.134,.046)*board,vec3(.019,.032,.031),pane);
    backdrop=mix(surface,vec3(.248,.231,.189),rack);
  }
  wall=vec2(-.17283,.98495);
  offset=pondPosition.xz-vec2(80.02,-186.03);
  t=dot(offset,wall)/max(.0001,-dot(r.xz,wall));
  u=dot(offset+t*r.xz,vec2(wall.y,-wall.x));
  head=t*r.y-.16;
  if(u>0.&&u<15.426&&head>0.&&head<4.76){
    float glass=step(4.294,u)*step(u,10.376)*step(head,2.96);
    backdrop=mix(vec3(.217,.092,.032),vec3(.031,.041,.039),glass);
  }
  float frost=weather.x*(1.-weather.z);
  backdrop=mix(backdrop,vec3(.29,.348,.372),frost*.38);
  float daylight=1.-.946*weather.z;
  float amount=.68*pow(1.-clamp(-dot(incident,n),0.,1.),2.1)+.09;
  outgoingLight=mix(outgoingLight*.61,backdrop*daylight,amount);
  diffuseColor.a+=.194*amount;
}
`;

export function poolReflection(mat){
  return {key:mat.customProgramCacheKey()+'-bio-pond',write(shader){
    shader.vertexShader='varying vec3 pondPosition;\n'+shader.vertexShader
      .replace('#include <project_vertex>','#include <project_vertex>\n pondPosition=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 pondPosition;uniform vec4 weather;uniform sampler2D winterMap;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',reflection+'\n#include <opaque_fragment>');
  }};
}
