import { assessFees, DOCUMENTARY_STAMP_FEE } from './fee-assessment';

const flatDoc = {
  name: 'Certificate of Enrollment',
  fee: 50,
  pagesBased: false,
  expressFee: 100,
  documentaryStamps: 1,
};

const perPageDoc = {
  name: 'Transcript of Records',
  fee: 100,
  pagesBased: true,
  expressFee: null,
  documentaryStamps: 0,
};

describe('assessFees (statement of fees shown at the kiosk)', () => {
  it('charges a flat fee per copy plus documentary stamps', () => {
    const result = assessFees(flatDoc, 2, null, false);
    expect(result.lines).toHaveLength(2);
    expect(result.lines[0].amount).toBe(100);
    expect(result.lines[1].label).toBe('Documentary stamp');
    expect(result.lines[1].amount).toBe(2 * DOCUMENTARY_STAMP_FEE);
    expect(result.total).toBe(160);
    expect(result.indicative).toBe(false);
    expect(result.note).toBeNull();
  });

  it('uses the express rate when the document has one', () => {
    const result = assessFees(flatDoc, 1, null, true);
    expect(result.lines[0].amount).toBe(100);
    expect(result.lines[0].detail).toContain('express lane');
    expect(result.total).toBe(130);
  });

  it('falls back to the regular rate when no express rate exists', () => {
    const result = assessFees(perPageDoc, 1, 3, true);
    expect(result.lines[0].detail).toContain('regular');
    expect(result.lines[0].amount).toBe(300);
  });

  it('charges per page times copies for page-based documents', () => {
    const result = assessFees(perPageDoc, 2, 3, false);
    expect(result.lines[0].amount).toBe(600);
    expect(result.total).toBe(600);
    expect(result.indicative).toBe(false);
  });

  it('marks a page-based assessment as indicative when the page count is unknown', () => {
    const result = assessFees(perPageDoc, 1, null, false);
    expect(result.lines[0].amount).toBe(0);
    expect(result.indicative).toBe(true);
    expect(result.note).toMatch(/page fee/);
  });

  it('adds no stamp line when the document needs no documentary stamp', () => {
    const result = assessFees(
      { ...flatDoc, documentaryStamps: 0 },
      1,
      null,
      false,
    );
    expect(result.lines).toHaveLength(1);
    expect(result.total).toBe(50);
  });
});
