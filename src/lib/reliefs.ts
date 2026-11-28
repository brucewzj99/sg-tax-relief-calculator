import {nonneg} from './cpf';
import type {Status} from './rules';
export function cap(amount:number,limit:number){return Math.min(nonneg(amount),limit)}
export function srsLimit(status:Status){return status==='foreign'?35700:15300}
export function parentRelief(p:{eligible:boolean;disability:boolean;liveTogether:boolean;share:number}){
 return p.eligible? (p.disability?(p.liveTogether?14000:10000):(p.liveTogether?9000:5500))*cap(p.share,100)/100:0;
}
export function spouseRelief(eligible:boolean,disability:boolean){return eligible?(disability?5500:2000):0}
export function childRelief(count:number,disabledCount:number,share:number){return (Math.floor(cap(count,20))*4000+Math.floor(cap(disabledCount,20))*7500)*cap(share,100)/100}
export function nsRelief(kind:string){return ({none:0,regularNo:1500,regularYes:3000,keyNo:3500,keyYes:5000,wife:750,parent:750} as Record<string,number>)[kind]||0}
