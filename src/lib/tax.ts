import {BRACKETS,RELIEF_CAP} from './rules';
import {nonneg} from './cpf';
export function taxBreakdown(income:number){
 const ci=nonneg(income);
 return BRACKETS.map(([max,rate],i)=>{
  const min=i?BRACKETS[i-1][0]:0, amount=Math.max(0,Math.min(ci,max)-min);
  return {min,max,rate,amount,tax:amount*rate};
 });
}
export function tax(income:number){return Math.round(taxBreakdown(income).reduce((sum,b)=>sum+b.tax,0)*100)/100}
export function earnedRelief(earned:number,age:number,disability=false){
 const max=disability?(age<55?4000:age<60?10000:12000):(age<55?1000:age<60?6000:8000);
 return Math.min(nonneg(earned),max);
}
export function estimateTax(gross:number,reliefs:number,donations:number,rebates=0){
 const allowed=Math.min(RELIEF_CAP,nonneg(reliefs)), deduction=nonneg(donations)*2.5;
 const chargeable=Math.max(0,nonneg(gross)-deduction-allowed);
 const breakdown=taxBreakdown(chargeable), beforeRebates=tax(chargeable);
 return {gross,allowed,deduction,chargeable,breakdown,beforeRebates,payable:Math.max(0,beforeRebates-nonneg(rebates)),index:BRACKETS.findIndex(b=>chargeable<=b[0]),headroom:RELIEF_CAP-allowed};
}
