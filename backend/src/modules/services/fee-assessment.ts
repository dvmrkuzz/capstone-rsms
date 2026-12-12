import { DocumentType } from '../../database/entities/document-type.entity';

/**
 * Price of one documentary stamp, per Request Form FM-BUC-REG-056 (Rev. 03,
 * effective 2 May 2024). This is a single institutional rate rather than a
 * per-document value, so it is held here as one constant. A change to the
 * rate is a one-line change; see the recommendation in Chapter 7 on moving
 * institutional rates into a configurable settings table.
 */
export const DOCUMENTARY_STAMP_FEE = 30.0;

export interface FeeLine {
  label: string;
  detail: string;
  amount: number;
}

export interface Assessment {
  lines: FeeLine[];
  total: number;
  /** True when the total cannot be final at request time. */
  indicative: boolean;
  note: string | null;
}

/**
 * Works out what a requester will need to pay at the cashier.
 *
 * This is an assessment of fees, not a receipt: the system does not accept
 * payment, and the Official Receipt is issued by the cashier of the
 * Registrar's Office.
 *
 * A document charged per page cannot be assessed finally at the kiosk,
 * because the page count is only certain once the record has been retrieved.
 * Such an assessment is returned with indicative set to true.
 */
/**
 * The document-type fields the assessment reads. The two nullable columns
 * are typed as possibly missing, because rows loaded from older data (and
 * test fixtures) may not carry them.
 */
export type FeeSource = Pick<DocumentType, 'name' | 'fee' | 'pagesBased'> & {
  expressFee?: DocumentType['expressFee'];
  documentaryStamps?: DocumentType['documentaryStamps'] | null;
};

function copiesLabel(copies: number): string {
  return `${copies} cop${copies === 1 ? 'y' : 'ies'}`;
}

/** Page count to charge, or null while it is still unknown. */
function knownPages(pages: number | null): number | null {
  return pages && pages > 0 ? pages : null;
}

// Express pricing applies only where the Registrar offers an express rate
// for the document. Where it does not, the regular rate stands and the
// assessment must say so rather than describe the charge as express.
function expressRateApplies(documentType: FeeSource, isExpress: boolean): boolean {
  return (
    isExpress &&
    documentType.expressFee !== null &&
    documentType.expressFee !== undefined
  );
}

function documentLine(
  documentType: FeeSource,
  copies: number,
  pages: number | null,
  unitFee: number,
  lane: string,
): FeeLine {
  const rate = `PHP ${unitFee.toFixed(2)}`;
  if (!documentType.pagesBased) {
    return {
      label: documentType.name,
      detail: `${copiesLabel(copies)} x ${rate} (${lane})`,
      amount: copies * unitFee,
    };
  }
  const pageCount = knownPages(pages);
  if (pageCount === null) {
    return {
      label: documentType.name,
      detail: `${rate} per page (${lane}) - page count to be determined`,
      amount: 0,
    };
  }
  return {
    label: documentType.name,
    detail: `${pageCount} page${pageCount === 1 ? '' : 's'} x ${copiesLabel(copies)} x ${rate} per page (${lane})`,
    amount: pageCount * copies * unitFee,
  };
}

function stampLine(documentType: FeeSource, copies: number): FeeLine | null {
  const stampCount = (documentType.documentaryStamps ?? 0) * copies;
  if (stampCount <= 0) return null;
  return {
    label: 'Documentary stamp',
    detail: `${stampCount} pc x PHP ${DOCUMENTARY_STAMP_FEE.toFixed(2)}`,
    amount: stampCount * DOCUMENTARY_STAMP_FEE,
  };
}

const PER_PAGE_NOTE =
  'The Transcript of Records is charged per page. The amount above excludes the page fee, which the Registrar’s Office will determine once the record has been retrieved.';

export function assessFees(
  documentType: FeeSource,
  copies: number,
  pages: number | null,
  isExpress: boolean,
): Assessment {
  const expressApplies = expressRateApplies(documentType, isExpress);
  const unitFee = Number(
    expressApplies ? documentType.expressFee : documentType.fee,
  );
  const lane = expressApplies ? 'express lane' : 'regular';

  const lines: FeeLine[] = [
    documentLine(documentType, copies, pages, unitFee, lane),
  ];
  const stamps = stampLine(documentType, copies);
  if (stamps) lines.push(stamps);

  const total = lines.reduce((sum, l) => sum + l.amount, 0);
  const indicative = documentType.pagesBased && knownPages(pages) === null;

  return {
    lines,
    total: Math.round(total * 100) / 100,
    indicative,
    note: indicative ? PER_PAGE_NOTE : null,
  };
}
