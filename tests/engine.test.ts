import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estimateCPF,monthlyEmployeeCPF} from '../src/lib/cpf';
import {tax,earnedRelief,estimateTax} from '../src/lib/tax';
import {parentRelief,nsRelief} from '../src/lib/reliefs';
import {simulate} from '../src/lib/optimiser';
test('resident bracket boundaries',()=>{for(const [income,expected] of [[0,0],[20000,0],[30000,200],[40000,550],[80000,3350],[120000,7950],[1000000,199150],[1100000,223150]])assert.equal(tax(income),expected)});
test('2025 and 2026 OW ceiling and AW annual limit',()=>{for(const ya of [2026,2027] as const){const c=estimateCPF({ya,age:25,status:'full',salary:10000,months:12,bonus:30000,override:null});assert.equal(c.amount,20400);assert.equal(c.ordinary,ya===2026?88800:96000)}});
test('CPF low wages, PR override, no foreign CPF',()=>{assert.equal(monthlyEmployeeCPF(500,.2),0);assert.equal(monthlyEmployeeCPF(600,.2),60);assert.equal(monthlyEmployeeCPF(750,.2),150);const p={ya:2027 as const,age:30,salary:5000,months:12,bonus:0,override:null};assert.equal(estimateCPF({...p,status:'pr1'}).amount,3000);assert.equal(estimateCPF({...p,status:'pr2'}).amount,9000);assert.equal(estimateCPF({...p,status:'pr2',age:62}).amount,4500);assert.equal(estimateCPF({...p,status:'pr1',override:4000}).amount,4000);assert.equal(estimateCPF({...p,status:'foreign',override:4000}).amount,0)});
test('earned relief age boundaries and income cap',()=>{assert.equal(earnedRelief(500,25),500);assert.equal(earnedRelief(50000,55),6000);assert.equal(earnedRelief(50000,60,true),12000)});
test('personal cap separate from donation deduction',()=>{const x=estimateTax(150000,90000,1000);assert.equal(x.allowed,80000);assert.equal(x.chargeable,67500);assert.equal(x.deduction,2500)});
test('guided reliefs',()=>{assert.equal(parentRelief({eligible:true,disability:false,liveTogether:true,share:50}),4500);assert.equal(nsRelief('keyYes'),5000)});
test('optimizer respects capacity and relief cap',()=>{const p={chargeable:84600,headroom:4600,rebates:0,self:8000,family:0,srs:0,selfMax:8000,familyMax:0,srsMax:15300};const x=simulate(p);assert.equal(x.target,4600);assert.equal(x.used,4600);assert.equal(x.saved,529);assert.equal(x.after,3350)});
test('monthly salary CPF applies each monthly ceiling and puts bonus in last employed month',()=>{
 const x=estimateCPF({ya:2026,age:30,status:'full',salary:0,months:12,bonus:5000,override:null,monthlySalaries:[5000,5000,9000,9000,0,0,0,0,0,0,0,0]});
 assert.equal(x.ordinary,24800);assert.equal(x.additional,5000);assert.equal(x.amount,5960);
 const low=estimateCPF({ya:2026,age:30,status:'full',salary:0,months:12,bonus:100,override:null,monthlySalaries:[600,0,0,0,0,0,0,0,0,0,0,0]});
 assert.equal(low.amount,120);
});
