export type SalaryInput = {
 annualMode: boolean;
 annualSalary: number;
 annualMonths: number;
 salary: number;
 months: number;
 monthlyMode: boolean;
 monthlySalaries: number[];
};

// Annual salary excludes bonuses. Spread it evenly across employed months
// for the CPF estimate, but keep the annual total exact.
export function resolveSalary(p: SalaryInput) {
 if (p.annualMode) {
  const months = Math.max(1, Math.min(12, Math.floor(p.annualMonths)));
  return { regularIncome: p.annualSalary, referenceSalary: p.annualSalary / months, months, monthlySalaries: undefined };
 }
 if (p.monthlyMode) {
  return { regularIncome: p.monthlySalaries.reduce((sum, v) => sum + v, 0), referenceSalary: p.salary,
   months: p.monthlySalaries.filter(v => v > 0).length, monthlySalaries: p.monthlySalaries };
 }
 return { regularIncome: p.salary * p.months, referenceSalary: p.salary, months: p.months, monthlySalaries: undefined };
}
