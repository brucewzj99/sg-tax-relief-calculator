import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import JSZip from 'jszip';
import {prefillWorkbook} from '../src/lib/workbook';

test('prefilled export preserves macros and writes correctly matched IRAS cells',async()=>{
 const original=await readFile('src/tax-calculator_residents_ya26.xlsm');
 const bytes=await prefillWorkbook(original,{ya:2026,age:73,employment:85000,donationDeduction:250,earned:8000,spouse:2000,child:4000,parent:9000,cpf:12000,topup:6000,srs:1000,ns:750,details:[['Other <income>',321],['Notes','A & B']]});
 const source=await JSZip.loadAsync(original), result=await JSZip.loadAsync(bytes);
 const get=async(name:string)=>{const f=result.file(name);assert.ok(f,name);return f.async('string')};
 assert.deepEqual(await result.file('xl/vbaProject.bin')!.async('uint8array'),await source.file('xl/vbaProject.bin')!.async('uint8array'));
 assert.deepEqual(await result.file('xl/vbaProjectSignature.bin')!.async('uint8array'),await source.file('xl/vbaProjectSignature.bin')!.async('uint8array'));
 const sheet=await get('xl/worksheets/sheet1.xml');
 for(const [cell,value] of Object.entries({H12:85000,H29:250,H34:8000,H35:2000,H36:4000,H38:9000,H41:12000,H43:6000,H44:1000,H45:750}))assert.match(sheet,new RegExp(`<c r="${cell}"[^>]*><v>${value}</v></c>`));
 assert.match(sheet,/<c r="H8"[^>]*><is><t>Yes<\/t>/);
 assert.match(sheet,/<c r="H52"[^>]*\/>/);
 assert.match(sheet,/<f>\+H12-H14<\/f>/);
 const detail=await get('xl/worksheets/sheet2.xml');assert.match(detail,/Other &lt;income&gt;/);assert.match(detail,/A &amp; B/);
 assert.match(await get('xl/workbook.xml'),/forceFullCalc="1"/);
 assert.equal(result.file('xl/calcChain.xml'),null);assert.equal(result.file('_xmlsignatures/sig1.xml'),null);
});
test('YA 2027 export uses the selected year and the age question refers to 2012',async()=>{
 const original=await readFile('src/tax-calculator_residents_ya26.xlsm');
 const base={ya:2027 as const,age:73,employment:62000,donationDeduction:0,earned:1000,spouse:0,child:0,parent:0,cpf:12400,topup:0,srs:0,ns:0,details:[]};
 for(const [age,answer] of [[73,'No'],[74,'Yes']] as const){
  const result=await JSZip.loadAsync(await prefillWorkbook(original,{...base,age}));
  assert.match(await result.file('xl/worksheets/sheet1.xml')!.async('string'),new RegExp(`<c r="H8"[^>]*><is><t>${answer}</t>`));
  const detail=await result.file('xl/worksheets/sheet2.xml')!.async('string');
  assert.match(detail,/YA 2027 \(income earned in 2026\)/);assert.match(detail,/YA 2026 template/);
 }
});
