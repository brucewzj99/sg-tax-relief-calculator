import {RULES,type YA,type Status} from './rules';
export function nonneg(n:number){return Number.isFinite(n)?Math.max(0,n):0}
export function ageBand(age:number){return age<=55?0:age<=60?1:age<=65?2:age<=70?3:4}
export function employeeRate(ya:YA,age:number,status:Status){
 if(status==='foreign')return 0;
 if(status==='pr1')return .05;
 if(status==='pr2')return [.15,.125,.075,.05,.05][ageBand(age)];
 return RULES[ya].employee[ageBand(age)];
}
export function monthlyEmployeeCPF(wage:number,rate:number){
 const w=nonneg(wage);
 return Math.floor((w<=500?0:w<=750?3*rate*(w-500):rate*w)+1e-8);
}
export function estimateCPF(p:{ya:YA;age:number;status:Status;salary:number;months:number;bonus:number;override:number|null;monthlySalaries?:number[]}){
 const r=RULES[p.ya], months=Math.min(12,Math.floor(nonneg(p.months)));
 const wages=p.monthlySalaries?p.monthlySalaries.slice(0,12).map(nonneg):Array(months).fill(nonneg(p.salary));
 const ordinary=wages.map(w=>Math.min(w,r.ow));
 const totalOW=ordinary.reduce((sum,w)=>sum+w,0);
 const aw=Math.min(nonneg(p.bonus),Math.max(0,r.annual-totalOW));
 const rate=employeeRate(p.ya,p.age,p.status);
 const lastEmployed=ordinary.reduce((last,w,i)=>w>0?i:last,-1);
 const automatic=ordinary.reduce((sum,w,i)=>sum+monthlyEmployeeCPF(w+(i===lastEmployed?aw:0),rate),0)+(lastEmployed<0?monthlyEmployeeCPF(aw,rate):0);
 return {rate,ordinary:totalOW,additional:aw,automatic,amount:p.status==='foreign'?0:p.override===null?automatic:nonneg(p.override)};
}
