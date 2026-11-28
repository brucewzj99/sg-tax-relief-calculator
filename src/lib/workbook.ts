import JSZip from 'jszip';
import type {YA} from './rules';

export type WorkbookDetails = {
  ya: YA; age: number; employment: number; donationDeduction: number; earned: number;
  spouse: number; child: number; parent: number; cpf: number; topup: number; srs: number; ns: number;
  details: Array<[string, string | number]>;
};

const escapeXml = (value: string) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

// Only put values in IRAS cells whose meaning matches the calculator input.
export async function prefillWorkbook(template: ArrayBuffer | Uint8Array, data: WorkbookDetails): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(template);
  const read = async (path: string) => {
    const file = zip.file(path);
    if (!file) throw new Error(`Missing workbook part: ${path}`);
    return file.async('string');
  };
  let sheet = await read('xl/worksheets/sheet1.xml');
  const values: Record<string, number> = {H12:data.employment,H29:data.donationDeduction,H34:data.earned,H35:data.spouse,H36:data.child,H38:data.parent,H41:data.cpf,H43:data.topup,H44:data.srs,H45:data.ns};
  for (const [cell, value] of Object.entries(values)) {
    if (!Number.isFinite(value) || value < 0) throw new Error(`Invalid value for ${cell}`);
    const pattern = new RegExp(`<c\\b(?=[^>]*\\br="${cell}")[^>]*?(?:\\/>|>[\\s\\S]*?<\\/c>)`);
    const match = sheet.match(pattern);
    if (!match || !/^<c\b[^>]*\/>$/.test(match[0])) throw new Error(`Unexpected workbook cell ${cell}`);
    sheet = sheet.replace(pattern, match[0].replace('/>', `><v>${value}</v></c>`));
  }
  // H8 asks about age on 31 Dec 2012, not age in the selected income year.
  sheet = sheet.replace(/<c\b(?=[^>]*\br="H8")[^>]*>[\s\S]*?<\/c>/, `<c r="H8" s="15" t="inlineStr"><is><t>${data.age >= 60 + (data.ya - 1 - 2012) ? 'Yes' : 'No'}</t></is></c>`);
  // Remove cached formula results; Excel recalculates the original formulas on opening.
  sheet = sheet.replace(/<c\b(?![^>]*\/>)[^>]*>[\s\S]*?<\/c>/g, cell => cell.includes('<f') ? cell.replace(/<v(?:\s[^>]*)?>[\s\S]*?<\/v>|<v\s*\/>/g, '') : cell);
  zip.file('xl/worksheets/sheet1.xml', sheet);

  const rows: Array<[string, string | number]> = [
    ['Details entered in Youth Money Mojo', `YA ${data.ya} (income earned in ${data.ya-1})`],
    ['IRAS template', data.ya===2027 ? 'This is the YA 2026 template, used for a YA 2027 estimate. Review year-specific rules and rebates.' : 'Original YA 2026 template.'],
    ['Check before filing', 'Verify prefilled figures, relief eligibility and tax-year rules against your records and IRAS guidance.'],
    ['Review the result', 'Recalculate in Excel and check the result. This is an estimate.'],
    ['Fields copied', 'Only matching fields are copied into the IRAS sheet.'],
    ['Other income, reliefs and rebates', 'Enter these in their correct IRAS categories manually.'],
    ['Planned contributions', 'Hypothetical amounts are not included in the IRAS calculation.'],
    ...data.details,
  ];
  const rowXml = rows.map(([label,value], index) => {
    const row = index + 1;
    const a = `<c r="A${row}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(label)}</t></is></c>`;
    const b = typeof value === 'number' ? `<c r="B${row}"><v>${Number.isFinite(value) ? value : 0}</v></c>` : `<c r="B${row}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    return `<row r="${row}">${a}${b}</row>`;
  }).join('');
  zip.file('xl/worksheets/sheet2.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="42" customWidth="1"/><col min="2" max="2" width="90" customWidth="1"/></cols><sheetData>${rowXml}</sheetData></worksheet>`);
  let workbook = await read('xl/workbook.xml');
  workbook = workbook.replace('</sheets>', '<sheet name="Your inputs" sheetId="16" r:id="rId10"/></sheets>');
  workbook = workbook.replace(/<calcPr\b[^>]*\/>/, '<calcPr calcId="0" calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"/>');
  zip.file('xl/workbook.xml', workbook);
  let properties = await read('docProps/app.xml');
  properties = properties.replace('<vt:lpstr>Worksheets</vt:lpstr></vt:variant><vt:variant><vt:i4>1</vt:i4>', '<vt:lpstr>Worksheets</vt:lpstr></vt:variant><vt:variant><vt:i4>2</vt:i4>');
  properties = properties.replace('<TitlesOfParts><vt:vector size="3"', '<TitlesOfParts><vt:vector size="4"').replace('<vt:lpstr>Income Tax Calculator</vt:lpstr>', '<vt:lpstr>Income Tax Calculator</vt:lpstr><vt:lpstr>Your inputs</vt:lpstr>');
  zip.file('docProps/app.xml', properties);
  let rels = await read('xl/_rels/workbook.xml.rels');
  rels = rels.replace(/<Relationship\b[^>]*Type="[^"]*\/calcChain"[^>]*\/>/, '');
  rels = rels.replace('</Relationships>', '<Relationship Id="rId10" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>');
  zip.file('xl/_rels/workbook.xml.rels', rels);
  let types = await read('[Content_Types].xml');
  types = types.replace(/<Override\b[^>]*PartName="\/xl\/calcChain.xml"[^>]*\/>/, '').replace(/<Override\b[^>]*PartName="\/_xmlsignatures\/sig1.xml"[^>]*\/>/, '');
  types = types.replace('</Types>', '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
  zip.file('[Content_Types].xml', types);
  // An edited copy cannot retain the original package signature. VBA and its own signature are unchanged.
  zip.file('_rels/.rels', (await read('_rels/.rels')).replace(/<Relationship\b[^>]*Type="[^"]*\/digital-signature\/origin"[^>]*\/>/, ''));
  zip.remove('_xmlsignatures');
  zip.remove('xl/calcChain.xml');
  return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}
