import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveSalary,type SalaryInput} from '../src/lib/income';
import {estimateCPF} from '../src/lib/cpf';
import {earnedRelief,estimateTax} from '../src/lib/tax';

const defaults: SalaryInput={annualMode:false,annualSalary:72000,annualMonths:12,salary:6000,months:12,monthlyMode:false,monthlySalaries:Array(12).fill(0)};
function calculate(input:SalaryInput,bonus:number){
 const income=resolveSalary(input);
 const employment=income.regularIncome+bonus;
 const cpf=estimateCPF({ya:2027,age:25,status:'full',salary:income.referenceSalary,months:income.months,bonus,override:null,monthlySalaries:income.monthlySalaries});
 const tax=estimateTax(employment,(cpf.amount??0)+earnedRelief(employment,25,false),0,0);
 return {employment,cpf:cpf.amount,tax:tax.payable};
}
test('annual and monthly input give identical tax and CPF for equal monthly salary and bonus',()=>{
 assert.deepEqual(calculate(defaults,6000),calculate({...defaults,annualMode:true},6000));
 assert.equal(calculate({...defaults,annualMode:true},6000).employment,78000);
});
test('part-year annual salary is not multiplied by months and uses monthly CPF ceilings',()=>{
 const annual={...defaults,annualMode:true,annualSalary:60000,annualMonths:6};
 const monthly={...defaults,salary:10000,months:6};
 assert.deepEqual(calculate(annual,10000),calculate(monthly,10000));
 assert.equal(resolveSalary(annual).referenceSalary,10000);
});
test('annual income ignores any saved individual monthly salary breakdown',()=>{
 const input={...defaults,annualMode:true,monthlyMode:true,monthlySalaries:Array(12).fill(1000)};
 assert.equal(resolveSalary(input).regularIncome,72000);
 assert.equal(resolveSalary(input).monthlySalaries,undefined);
 assert.equal(resolveSalary({...input,annualMode:false}).regularIncome,12000);
});
test('annual salary retains exact amount even when monthly average is fractional',()=>{
 const input={...defaults,annualMode:true,annualSalary:50000.01,annualMonths:7};
 assert.equal(resolveSalary(input).regularIncome,50000.01);
 assert.equal(resolveSalary(input).referenceSalary,50000.01/7);
});
test('zero annual salary and bonus-only income remain supported',()=>{
 const input={...defaults,annualMode:true,annualSalary:0};
 assert.equal(resolveSalary(input).referenceSalary,0);
 assert.equal(calculate(input,5000).employment,5000);
});
