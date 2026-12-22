/* A tiny collection of synthesized material sounds. Sample rate is independent
 * of the browser so the exact same envelopes can be auditioned offline. */
export const rate=24000
export type Cue='sheet'|'latch'|'gate'|'confirm'|'feed'|'resolve'|'hold'|'choose'|'slide'|'wrapper'|'stamp'|'chime'|'unseal'
export function synth(cue:Cue,variation=0){
  const seconds={sheet:.173,latch:.13,gate:.71,confirm:.57,feed:2.66,resolve:.93,hold:.68,choose:.125,slide:.31,wrapper:.81,stamp:.39,chime:.69,unseal:1.95}[cue]
  const signal=new Float32Array(Math.ceil(rate*seconds))
  const pi=Math.PI*2
  const n=signal.length
  let seed=9837541+variation
  function noise(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/2147483648-1
  }
  function bell(at:number,hz:number,amp:number,decay:number,rise=.003,drift=.004){
    const j=Math.round(at*rate)
    for(let i=j;i<n;i++){
      const t=(i-j)/rate
      const age=t/decay
      const env=(1-Math.exp(-t/rise))*Math.exp(-age)
      if(age>10)break
      const p=pi*hz*(t+.043*drift*(1-Math.exp(-t/.043)))
      signal[i]+=amp*env*(Math.sin(p)+.226*Math.sin(p*1.998)*Math.exp(-1.93*age)+.165*Math.sin(p*2.993)*Math.exp(-3.1*age))
    }
  }
  function slip(at:number,length:number,width:number,texture:number){
    let v=0,low=0
    for(let i=Math.floor(at*rate);i<Math.min(n,(at+length)*rate);i++){
      v+=(noise()-v)*texture
      low+=(v-low)*.095
      const t=(i/rate-at)/length
      signal[i]+=(v-low)*width*Math.sin(Math.PI*Math.max(0,t))**2
    }
  }
  function stop(at:number,amp:number){
    bell(at,183,.068*amp,.019,.0014,.23)
    bell(at+.006,573,.025*amp,.014,.00095,.16)
    slip(at,.021,.085*amp,.58)
    slip(at+.018,.013,.032*amp,.5)
  }
  if(cue==='unseal'){
    // The cotton tie slides across a metal stud. A folded cover lifts,
    // followed by three short paper slips and the final desktop contact.
    stop(.026,.58)
    for(let j=0;j<11;j++){
      const t=.035+j*.034-.001*j*j
      slip(t,.029,.039+.018*noise(),.45)
      bell(t,890+j*48,.007,.013,.002,.17)
    }
    bell(.213,1520,.012,.036,.002,.18)
    slip(.21,.39,.091,.27)
    slip(.31,.154,.045,.63)
    slip(.48,.38,.069,.25)
    bell(.669,109,.033,.044,.014,.23)
    stop(.787,.37)
    for(let j=0;j<3;j++){
      slip(.868+j*.092,.23,.08-.009*j,.25+j*.04)
      slip(1.018+j*.097,.134,.033,.66)
    }
    stop(1.315,.39)
    stop(1.573,.86)
    bell(1.6,733,.025,.1,.003,.002)
    bell(1.639,1099,.012,.123,.002,.005)
  }else if(cue==='feed'){
    // Feed rollers accelerating and coasting. The woven noise and mechanical
    // contacts follow the same velocity, even between the printed repeats.
    stop(0,.88)
    let pos=0,hum=0,paper=0,air=0,edge=0
    for(let i=0;i<n;i++){
      const t=i/rate
      const power=Math.min(1,Math.max(0,t/.23),Math.max(0,(2.37-t)/.5))
      const speed=1-(1-power)**2
      pos+=1.49*speed/rate
      hum+=(72+84*speed+Math.sin(pi*pos*2)*1.69)/rate
      const wave=Math.sin(pi*hum)*.013+Math.sin(pi*hum*2.003)*.005+Math.sin(pi*hum*3.985)*.0025
      const x=noise()
      paper+=(x-paper)*.27
      air+=(paper-air)*.07
      edge+=(x-edge)*.55
      const sound=(paper-air)*.039+(edge-paper)*.008
      const teeth=.74+.18*Math.sin(pi*pos*15)+.1*Math.sin(pi*pos*30+.32)
      signal[i]+=.76*speed*(teeth*wave+sound*(.81+.26*Math.sin(pi*pos))+.017*Math.sin(pi*pos*44))
    }
    for(let j=0;j<4;j++){
      const t=.16+j*.629
      slip(t,.265,.051,.32);bell(t+.055,211+j*3,.029,.032,.006,.09)
      stop(t,.32)
    }
    stop(2.34,1.16);stop(2.419,.6)
  }else if(cue==='sheet'){
    const f=[1,.95,1.09,.91,1.01,.97][Math.abs(variation)%6]
    slip(.002,.101,.049,.3)
    bell(.026,440*f,.021,.021,.0015,.26)
    bell(.044,221*f,.023,.019,.0013)
    slip(.038,.019,.035,.52)
  }else if(cue==='gate'){
    bell(.002,554.37,.04,.132,.0028)
    bell(.08,369.99,.052,.145,.005)
    bell(.108,184.997,.015,.095,.006)
    stop(.082,.59)
  }else if(cue==='chime'){
    const fundamental=[329.63,369.99,493.88,622.25][Math.max(0,Math.min(3,variation))]
    stop(.001,.46)
    bell(.015,fundamental,.052,.125,.003,.002)
    bell(.023,fundamental*1.996,.009,.073,.002)
    bell(.114,fundamental*.5,.019,.109,.011)
  }else if(cue==='stamp'){
    // Wood handle, the rubber face and the desk each decay separately.
    slip(.011,.038,.029,.21)
    bell(.041,128,.092,.042,.0005,.11)
    bell(.04,279,.054,.024,.0005,.14)
    bell(.043,471,.022,.016,.001,.14)
    slip(.04,.019,.14,.35);slip(.047,.053,.059,.18)
    stop(.076,.44);slip(.16,.085,.033,.32)
  }else if(cue==='confirm'){
    stop(.002,1.29);slip(.016,.099,.09,.31)
    bell(.037,493.88,.044,.11,.006)
    bell(.143,739.99,.026,.091,.008)
  }else if(cue==='resolve'){
    bell(0,369.99,.046,.148,.007)
    bell(.088,493.88,.051,.19,.005)
    bell(.23,739.99,.039,.163,.008)
    bell(.233,1479.98,.006,.086,.004)
  }else if(cue==='hold'){
    stop(.015,.9);bell(.034,329.63,.035,.13,.003);bell(.18,369.99,.025,.118,.005)
  }else if(cue==='wrapper'){
    // The edge flexes twice as the pouch is turned in the hand.
    slip(.034,.218,.028,.27);slip(.19,.43,.021,.155)
    slip(.146,.285,.023,.48);slip(.375,.23,.019,.32)
    for(const [center,n] of [[.12,9],[.215,5],[.45,6],[.595,9]]){
      for(let k=0;k<n;k++){
        const at=center+.048*noise(),pitch=710+noise()*361
        const energy=(1+noise()*.65)*(k===0?.8:.38)
        slip(at,.014+noise()*.008,.077*energy,.64)
        bell(at,pitch,.019*energy,.0053,.00062,.14)
        bell(at+.0008,pitch*2.31,.012*energy,.0038,.00052,.32)
      }
    }
    stop(.629,.42)
  }else if(cue==='slide'){
    slip(.011,.21,.082,.21);slip(.06,.18,.033,.51);stop(.23,.7)
  }else{
    stop(0,.72)
    bell(.011,cue==='latch'?559:810,.025,.024,.0013,.11)
  }
  for(let i=0;i<n;i++)signal[i]*=Math.min(1,i/22,(n-1-i)/260)
  return signal
}
