export type YA = 2026 | 2027;
export type Status = 'full' | 'pr1' | 'pr2' | 'foreign';
export const RULES = {
  2026: {ow:7400, annual:102000, employee:[.2,.17,.115,.075,.05], year:2025},
  2027: {ow:8000, annual:102000, employee:[.2,.18,.125,.075,.05], year:2026},
} as const;
export const BRACKETS = [[20000,0],[30000,.02],[40000,.035],[80000,.07],[120000,.115],[160000,.15],[200000,.18],[240000,.19],[280000,.195],[320000,.2],[500000,.22],[1000000,.23],[Infinity,.24]] as const;
export const RELIEF_CAP=80000;
export const SOURCES={
 tax:'https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-residency-and-tax-rates/individual-income-tax-rates',
 relief:'https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-reliefs-rebates-and-deductions/tax-reliefs',
 cpf:'https://www.cpf.gov.sg/employer/employer-obligations/how-much-cpf-contributions-to-pay',
 topup:'https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-reliefs-rebates-and-deductions/tax-reliefs/central-provident-fund-(cpf)-cash-top-up-relief',
 srs:'https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/special-tax-schemes/srs-contributions',
 calculator:'https://www.iras.gov.sg/quick-links/calculators',
 ns:'https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-reliefs-rebates-and-deductions/tax-reliefs/nsman-relief-(self-wife-and-parent)',
 parent:'https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-reliefs-rebates-and-deductions/tax-reliefs/parent-relief-parent-relief-(disability)',
 spouse:'https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-reliefs-rebates-and-deductions/tax-reliefs/spouse-relief-spouse-relief-(disability)',
 child:'https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-reliefs-rebates-and-deductions/tax-reliefs/qualifying-child-relief-(qcr)-child-relief-(disability)'
};
