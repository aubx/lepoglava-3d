// The same local frame places the rendered wall and the occupied edge in
// Tour's sparse contact grid. Trace the perimeter only, even on large wings.
export const cameraEdges=[];
export function wallContact(contact, at, [x,z], [u,v], tall=true) {
  const [a,,b] = at(x,0,z), [c,,d] = at(u,0,v);
  contact.line(a,b,c,d);
  if(tall)contact.cameraEdge?.(a,b,c,d);
}

export function footprint(contact, at, x, z, width, depth, tall=true) {
  const left=x-width/2, right=x+width/2, front=z-depth/2, rear=z+depth/2;
  const a=[left,front], b=[right,front], c=[right,rear], d=[left,rear];
  wallContact(contact,at,a,b,tall);
  wallContact(contact,at,b,c,tall);
  wallContact(contact,at,c,d,tall);
  wallContact(contact,at,d,a,tall);
}
