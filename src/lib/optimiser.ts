import {BRACKETS} from './rules';
import {tax} from './tax';
import {cap} from './reliefs';
export function simulate(p:{chargeable:number;headroom:number;rebates:number;self:number;family:number;srs:number;selfMax:number;familyMax:number;srsMax:number}){
 const cash=cap(p.self,p.selfMax)+cap(p.family,p.familyMax)+cap(p.srs,p.srsMax);
 const used=Math.min(cash,p.headroom,p.chargeable);
 const before=Math.max(0,tax(p.chargeable)-p.rebates),after=Math.max(0,tax(p.chargeable-used)-p.rebates);
 const index=BRACKETS.findIndex(b=>p.chargeable<=b[0]);
 const target=index>0?p.chargeable-BRACKETS[index-1][0]:0;
 const capacity=Math.min(p.selfMax+p.familyMax+p.srsMax,p.headroom);
 return {cash,used,before,after,saved:before-after,target,capacity,targetPossible:target>0&&target<=capacity,targetSaving:target>0?before-Math.max(0,tax(p.chargeable-target)-p.rebates):0};
}
