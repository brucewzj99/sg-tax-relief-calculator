import {RULES,type YA,type Status} from './rules';
export function nonneg(n:number){return Number.isFinite(n)?Math.max(0,n):0}
export function ageBand(age:number){return age<=55?0:age<=60?1:age<=65?2:age<=70?3:4}
export function employeeRate(ya:YA,age:number,status:Status){
 if(status==='foreign')return 0;
 if(status==='pr1'||status==='pr2')return null; // actual contributions required for graduated rates / transition years
 return RULES[ya].employee[ageBand(age)];
}
export function monthlyEmployeeCPF(wage:number,rate:number){
 const w=nonneg(wage);
 return Math.floor((w<=500?0:w<=750?3*rate*(w-500):rate*w)+1e-8);
}
export function estimateCPF(p:{ya:YA;age:number;status:Status;salary:number;months:number;bonus:number;override:number|null}){
 const r=RULES[p.ya], months=Math.min(12,Math.floor(nonneg(p.months)));
 const ow=Math.min(nonneg(p.salary),r.ow), totalOW=ow*months;
 const aw=Math.min(nonneg(p.bonus),Math.max(0,r.annual-totalOW));
 const rate=employeeRate(p.ya,p.age,p.status);
 const automatic=rate===null?null:months?monthlyEmployeeCPF(ow,rate)*(months-1)+monthlyEmployeeCPF(ow+aw,rate):monthlyEmployeeCPF(aw,rate);
 return {rate,ordinary:totalOW,additional:aw,automatic,amount:p.status==='foreign'?0:p.override===null?automatic:nonneg(p.override)};
}
