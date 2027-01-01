import {createFlagWind} from './flag-cloth.js';
import * as T from 'three';
import {clamp,mix,smooth} from './site.js';
import {weatherNoise,buildSky,precipitation} from './sky.js';
import {weatherSurfaces} from './weather-surfaces.js';
import {mirrors} from './vehicle-light.js';
import {sceneWeather,presets} from './climate.js';
import {createChristmas} from './bozic.js';
import {landSeason} from './land-cover.js';
import {setAir,ridgeLight} from './air.js';
import {streetKitSeason} from './streetkit.js';
import {setSeason} from './seasons.js';

export function atmosphere({scene,renderer,sky,sun,animateTrees,fountain,compact,m,car,contact,shade,detail}) {
  const noise=weatherNoise();
  const hemisphere=scene.children.find(object=>object.isHemisphereLight);
  const surfaces=weatherSurfaces(scene,m,noise,fountain,car.root,contact,shade);
  const updateFlags=createFlagWind(scene);
  const vault=buildSky(scene,sky,noise);
  const weather=precipitation(scene,compact);
  const grass=scene.getObjectByName('Travnjak');
  const reflections=[];
  let decorations,current,previousTime=0;
  const shadowRay=new T.Vector3(),ray=new T.Vector3();
  let windClock=0;
  scene.background=null;

  function set(w) {
    const casterChange=!current||current.winter!==w.winter||current.christmas!==w.christmas||current.snowyWoods!==w.snowyWoods;
    current=w;
    landSeason.value=w.winter?.28:1;
    const {day,night,x,y,z}=w.solar;
    const {haze,cloud,depth,christmas}=w;
    const low=1-smooth(.064,.55,y);
    const strength=clamp(1-cloud*.83-haze*.35-w.rain*.46-w.snow*.37);
    const clearSky=strength*smooth(.06,.48,y);
    const tint=new T.Color(0xffefd9).lerp(new T.Color(0xfca069),low*.77);
    const horizon=new T.Color(0xb4c9e2).lerp(new T.Color(0xd0d5df),cloud*.68+haze*.24);
    horizon.lerp(new T.Color(0xebe6d9),low*.61*strength);
    const bounce=depth*(1-day);
    horizon.lerp(new T.Color(0x253750).lerp(new T.Color(0x455b7b),depth),1-day);
    scene.fog.color.copy(horizon);
    // By day the wooded hills stay dark and green to the ridge under a few
    // clouds (Jug 004, Dobrava 019). A closed sky brings the full haze.
    scene.fog.density=.00009+.002*cloud*(1-.9*day*(1-smooth(.1,.5,cloud)))+.0063*haze**1.7+.00217*w.rain+.00348*w.snow;
    scene.environmentIntensity=(.285+.17*cloud)*(.285+day*.715+.22*bounce)+.15*clearSky;
    sun.color.copy(tint);
    sun.intensity=(4.63-.15*clearSky)*smooth(-.004,.34,y)*strength;
    ray.set(x,Math.max(y,.173),z).normalize().multiplyScalar(335);
    // Surface weather can change every slider event. Only update the
    // cached depth map after a caster change or a visible turn of the sun.
    if(casterChange||shadowRay.distanceToSquared(ray)>.18**2){
      shadowRay.copy(ray);
      renderer.shadowMap.needsUpdate=true;
    }
    sun.position.copy(sun.target.position).add(ray);
    hemisphere.color.set(0xd5e9ff).lerp(new T.Color(0xffeddf),day*strength*low*.36)
      .lerp(new T.Color(0xa6c9f5),night);
    hemisphere.groundColor.set(0xdab788).lerp(new T.Color(0xbcc9da),Math.min(1,cloud*.84+depth*.54));
    hemisphere.groundColor.lerp(new T.Color(0xdad7cf),.78*clearSky);
    // At dusk the snowy ground reflects the light of the sky back onto
    // vertical surfaces, even between two pools of street lighting.
    hemisphere.groundColor.lerp(new T.Color(0xdce9ff),bounce);
    hemisphere.intensity=(1.03+cloud*1.16)*(.187+.813*day)+.355*bounce+.22*clearSky;
    // If the small reflection asset could not be fetched, compensate with
    // diffuse sky light. Keep the selected time, sun and night colours intact.
    if(!scene.environment)hemisphere.intensity+=scene.environmentIntensity*1.52;
    renderer.toneMappingExposure=mix(1.18,.953,day)-.071*depth+.023*clearSky;
    for(const [material,base] of reflections)material.envMapIntensity=base*(.47+day*.53+.21*bounce);
    if(grass)grass.visible=depth<.44;
    animateTrees.weather(w);
    if(casterChange){
      streetKitSeason(w.winter);
      setSeason(w.winter||w.snowyWoods);
    }
    fountain.root.visible=!christmas;
    fountain.water.visible=!christmas&&!(w.winter&&(w.depth>.12||w.station?.temperature<5));
    fountain.light(night);
    if(christmas&&!decorations){
      decorations=createChristmas(scene,compact,contact);
      detail?.add(decorations.root);
    }
    if(decorations){
      decorations.show(Boolean(christmas));
      decorations.update(previousTime,night,depth);
    }
    setAir(w);
    surfaces.set(w);
    weather.set(w);
    vault.set(w);
  }
  set(sceneWeather(presets.sun));
  return {
    set,
    get current(){return current;},
    ridgeLight,
    drift:dt=>weather.update(previousTime+dt),
    patrolLight:surfaces.patrolLight,
    get night(){return current.solar.night;},
    configureCar(){
      for(const name of mirrors){
        const mat=car.materials[name];
        if(mat.envMap)reflections.push([mat,mat.envMapIntensity]);
      }
    },
    update(p,y,time){
      const dt=clamp(time-previousTime,0,.2);
      windClock+=dt*(.47+clamp(current.wind*.08,0,2.4));
      previousTime=time;
      // At night the directional light contributes nothing. Keep its map
      // allocated and let the first daylight frame catch up with the car.
      if(sun.intensity>0&&Math.hypot(sun.target.position.x-p.x,sun.target.position.z-p.z)>83){
        // Keep enough of the approach in the shadow map without having to
        // redraw every static tree and house for every metre of travel.
        sun.position.sub(sun.target.position);
        sun.target.position.set(Math.round(p.x/44)*44,y,Math.round(p.z/44)*44);
        sun.position.add(sun.target.position);
        renderer.shadowMap.needsUpdate=true;
      }
      vault.advance(dt);
      updateFlags(current,dt);
      weather.update(time);
      if(animateTrees(windClock,dt))renderer.shadowMap.needsUpdate=true;
      decorations?.update(time,current.solar.night,current.depth);
      if(fountain.water.visible)fountain.update(time);
      surfaces.update(p,y,p.lights);
    }
  };
}
