// Sample two differently oriented scales of smooth noise in world metres.
// This keeps neighbouring crowns related without repeating bands on ridges.
// Evaluate before the wind moves the leaves, including in mirrors.
export const autumn={value:0};

export function autumnLeaves(shader,mask='true',bias='0.'){
  shader.uniforms.autumn=autumn;
  const declarations='uniform float autumn; varying float vRipeness;\n';
  const groves=`
    float treeSeed(vec2 cell){
      vec3 p=fract(cell.xyx*vec3(.1031,.1030,.0973));
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float groveTone(vec2 point){
      vec2 cell=floor(point),f=smoothstep(vec2(0.),vec2(1.),fract(point));
      return mix(mix(treeSeed(cell),treeSeed(cell+vec2(1.,0.)),f.x),
                 mix(treeSeed(cell+vec2(0.,1.)),treeSeed(cell+vec2(1.)),f.x),f.y);
    }
  `;
  shader.vertexShader=declarations+groves+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vRipeness=0.;
    if(autumn>.5){
      #ifdef USE_INSTANCING
        vec2 grove=instanceMatrix[3].xz;
      #else
        vec2 grove=position.xz;
      #endif
      float stand=groveTone(grove/27.+vec2(3.2,8.7));
      float cluster=groveTone(mat2(.8,.6,-.6,.8)*grove/9.+vec2(16.1,5.4));
      vRipeness=.5+.79*(stand-.5)+.66*(cluster-.5)+${bias};
    }
  `);
  shader.fragmentShader=declarations+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(autumn>.5&&(${mask})){
      // Preserve the scanned leaf detail and the shade inside each crown.
      float lightness=dot(diffuseColor.rgb,vec3(.26,.64,.1));
      vec3 gold=mix(vec3(.94,1.03,.39),vec3(2.04,1.16,.27),smoothstep(.08,.38,vRipeness));
      vec3 copper=mix(vec3(1.97,.78,.19),vec3(1.42,.28,.13),smoothstep(.59,.95,vRipeness));
      vec3 pigment=mix(gold,copper,smoothstep(.38,.66,vRipeness));
      diffuseColor.rgb=mix(diffuseColor.rgb,lightness*pigment,mix(.48,.91,smoothstep(.12,.46,vRipeness)));
    }
  `);
}

// Dry the green parts of grasses, reeds and painted plants. Keep the shading
// of each blade, and leave flowers, seed heads and woody stems alone.
export function autumnStems(shader,mask='true'){
  if(shader.uniforms.autumn)return;
  shader.uniforms.autumn=autumn;
  shader.fragmentShader='uniform float autumn;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(autumn>.5&&(${mask})&&diffuseColor.g>max(diffuseColor.r,diffuseColor.b)){
      float stem=dot(diffuseColor.rgb,vec3(.3,.6,.1));
      diffuseColor.rgb=mix(diffuseColor.rgb,stem*vec3(1.48,.93,.35),.78);
    }
  `);
}
