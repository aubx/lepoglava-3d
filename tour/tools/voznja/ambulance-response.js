import {createAmbulanceModel} from './ambulance-model.js';
import {createPoliceResponse} from './police-response.js';

const ambulance={create:createAmbulanceModel,width:1.01,length:3,lamp:[.43,2.74,-.78],reach:3.75,stays:true,shadow:{track:.86,axle:1.84,width:2.8,length:6.7}};

// Create this after the police so it plans its way around a waiting patrol car.
export function createAmbulanceResponse(scene,contact,reducedMotion,camera,light,model){
  return createPoliceResponse(scene,contact,reducedMotion,camera,light,model,ambulance);
}
