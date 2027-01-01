// The figures printed on the town's road signs, traced from the plates in the
// street views (Trg 009, Centar3-signs 011, 014 and 019, Centar 010). Every
// sign atlas draws them, so all the posts show the same people.
const TAU=Math.PI*2;

function fill(c,points,colour){
  c.fillStyle=colour;c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  c.closePath();c.fill();
}
function limb(c,points,width,colour){
  c.strokeStyle=colour;c.lineWidth=width;c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  c.stroke();
}
function dot(c,x,y,r,colour){
  c.fillStyle=colour;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
function draw(c,x,y,w,h,paint){
  c.save();c.translate(x,y);c.scale(w,h);c.lineCap=c.lineJoin='round';
  paint();
  c.restore();
}

/** The walker on the zebra. (x,y) is the apex of the white triangle and h its
    height; `aspect` corrects for a plate that is wider than its atlas cell. */
export function crossingFigure(c,x,y,h,ink,paper,aspect=1){
  draw(c,x,y,h/aspect,h,()=>{
    for(const k of [-2,-1,0,1,2])fill(c,[[k*.183-.034,.755],[k*.183+.034,.755],
      [k*.236+.041,.95],[k*.236-.041,.95]],ink);
    const legs=[[[-.034,.61],[-.085,.72],[-.165,.875]],[[.029,.61],[.085,.72],[.165,.895]]];
    for(const leg of legs)limb(c,leg,.112,paper);
    for(const leg of legs)limb(c,leg,.066,ink);
    fill(c,[[-.066,.545],[.061,.545],[.068,.64],[0,.68],[-.073,.64]],ink);
    // Jacket with both arms; a gap in the paper colour marks the belt.
    limb(c,[[-.075,.325],[-.135,.42],[-.185,.5]],.052,ink);
    limb(c,[[.075,.325],[.125,.41],[.108,.5]],.052,ink);
    fill(c,[[-.04,.277],[.045,.277],[.1,.325],[.068,.42],[.064,.52],[-.068,.52],[-.062,.42],[-.1,.325]],ink);
    c.save();c.translate(-.015,.205);c.scale(1,1.12);dot(c,0,0,.05,ink);c.restore();
  });
}

/** Two children running, placed by the apex of the white triangle. */
export function childrenFigure(c,x,y,h,ink,aspect=1){
  draw(c,x,y,h/aspect,h,()=>{
    for(const [u,v,s] of [[.08,.465,1],[-.195,.6,.8]]){
      c.save();c.translate(u,v);c.scale(s,s);
      dot(c,0,0,.046,ink);
      fill(c,[[-.05,.06],[.055,.06],[.045,.24],[-.035,.24]],ink);
      limb(c,[[-.035,.08],[-.1,.15],[-.17,.14]],.034,ink);
      limb(c,[[.04,.08],[.1,.12],[.17,.12]],.034,ink);
      limb(c,[[-.01,.22],[-.015,.33],[-.045,.435]],.046,ink);
      limb(c,[[.02,.22],[.1,.31],[.205,.375]],.046,ink);
      c.restore();
    }
  });
}

/** Three arrows chasing each other anticlockwise. */
export function roundaboutFigure(c,x,y,r,ink,aspect=1){
  draw(c,x,y,r/aspect,r,()=>{
    c.lineCap='butt';
    for(let i=0;i<3;i++){
      c.save();c.rotate(i*TAU/3-.25);
      c.strokeStyle=ink;c.lineWidth=.2;c.beginPath();c.arc(0,0,1,.12,-1.2,true);c.stroke();
      c.rotate(-1.2);
      fill(c,[[.68,.04],[1.32,.04],[.95,-.5]],ink);
      c.restore();
    }
  });
}

/** The residential-zone panel, drawn over a unit square plate. */
export function livingStreetFigure(c,paper,ground){
  draw(c,0,0,1/380,1/250,()=>{
    dot(c,-120,-60,17,paper);
    fill(c,[[-139,-38],[-107,-38],[-102,34],[-139,34]],paper);
    limb(c,[[-134,-30],[-152,-8],[-160,16]],11,paper);
    limb(c,[[-110,-28],[-98,-6],[-84,4]],11,paper);
    limb(c,[[-130,32],[-140,62],[-156,97]],15,paper);
    limb(c,[[-112,32],[-114,64],[-116,97]],15,paper);
    fill(c,[[-55,-105],[-3,-105],[10,-76],[14,-70],[14,-45],[-72,-45],[-72,-70],[-68,-76]],paper);
    for(const x of [-68,-6])fill(c,[[x,-47],[x+16,-47],[x+16,-32],[x,-32]],paper);
    fill(c,[[-49,-97],[-9,-97],[0,-77],[-58,-77]],ground);
    for(const x of [-57,-1])dot(c,x,-61,5,ground);
    limb(c,[[64,-64],[115,-102],[166,-64]],9,paper);
    limb(c,[[81,-62],[81,3],[149,3],[149,-62]],8,paper);
    for(const x of [96,121])fill(c,[[x,-68],[x+15,-68],[x+15,-46],[x,-46]],paper);
    fill(c,[[106,-30],[124,-30],[124,3],[106,3]],paper);
    c.strokeStyle=paper;c.lineWidth=12;c.beginPath();
    c.moveTo(45,-32);c.quadraticCurveTo(56,30,145,85);c.stroke();
    dot(c,17,17,14,paper);
    fill(c,[[3,33],[31,33],[27,68],[5,68]],paper);
    limb(c,[[5,38],[-20,50],[-28,60]],9,paper);
    limb(c,[[29,38],[42,52],[55,40]],9,paper);
    limb(c,[[11,66],[13,100]],12,paper);
    limb(c,[[22,66],[34,78],[52,78]],12,paper);
    dot(c,-50,90,14,paper);
  });
}

/** The pair of hikers on the brown trail boards, `size` across. */
export function hikersFigure(c,x,y,size,ink,aspect=1){
  draw(c,x,y,size/aspect/210,size/210,()=>{
    dot(c,-45,-76,13,ink);
    fill(c,[[-54,-60],[-30,-60],[-18,4],[-46,4]],ink);
    limb(c,[[-50,-52],[-62,-24],[-78,-10]],10,ink);
    limb(c,[[-80,-14],[-82,78]],5,ink);
    limb(c,[[-36,2],[-46,36],[-62,74]],17,ink);
    limb(c,[[-28,2],[-14,36],[0,74]],17,ink);
    fill(c,[[-19,-58],[3,-58],[3,-18],[-14,-18]],ink);
    dot(c,46,-72,13,ink);limb(c,[[27,-77],[66,-77]],7,ink);
    fill(c,[[34,-56],[60,-56],[76,18],[20,18]],ink);
    limb(c,[[36,-48],[24,-24],[8,-14]],10,ink);
    limb(c,[[58,-48],[78,-28],[80,-8]],10,ink);
    limb(c,[[38,18],[34,72]],14,ink);limb(c,[[58,18],[66,72]],14,ink);
  });
}
