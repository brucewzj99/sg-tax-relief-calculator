import {useEffect,useState,type ReactNode} from 'react';
import {RULES,SOURCES,BRACKETS,type YA,type Status} from './lib/rules';
import {estimateCPF,nonneg} from './lib/cpf';
import {resolveSalary} from './lib/income';
import {earnedRelief,estimateTax,taxBreakdown} from './lib/tax';
import logo from './logo/tax-calculator.png';
import youthMoneyMojoLogo from './logo/YouMoJo-BlackBG.png';
import irasWorkbook from './tax-calculator_residents_ya26.xlsm?url';
import {cap,childRelief,nsRelief,parentRelief,spouseRelief,srsLimit} from './lib/reliefs';
import {simulate} from './lib/optimiser';
import {prefillWorkbook,type WorkbookDetails} from './lib/workbook';

const fmt=(n:number)=>new Intl.NumberFormat('en-SG',{style:'currency',currency:'SGD',maximumFractionDigits:2,minimumFractionDigits:2}).format(n);
const pct=(n:number)=>Number((n*100).toFixed(2))+'%';
const n=(v:string)=>nonneg(Number(v));
function Money({label,value,onChange,max,hint,step=1}:{label:string;value:number;onChange:(v:number)=>void;max?:number;hint?:string;step?:number}){
 return <label className="field"><span>{label}</span><div className="number"><span>$</span><input type="number" min={0} max={max} step={step} value={value||''} placeholder="0" onChange={e=>onChange(max===undefined?n(e.target.value):cap(n(e.target.value),max))}/></div>{hint&&<small>{hint}</small>}</label>
}
function Toggle({label,checked,onChange}:{label:string;checked:boolean;onChange:(v:boolean)=>void}){
 return <div className="question"><span>{label}</span><div className="pill" role="group" aria-label={label}><button type="button" aria-pressed={!checked} onClick={()=>onChange(false)}>No</button><button type="button" aria-pressed={checked} onClick={()=>onChange(true)}>Yes</button></div></div>
}
function Row({label,value,sub}:{label:string;value:ReactNode;sub?:string}){
 return <div className="line"><div>{label}{sub&&<small>{sub}</small>}</div><strong>{value}</strong></div>
}
function Section({num,title,children}:{num:string;title:string;children:ReactNode}){
 return <section className="card"><div className="section-title"><span className="step">{num}</span><h2>{title}</h2></div>{children}</section>
}
function Link({href,children}:{href:string;children:ReactNode}){return <a href={href} target="_blank" rel="noreferrer">{children}</a>}
type Parent={eligible:boolean;disability:boolean;liveTogether:boolean;share:number};
const monthNames=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const blankParent:Parent={eligible:false,disability:false,liveTogether:false,share:100};
export default function App(){
 const [ya,setYa]=useState<YA>(2027),[salary,setSalary]=useState(0),[months,setMonths]=useState(12),[age,setAge]=useState(25),[status,setStatus]=useState<Status>('full');
 const [annualMode,setAnnualMode]=useState(false),[annualSalary,setAnnualSalary]=useState(0),[annualMonths,setAnnualMonths]=useState(12);
 const [monthlyMode,setMonthlyMode]=useState(false),[monthlyInitialized,setMonthlyInitialized]=useState(false),[monthlySalaries,setMonthlySalaries]=useState<number[]>(Array(12).fill(0)),[exportError,setExportError]=useState(''),[exporting,setExporting]=useState(false);
 const [preparedWorkbook,setPreparedWorkbook]=useState<{url:string;name:string;snapshot:string}|null>(null);
 useEffect(()=>()=>{if(preparedWorkbook)URL.revokeObjectURL(preparedWorkbook.url)},[preparedWorkbook]);
 const [resident,setResident]=useState(true),[bonusMode,setBonusMode]=useState<'months'|'amount'>('months'),[bonus,setBonus]=useState(0);
 const [cpfOverride,setCpfOverride]=useState<number|null>(null),[editCpf,setEditCpf]=useState(false),[disability,setDisability]=useState(false);
 const [enabled,setEnabled]=useState<Record<string,boolean>>({}),[ns,setNs]=useState('none'),[parents,setParents]=useState<Parent[]>([{...blankParent}]);
 const [spouseOK,setSpouseOK]=useState(false),[spouseDisabled,setSpouseDisabled]=useState(false),[childCount,setChildCount]=useState(0),[disabledChildren,setDisabledChildren]=useState(0),[childShare,setChildShare]=useState(100);
 const [selfPaid,setSelfPaid]=useState(0),[familyPaid,setFamilyPaid]=useState(0),[srsPaid,setSrsPaid]=useState(0),[donations,setDonations]=useState(0);
 const [otherIncome,setOtherIncome]=useState(0),[otherRelief,setOtherRelief]=useState(0),[rebates,setRebates]=useState(0),[all,setAll]=useState(false);
 const [selfPlan,setSelfPlan]=useState(0),[familyPlan,setFamilyPlan]=useState(0),[srsPlan,setSrsPlan]=useState(0);
 const on=(key:string)=>!!enabled[key],toggle=(key:string,v:boolean)=>setEnabled(old=>({...old,[key]:v}));
 const resetCpf=()=>{setCpfOverride(null);setEditCpf(false)};
 const salaryInput={annualMode,annualSalary,annualMonths,salary,months,monthlyMode,monthlySalaries};
 const income=resolveSalary(salaryInput);
 const referenceSalary=income.referenceSalary;
 const annualBonus=bonusMode==='months'?bonus*referenceSalary:bonus;
 const changeBonusMode=(mode:'months'|'amount')=>{if(mode===bonusMode)return;if(mode==='months'&&!referenceSalary)return;setBonus(mode==='amount'?annualBonus:bonus/referenceSalary);setBonusMode(mode);resetCpf()};
 const changeIncomeMode=(annual:boolean)=>{
  if(annual===annualMode)return;
  const monthly=resolveSalary({...salaryInput,annualMode:false});
  let nextReference:number;
  if(annual){
   const nextMonths=Math.max(1,monthly.months);
   setAnnualSalary(monthly.regularIncome);setAnnualMonths(nextMonths);
   nextReference=monthly.regularIncome/nextMonths;
  }else if(annualSalary===monthly.regularIncome&&annualMonths===Math.max(1,monthly.months)){
   // Restore the previous monthly breakdown if annual salary and months were unchanged.
   nextReference=monthly.referenceSalary;
  }else{
   nextReference=annualSalary/annualMonths;
   setSalary(nextReference);setMonths(annualMonths);setMonthlyMode(false);setMonthlyInitialized(false);
  }
  // Preserve bonus dollars when the reference salary changes.
  if(bonusMode==='months'&&bonus!==0&&nextReference!==referenceSalary){setBonus(annualBonus);setBonusMode('amount')}
  setAnnualMode(annual);resetCpf();
 };
 const employment=income.regularIncome+annualBonus;
 const cpf=estimateCPF({ya,age,status,salary:referenceSalary,months:income.months,bonus:annualBonus,override:cpfOverride,monthlySalaries:income.monthlySalaries});
 const earned=earnedRelief(employment,age,disability);
 const self=on('topup')&&status!=='foreign'?cap(selfPaid,8000):0,family=on('topup')&&status!=='foreign'?cap(familyPaid,8000):0,srs=on('srs')?cap(srsPaid,srsLimit(status)):0;
 const reliefItems=[
  {label:'Employee CPF relief',amount:cpf.amount||0},
  {label:'Earned income relief',amount:earned},
  {label:'NSman relief',amount:on('ns')&&status==='full'?nsRelief(ns):0},
  {label:'Parent relief',amount:on('parent')?parents.reduce((a,p)=>a+parentRelief(p),0):0},
  {label:'Spouse relief',amount:on('spouse')?spouseRelief(spouseOK,spouseDisabled):0},
  {label:'Child relief',amount:on('child')?childRelief(childCount,disabledChildren,childShare):0},
  {label:'CPF cash top-up (self)',amount:self},
  {label:'CPF cash top-up (family)',amount:family},
  {label:'SRS relief',amount:srs},
  {label:'Other verified personal reliefs',amount:on('advanced')?otherRelief:0}
 ];
 const rawRelief=reliefItems.reduce((a,b)=>a+b.amount,0);
 const rebate=on('advanced')?rebates:0;
 const result=estimateTax(employment+(on('advanced')?otherIncome:0),rawRelief,on('donations')?donations:0,rebate);
 const valid=resident&&cpf.amount!==null;
 const selfMax=status==='foreign'?0:8000-self,familyMax=status==='foreign'?0:8000-family,srsMax=srsLimit(status)-srs;
 const plan=simulate({chargeable:result.chargeable,headroom:result.headroom,rebates:rebate,self:selfPlan,family:familyPlan,srs:srsPlan,selfMax,familyMax,srsMax});
 const plannedChargeable=Math.max(0,result.chargeable-plan.used);
 const plannedIndex=BRACKETS.findIndex(b=>plannedChargeable<=b[0]);
 const nextRelief=plannedIndex>0?plannedChargeable-BRACKETS[plannedIndex-1][0]:0;
 const setParent=(i:number,p:Partial<Parent>)=>setParents(old=>old.map((v,j)=>i===j?{...v,...p}:v));
 const selectedCount=Object.values(enabled).filter(Boolean).length;
 const canReachNext=nextRelief>0&&plan.used+nextRelief<=plan.capacity;
 const exportSnapshot=JSON.stringify({ya,salary,months,annualMode,annualSalary,annualMonths,age,status,resident,bonusMode,bonus,cpfOverride,disability,enabled,ns,parents,spouseOK,spouseDisabled,childCount,disabledChildren,childShare,selfPaid,familyPaid,srsPaid,donations,otherIncome,otherRelief,rebates,monthlyMode,monthlySalaries,selfPlan,familyPlan,srsPlan});
 function chooseTarget(){let left=plan.used+nextRelief;const a=Math.min(left,selfMax);left-=a;const b=Math.min(left,familyMax);left-=b;setSelfPlan(a);setFamilyPlan(b);setSrsPlan(Math.min(left,srsMax))}
 async function downloadPrefilled(){
  setExportError('');setExporting(true);
  try{
   const details:WorkbookDetails['details']=[
    ['Assessment year',ya],['Income year',RULES[ya].year],['Tax resident',resident?'Yes':'No'],['CPF profile',status],['Age at year end',age],
    ['Salary input mode',annualMode?'Annual salary':monthlyMode?'Individual months':'Monthly salary'],['Gross annual salary (excluding bonus)',income.regularIncome],['Reference monthly salary',referenceSalary],['Months employed',income.months],
    ...monthNames.map((month,i):[string,string|number]=>[month+' salary',income.monthlySalaries?income.monthlySalaries[i]:'Not specified']),
    ['Bonus input unit',bonusMode],['Bonus input',bonus],['Annual bonus',annualBonus],['Annual employment income',employment],
    ['Employee CPF relief',cpf.amount??0],['CPF amount source',cpfOverride===null?'Automatic estimate':'User override'],['Disability earned income relief',disability?'Yes':'No'],['Earned income relief',earned],
    ['NS relief enabled',on('ns')?'Yes':'No'],['NS category',ns],['NS relief',reliefItems[2].amount],
    ['Parent relief enabled',on('parent')?'Yes':'No'],...parents.flatMap((p,i):Array<[string,string|number]>=>[[`Parent ${i+1} eligible`,p.eligible?'Yes':'No'],[`Parent ${i+1} disability`,p.disability?'Yes':'No'],[`Parent ${i+1} living together`,p.liveTogether?'Yes':'No'],[`Parent ${i+1} share (%)`,p.share]]),['Parent relief',reliefItems[3].amount],
    ['Spouse relief enabled',on('spouse')?'Yes':'No'],['Spouse eligible',spouseOK?'Yes':'No'],['Spouse disability',spouseDisabled?'Yes':'No'],['Spouse relief',reliefItems[4].amount],
    ['Child relief enabled',on('child')?'Yes':'No'],['Eligible children',childCount],['Eligible children with disability',disabledChildren],['Child share (%)',childShare],['Child relief',reliefItems[5].amount],
    ['Eligible self CPF top-ups already made',self],['Eligible family CPF top-ups already made',family],['Eligible SRS already made',srs],['Qualifying donations',on('donations')?donations:0],['Donation deduction',result.deduction],
    ['Other net taxable income (classify manually)',on('advanced')?otherIncome:0],['Other verified reliefs (classify manually)',on('advanced')?otherRelief:0],['Verified rebates (classify manually)',rebate],
    ['Planned self CPF top-up (hypothetical)',Math.min(selfPlan,selfMax)],['Planned family CPF top-up (hypothetical)',Math.min(familyPlan,familyMax)],['Planned SRS (hypothetical)',Math.min(srsPlan,srsMax)],
    ['Page estimate: chargeable income before plan',result.chargeable],['Page estimate: tax payable before plan',result.payable],['Page estimate: tax payable after plan',plan.after]
   ];
   const response=await fetch(irasWorkbook);if(!response.ok)throw new Error('The workbook template could not be loaded.');
   const bytes=await prefillWorkbook(await response.arrayBuffer(),{ya,age,employment,donationDeduction:result.deduction,earned,spouse:reliefItems[4].amount,child:reliefItems[5].amount,parent:reliefItems[3].amount,cpf:cpf.amount??0,topup:self+family,srs,ns:reliefItems[2].amount,details});
   const blob=new Blob([new Uint8Array(bytes)],{type:'application/vnd.ms-excel.sheet.macroEnabled.12'});const url=URL.createObjectURL(blob);const name=`iras-tax-calculator-ya${ya}-prefilled.xlsm`;
   setPreparedWorkbook({url,name,snapshot:exportSnapshot});
   const link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();
  }catch(error){setExportError(error instanceof Error?error.message:'Unable to create workbook.');}finally{setExporting(false)}
 }
 return <><header className="nav"><div className="brand"><img className="logo" src={logo} alt=""/><span>SG Tax Relief <small>INCOME TAX CALCULATOR</small></span></div><nav className="nav-links" aria-label="Related links"><Link href="https://expensetracker.fyi/">Expense tracker directory ↗</Link><Link href="https://github.com/brucewzj99/sg-tax-relief-calculator">Open source ↗</Link></nav></header>
 <main><div className="hero"><div className="eyebrow">SINGAPORE PERSONAL FINANCE / TAX</div><h1>Singapore income tax<br/><em>relief calculator.</em></h1><p>Estimate your Singapore resident income tax for YA 2027 or YA 2026, check eligible reliefs and compare CPF cash top-up and SRS scenarios. No sign-up; financial inputs stay in your browser.</p><div className="year-row"><label>Year of Assessment <select value={ya} onChange={e=>{setYa(Number(e.target.value) as YA);resetCpf();setSelfPlan(0);setFamilyPlan(0);setSrsPlan(0)}}><option value={2027}>YA 2027</option><option value={2026}>YA 2026</option></select></label><span>Income earned in {RULES[ya].year}</span></div></div>
 <div className="layout"><div className="column">
 <Section num="01" title="Your income"><p className="muted">Start with your gross pay, before CPF deductions.</p><div className="section-grid"><div>
 <div className="field"><div className="labelrow"><span>Salary input</span><div className="pill" role="group" aria-label="Salary input frequency"><button type="button" aria-pressed={!annualMode} onClick={()=>changeIncomeMode(false)}>Monthly</button><button type="button" aria-pressed={annualMode} onClick={()=>changeIncomeMode(true)}>Annual</button></div></div></div>
 {annualMode?<Money label="Annual gross salary (excluding bonus)" value={annualSalary} step={0.01} onChange={v=>{setAnnualSalary(v);resetCpf()}} hint="Enter total salary earned during the income year before employee CPF. Enter AWS and bonuses separately."/>:<Money label={monthlyMode?"Reference monthly salary (used for bonus months)":"Monthly gross salary"} value={salary} step={0.01} onChange={v=>{setSalary(v);resetCpf()}}/>}
 <div className="field"><div className="labelrow"><span>Annual bonus (including AWS)</span><div className="pill" role="group" aria-label="Bonus input unit"><button aria-pressed={bonusMode==='months'} disabled={bonusMode==='amount'&&!referenceSalary} onClick={()=>changeBonusMode('months')}>Months</button><button aria-pressed={bonusMode==='amount'} onClick={()=>changeBonusMode('amount')}>S$</button></div></div><div className="number"><span>{bonusMode==='months'?'mo.':'$'}</span><input aria-label="Annual bonus" type="number" min={0} step="any" value={bonus||''} placeholder="0" onChange={e=>{setBonus(n(e.target.value));resetCpf()}}/></div><small>Estimated bonus: {fmt(annualBonus)}</small></div>
 {annualMode?<><label className="field">Months employed<input type="number" min={1} max={12} value={annualMonths} onChange={e=>{setAnnualMonths(Math.max(1,Math.floor(cap(n(e.target.value),12))));resetCpf()}}/><small>Estimated monthly salary: {fmt(referenceSalary)}. Used for CPF and bonus months. Annual salary is not multiplied by months employed.</small></label><small>CPF assumes equal pay across these months. Use Monthly mode with individual months or enter your actual eligible CPF if pay varies. Editing annual salary or months and switching back converts the figures to a constant monthly salary.</small></>:!monthlyMode&&<label className="field">Months employed<input type="number" min={0} max={12} value={months} onChange={e=>{setMonths(Math.floor(cap(n(e.target.value),12)));resetCpf()}}/></label>}
 {!annualMode&&<details><summary>Monthly salary settings <span>Optional</span></summary><Toggle label="Enter a different salary for each month?" checked={monthlyMode} onChange={v=>{if(v&&!monthlyInitialized){setMonthlySalaries(monthNames.map((_,i)=>i<months?salary:0));setMonthlyInitialized(true)}setMonthlyMode(v);resetCpf()}}/>{monthlyMode&&<><small>Enter gross salary for each month; use $0 for months without employment. Bonus months use the reference monthly salary above.</small><div className="month-grid">{monthNames.map((month,i)=><Money key={month} label={month} value={monthlySalaries[i]} onChange={v=>{setMonthlySalaries(old=>old.map((w,j)=>j===i?v:w));resetCpf()}}/>)}</div></>}</details>}</div><div>
 <label className="field">Age at 31 Dec {RULES[ya].year}<input type="number" min={0} max={120} value={age} onChange={e=>{setAge(Math.floor(cap(n(e.target.value),120)));resetCpf()}}/></label>
 <label className="field">CPF contribution profile<select value={status} onChange={e=>{setStatus(e.target.value as Status);resetCpf();setSelfPlan(0);setFamilyPlan(0);setSrsPlan(0)}}><option value="full">Citizen / PR on full rates</option><option value="pr1">PR in first year — graduated rates</option><option value="pr2">PR in second year — graduated rates</option><option value="foreign">Foreigner (no compulsory CPF)</option></select></label>
 <Toggle label="Singapore tax resident for this YA?" checked={resident} onChange={setResident}/>
 {!resident&&<p className="notice">This tool supports resident taxation only. See <Link href={SOURCES.tax}>IRAS non-resident rates</Link>.</p>}
 <div className="summary"><Row label="Annual employment income" value={fmt(employment)}/></div></div></div></Section>
 <Section num="02" title="Your tax reliefs"><p className="muted">We calculate the common reliefs automatically. Optional reliefs start at No.</p><div className="section-grid"><div>
 <div className="line"><div>Employee CPF relief<small>{cpf.rate===null?'(Enter your actual eligible employee CPF)':status==='foreign'?'(No compulsory CPF)': '('+pct(cpf.rate)+' employee rate; wage ceilings apply)'}</small></div><div className="align-right"><strong>{cpf.amount===null?'Required':fmt(cpf.amount)}</strong>{status!=='foreign'&&<button className="textbutton" onClick={()=>setEditCpf(!editCpf)}>{editCpf?'Close':'Edit'}</button>}</div></div>
 {(editCpf||cpf.amount===null)&&status!=='foreign'&&<div className="inset"><Money label="Actual eligible annual employee CPF" value={cpfOverride??cpf.automatic??0} onChange={setCpfOverride} hint="Use employee contributions only, excluding employer CPF and cash top-ups."/><div className="actions"><button onClick={resetCpf}>Reset to automatic</button><button className="primary" onClick={()=>{if(cpfOverride===null)setCpfOverride(cpf.automatic??0);setEditCpf(false)}}>Apply</button></div></div>}
 <small className="muted">Automatic estimate assumes one employer, a constant CPF rate, and bonus paid in the last month with salary. If you turned 55, 60, 65 or 70, changed PR year or employers, enter your actual eligible CPF contributions.</small>
 <Row label="Earned income relief" value={fmt(earned)} sub="(Based on age and eligible earned income)"/>
 <details><summary>Discover additional tax reliefs <span>{selectedCount?selectedCount+' selected':'Optional'}</span></summary><p className="muted">Only open the questions relevant to you. Confirm eligibility for the selected income year.</p>
 <Toggle label="Eligible for higher disability earned income relief?" checked={disability} onChange={setDisability}/>
 <Toggle label="Are you eligible for NSman relief?" checked={on('ns')} onChange={v=>toggle('ns',v)}/>
 {on('ns')&&<div className="inset">{status!=='full'?<p>NSman relief is not calculated for this profile. Use verified other relief if applicable.</p>:<><label className="field">Eligible NSman category<select value={ns} onChange={e=>setNs(e.target.value)}><option value="none">Choose an eligible category</option><option value="regularNo">Self — non-key, no NS activity</option><option value="regularYes">Self — non-key, NS activity</option><option value="keyNo">Self — key appointment, no NS activity</option><option value="keyYes">Self — key appointment, NS activity</option><option value="wife">Eligible NSman wife</option><option value="parent">Eligible NSman parent</option></select></label><small>Confirm citizenship and eligibility for the relevant NS work year. <Link href={SOURCES.ns}>IRAS conditions</Link></small><Row label="Estimated relief" value={fmt(nsRelief(ns))}/></>}</div>}
 <Toggle label="Do you support a parent or grandparent?" checked={on('parent')} onChange={v=>toggle('parent',v)}/>
 {on('parent')&&<div className="inset">{parents.map((p,i)=><div className="dependent" key={i}><strong>Dependant {i+1}</strong><small>Check age 55+, Singapore residence, annual income no more than $8,000 (age/income exceptions for qualifying disability), and at least $2,000 support if not staying together. Check incompatible family claims.</small><Toggle label="I confirm all IRAS eligibility conditions" checked={p.eligible} onChange={v=>setParent(i,{eligible:v})}/>{p.eligible&&<><Toggle label="Qualifying disability?" checked={p.disability} onChange={v=>setParent(i,{disability:v})}/><Toggle label="Living with a claimant?" checked={p.liveTogether} onChange={v=>setParent(i,{liveTogether:v})}/><label className="field">Your agreed share (%)<input type="number" min={0} max={100} value={p.share} onChange={e=>setParent(i,{share:cap(n(e.target.value),100)})}/></label><Row label="Estimated relief" value={fmt(parentRelief(p))}/></>}{i>0&&<button className="textbutton" onClick={()=>setParents(old=>old.filter((_,j)=>j!==i))}>Remove dependant</button>}</div>)}{parents.length<2&&<button onClick={()=>setParents(old=>[...old,{...blankParent}])}>+ Add second dependant</button>}<small><Link href={SOURCES.parent}>IRAS parent relief conditions</Link></small></div>}
 <Toggle label="Do you support a dependant spouse?" checked={on('spouse')} onChange={v=>toggle('spouse',v)}/>
 {on('spouse')&&<div className="inset"><Toggle label="Qualifying disability?" checked={spouseDisabled} onChange={setSpouseDisabled}/><small>Confirm support, marriage or qualifying maintenance, no conflicting claim and spouse income ≤ $8,000 unless disability exception applies.</small><Toggle label="I confirm all IRAS conditions" checked={spouseOK} onChange={setSpouseOK}/><Row label="Estimated relief" value={fmt(spouseRelief(spouseOK,spouseDisabled))}/><small><Link href={SOURCES.spouse}>IRAS spouse relief conditions</Link></small></div>}
 <Toggle label="Do you have eligible children?" checked={on('child')} onChange={v=>toggle('child',v)}/>
 {on('child')&&<div className="inset"><small>Enter only children meeting IRAS age/study, support, income and relationship conditions. Do not count the same child twice. Use advanced inputs for WMCR and other eligible family reliefs.</small><div className="fields"><label className="field">Qualifying children<input type="number" min={0} max={20} value={childCount} onChange={e=>setChildCount(Math.floor(cap(n(e.target.value),20)))}/></label><label className="field">Qualifying disability<input type="number" min={0} max={20} value={disabledChildren} onChange={e=>setDisabledChildren(Math.floor(cap(n(e.target.value),20)))}/></label></div><label className="field">Your agreed share for each child (%)<input type="number" min={0} max={100} value={childShare} onChange={e=>setChildShare(cap(n(e.target.value),100))}/></label><Row label="Estimated relief" value={fmt(childRelief(childCount,disabledChildren,childShare))}/><small><Link href={SOURCES.child}>IRAS child relief conditions</Link></small></div>}
 </details>
 </div><div><details><summary>Contributions & donations <span>Already made</span></summary><p className="muted">Only include eligible contributions made during {RULES[ya].year}, not planned amounts.</p>
 {status!=='foreign'&&<><Toggle label="Made eligible CPF cash top-ups?" checked={on('topup')} onChange={v=>toggle('topup',v)}/>{on('topup')&&<div className="inset"><Money label="Eligible self cash top-ups" max={8000} value={selfPaid} onChange={setSelfPaid}/><Money label="Eligible family cash top-ups" max={8000} value={familyPaid} onChange={setFamilyPaid}/><small>Check FRS/BHS headroom, family eligibility, cash-only top-ups and exclude MRSS{ya===2027?' / MMSS':''} matching grants. <Link href={SOURCES.topup}>IRAS conditions</Link></small></div>}</>}
 <Toggle label="Contributed to SRS?" checked={on('srs')} onChange={v=>toggle('srs',v)}/>{on('srs')&&<div className="inset"><Money label="Eligible SRS contributions" value={srsPaid} max={srsLimit(status)} onChange={setSrsPaid}/><small><Link href={SOURCES.srs}>IRAS SRS conditions</Link></small></div>}
 <Toggle label="Made qualifying donations?" checked={on('donations')} onChange={v=>toggle('donations',v)}/>{on('donations')&&<div className="inset"><Money label="Qualifying donation amount" value={donations} onChange={setDonations}/><Row label="Estimated deduction (250%)" value={fmt(donations*2.5)}/><small>Only eligible tax-deductible donations; separate from the personal relief cap.</small></div>}</details>
 <details><summary>Advanced inputs <span>Optional</span></summary><Toggle label="Include other verified income, reliefs or rebates?" checked={on('advanced')} onChange={v=>toggle('advanced',v)}/>{on('advanced')&&<div className="inset"><Money label="Other net taxable income" value={otherIncome} onChange={setOtherIncome} hint="Non-employment income after allowable expenses; no self-employed CPF calculation."/><Money label="Other verified personal reliefs" value={otherRelief} max={80000} onChange={setOtherRelief} hint="Do not duplicate reliefs already included."/><Money label="Verified tax rebates available" value={rebates} onChange={setRebates} hint="E.g. Parenthood Tax Rebate balance. Not a personal relief."/></div>}</details>
 <div className="summary">{reliefItems.slice(2).filter(x=>x.amount>0).map(x=><Row key={x.label} label={x.label} value={fmt(x.amount)}/>)}<Row label="Total personal reliefs" value={fmt(result.allowed)} sub="($80,000 overall cap)"/>{rawRelief>80000&&<p className="notice">Relief cap reached. Excess reliefs do not reduce tax.</p>}</div>
 </div></div></Section></div>
 <div className="column results">
 <Section num="03" title="Your estimated tax">{!valid?<p className="notice">Confirm tax residency and enter actual CPF where required to see a tax estimate.</p>:<div className="section-grid"><div><div className="tax-hero" aria-live="polite"><span>Estimated tax payable · YA {ya}</span><strong>{fmt(result.payable)}</strong><div className="metrics"><div><small>Monthly provision</small><b>{fmt(result.payable/12)}</b></div><div><small>Marginal tax rate</small><b>{pct(BRACKETS[result.index][1])}</b></div></div></div>
 <div className="breakdown"><Row label="Gross taxable income" value={fmt(result.gross)}/><Row label="Personal reliefs" value={'−'+fmt(result.allowed)}/>{result.deduction>0&&<Row label="Donation deduction" value={'−'+fmt(result.deduction)}/>}<Row label="Chargeable income" value={fmt(result.chargeable)}/><Row label="Effective tax rate (gross)" value={pct(result.gross?result.payable/result.gross:0)}/></div>
 </div><div><h3>Tax per bracket</h3><p className="muted">Only the income within each bracket is taxed at that rate.</p>
 {result.breakdown.filter((_,i)=>all||i<=result.index+1).map((b,i)=><div className={'band '+(i===result.index?'current':'')} key={b.min}><div className="band-top"><span>{b.max===Infinity?'Above '+fmt(b.min):fmt(b.min)+' – '+fmt(b.max)} {i===result.index&&<span className="tag">Current</span>}</span><b>{pct(b.rate)}</b></div><div className="track"><div style={{width:(b.max===Infinity?(b.amount?100:0):100*b.amount/(b.max-b.min))+'%'}}/></div><div className="band-bottom"><span>Taxed: {fmt(b.amount)}</span><strong>{fmt(b.tax)}</strong></div></div>)}
 <button className="textbutton" onClick={()=>setAll(!all)}>{all?'Show fewer brackets':'View all tax brackets'}</button><Row label="Tax before rebates" value={fmt(result.beforeRebates)}/>{rebate>0&&<Row label="Applied rebates" value={fmt(Math.min(rebate,result.beforeRebates))}/>}<small>Estimate before any future unannounced rebates. <Link href={SOURCES.tax}>IRAS tax rates</Link></small></div></div>}</Section>
 <Section num="04" title="Reduce your tax">{!valid?<p className="muted">Complete your income details first.</p>:result.payable===0?<p className="notice">No estimated tax is payable. Extra contributions would not reduce this tax bill.</p>:<div className="section-grid"><div>
 <div className="target"><span className="eyebrow">NEXT TAX BRACKET · AFTER PLAN</span><h3>{pct(BRACKETS[plannedIndex][1])} → {pct(BRACKETS[Math.max(0,plannedIndex-1)][1])}</h3><p>Further eligible relief needed: <b>{fmt(nextRelief)}</b></p><small>{nextRelief===0?'You are already in the lowest bracket.':nextRelief>result.headroom-plan.used?'The personal relief cap prevents reaching this target through reliefs alone.':'A lower bracket does not change the tax rate on your earlier income.'}</small></div>
 <p className="muted">{ya===2026?'Historical scenario only — 2025 contribution deadline has passed.':'Compare hypothetical additional contributions for 2026. Confirm eligibility and deadlines before transferring cash.'}</p>
 <p className="muted">Planning assumes the full eligible limits are available, less contributions already entered: up to $8,000 each for self and family CPF top-ups, and the applicable SRS limit. Actual eligibility, account limits, matching grants and the $80,000 relief cap can reduce your relief. Check <Link href={SOURCES.topup}>CPF top-up rules</Link> and <Link href={SOURCES.srs}>SRS conditions</Link> before contributing.</p>
 <h3>Try a contribution plan</h3>
 {([{label:'CPF cash top-up — self',max:selfMax,v:selfPlan,set:setSelfPlan},{label:'CPF cash top-up — family',max:familyMax,v:familyPlan,set:setFamilyPlan},{label:'SRS contribution',max:srsMax,v:srsPlan,set:setSrsPlan}]).map(x=><div className="slider-field" key={x.label}><div className="labelrow"><label htmlFor={x.label}>{x.label}</label><div className="plan-number"><span>$</span><input id={x.label} aria-label={x.label+' amount'} type="number" min={0} max={x.max} step="any" disabled={!x.max} value={Math.min(x.v,x.max)||''} placeholder="0" onChange={e=>x.set(cap(n(e.target.value),x.max))}/></div></div><input aria-label={x.label+' slider'} type="range" min={0} max={x.max||1} step="1" disabled={!x.max} value={Math.min(x.v,x.max)} onChange={e=>x.set(n(e.target.value))}/><small>Assumed remaining limit: {fmt(x.max)}</small></div>)}
 <div className="actions"><button disabled={!canReachNext} onClick={chooseTarget}>Reach lower bracket</button><button onClick={()=>{setSelfPlan(0);setFamilyPlan(0);setSrsPlan(0)}}>Reset plan</button></div>
 <small>Target button illustrates CPF first, then family, then SRS; it is not a recommended priority. Adjust to suit your liquidity needs.</small>
 {!canReachNext&&nextRelief>0&&<small>The assumed limits or overall relief cap are insufficient for the next bracket. Smaller contributions may still save tax.</small>}
 </div><div><div className="plan-results"><Row label="Tax before" value={fmt(plan.before)}/><Row label="Tax after" value={fmt(plan.after)}/><Row label="Cash committed" value={fmt(plan.cash)}/><Row label="Tax-saving relief used" value={fmt(plan.used)}/><div className="saving"><small>Potential tax savings</small><strong>{fmt(plan.saved)}</strong><span>{fmt(plan.cash?100*plan.saved/plan.cash:0)} saved per $100 committed</span></div></div>
 <h3>Tax per bracket after your plan</h3><p className="muted">Based on chargeable income of {fmt(plannedChargeable)} after the planned relief. Tax by bracket is before rebates.</p>
 {taxBreakdown(plannedChargeable).filter((_,i)=>i<=Math.max(result.index,plannedIndex)+1).map((b,i)=><div className={'band '+(i===plannedIndex?'current':'')} key={b.min}><div className="band-top"><span>{b.max===Infinity?'Above '+fmt(b.min):fmt(b.min)+' – '+fmt(b.max)} {i===plannedIndex&&<span className="tag">After plan</span>}</span><b>{pct(b.rate)}</b></div><div className="track"><div style={{width:(b.max===Infinity?(b.amount?100:0):100*b.amount/(b.max-b.min))+'%'}}/></div><div className="band-bottom"><span>Taxed: {fmt(b.amount)}</span><strong>{fmt(b.tax)}</strong></div></div>)}
 {plan.cash>plan.used&&<p className="notice">Some of the planned contribution gives no additional relief due to the cap or chargeable income.</p>}
 <p className="muted">CPF top-ups are generally irreversible. SRS funds have withdrawal restrictions and potential future tax. Do not contribute solely to reduce your tax bill if you need the cash.</p></div></div>}</Section>
 </div></div>
 <section className="card" aria-labelledby="how-to-use"><h2 id="how-to-use">How do I estimate my Singapore income tax?</h2>
 <ol><li>Choose the assessment year: YA 2027 uses 2026 income; YA 2026 uses 2025 income.</li><li>Enter gross employment income and bonus, then check your CPF profile and actual contributions.</li><li>Select only reliefs you qualify for, and add other verified amounts if needed.</li><li>Review estimated tax by bracket, then compare hypothetical CPF top-ups and SRS contributions separately from amounts already made.</li></ol>
 <h3>What's the difference between tax relief and tax saved?</h3><p>Try changing a contribution under “Reduce your tax” and compare the before-and-after estimate. The calculator shows the cash committed and estimated tax saved separately, so you can weigh the cash commitment rather than just aiming for a lower bracket.</p>
 <h3>Can I use this to file my income tax?</h3><p>Use this as a planning estimate, then check the official <Link href={SOURCES.tax}>IRAS tax rates</Link>, <Link href={SOURCES.relief}>relief conditions</Link> and your records. For further checks, download the workbook below. It is not an official assessment.</p></section>
 <section className="workbook"><div><h2>IRAS income tax calculator · YA {ya}</h2><p>Export a prefilled copy for {RULES[ya].year} income. Matching figures are entered in the IRAS sheet; your details and hypothetical plans appear on a separate “Your inputs” sheet. Classify other income, reliefs and rebates manually in the IRAS sheet.</p><div className="notice"><strong>Check before filing:</strong> Verify the prefilled figures, relief eligibility and applicable tax-year rules against your records and IRAS guidance. Recalculate the workbook in Excel and review the result; this is an estimate.</div>{ya===2027&&<small>This uses the IRAS YA 2026 template for your YA 2027 estimate; its original year labels remain. Check year-specific rules and rebates.</small>}<small>Editing removes the original document signature; the VBA project is preserved.</small>{!valid&&<small>Confirm tax residency and complete required CPF details before exporting.</small>}{exportError&&<p className="notice" role="alert">{exportError}</p>}</div><div className="workbook-actions"><button className="primary" disabled={!valid||exporting} onClick={downloadPrefilled}>{exporting?'Preparing…':'Download prefilled workbook'}</button>{preparedWorkbook?.snapshot===exportSnapshot&&<a href={preparedWorkbook.url} download={preparedWorkbook.name}>Download prepared workbook again</a>}<a href={irasWorkbook} download="tax-calculator_residents_ya26.xlsm">Download original workbook</a></div></section>
 <footer><div className="footer-brand"><img src={youthMoneyMojoLogo} alt=""/><b>By Youth Money Mojo SG</b></div><p>Free, independent and open source. All calculations run in your browser; inputs are not stored or sent to a server. Estimates only, not financial or tax advice. Not affiliated with IRAS or CPF Board.</p><div className="footer-links"><Link href={SOURCES.calculator}>Official IRAS calculator</Link><Link href={SOURCES.cpf}>CPF contribution rules</Link><Link href={SOURCES.relief}>IRAS relief rules</Link><Link href="https://expensetracker.fyi/">Expense tracker directory</Link><Link href="https://linktr.ee/youthmoneymojosg">Youth Money Mojo links</Link><Link href="https://github.com/brucewzj99/sg-tax-relief-calculator">Source code</Link></div><small>YA 2027 is a planning estimate; review the published rules and any new rebates before filing.</small></footer>
 </main></>
}
