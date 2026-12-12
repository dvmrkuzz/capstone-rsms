import type { Assessment, DocType, SuccessData } from './types'

function SlipFeeTable({ assessment }: Readonly<{ assessment: Assessment }>) {
  return (
  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', marginTop: '14px' }}>
    <tbody>
      <tr>
        <td colSpan={2} style={{ padding: '6px 8px', fontWeight: 700, color: '#7B1113', borderBottom: '1px solid #ccc' }}>
          STATEMENT OF FEES
        </td>
      </tr>
      {assessment.lines.map(line => (
        <tr key={line.label} style={{ borderBottom: '1px solid #eee' }}>
          <td style={{ padding: '6px 8px', color: '#555' }}>
            {line.label}<br />
            <span style={{ fontSize: '10px', color: '#888' }}>{line.detail}</span>
          </td>
          <td style={{ padding: '6px 8px', textAlign: 'right', color: '#222', whiteSpace: 'nowrap' }}>
            PHP {line.amount.toFixed(2)}
          </td>
        </tr>
      ))}
      <tr>
        <td style={{ padding: '6px 8px', fontWeight: 700, color: '#7B1113' }}>
          {assessment.indicative ? 'Amount so far' : 'Total amount payable'}
        </td>
        <td style={{ padding: '6px 8px', textAlign: 'right', fontWeight: 700, color: '#7B1113' }}>
          PHP {assessment.total.toFixed(2)}
        </td>
      </tr>
    </tbody>
  </table>
  )
}

export interface RequestSlipProps {
  successData: SuccessData
  fullName: string
  contactNumber: string
  idNumber: string
  selectedDoc: DocType | null
  copies: number
  pages: number
  isExpress: boolean
  purpose: string
  assessment: Assessment | null
}

// Print slip: hidden on screen, visible when printing.
export default function RequestSlip({
  successData, fullName, contactNumber, idNumber, selectedDoc,
  copies, pages, isExpress, purpose, assessment,
}: Readonly<RequestSlipProps>) {
  const now = new Date()
  return (
  <div className="hidden print:block p-8 font-sans">
    <div style={{ borderBottom: '3px solid #7B1113', paddingBottom: '12px', marginBottom: '16px' }}>
      <p style={{ fontWeight: 900, fontSize: '18px', color: '#7B1113' }}>
        SORSOGON STATE UNIVERSITY — BULAN CAMPUS
      </p>
      <p style={{ fontSize: '13px', color: '#666' }}>Registrar's Office — Document Request Slip</p>
    </div>

    <div style={{ marginBottom: '20px', textAlign: 'center' }}>
      <p style={{ fontSize: '13px', color: '#666', marginBottom: '4px' }}>QUEUE NUMBER</p>
      <p style={{ fontSize: '64px', fontWeight: 900, color: '#7B1113', lineHeight: 1 }}>
        {successData.queueNumber}
      </p>
    </div>

    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
      {[
        ['Name', fullName],
        ['Contact', contactNumber],
        ['ID Number', idNumber || '—'],
        ['Document', selectedDoc?.name ?? '—'],
        ['Copies', String(copies)],
        ...(selectedDoc?.pagesBased ? [['Pages', String(pages)]] : []),
        ['Lane', isExpress && selectedDoc?.expressFee != null ? 'Express' : 'Regular'],
        ['Purpose', purpose],
        ['Tracking Code', successData.trackingNumber ?? '—'],
        ['Date & Time', now.toLocaleString('en-PH', { dateStyle: 'long', timeStyle: 'short' })],
      ].map(([label, value]) => (
        <tr key={label} style={{ borderBottom: '1px solid #eee' }}>
          <td style={{ padding: '6px 8px', fontWeight: 700, color: '#555', width: '35%' }}>{label}</td>
          <td style={{ padding: '6px 8px', color: '#222' }}>{value}</td>
        </tr>
      ))}
    </table>

    {assessment && assessment.lines.length > 0 && <SlipFeeTable assessment={assessment} />}

    {assessment?.note && (
      <p style={{ fontSize: '10px', color: '#666', marginTop: '6px' }}>{assessment.note}</p>
    )}

    <p style={{ fontSize: '10px', color: '#888', marginTop: '6px', fontStyle: 'italic' }}>
      This slip is an assessment of fees. It is not an official receipt. The Official
      Receipt is issued by the Cashier's Office upon payment.
    </p>

    <div style={{ marginTop: '20px', padding: '12px', background: '#FFF8EC', border: '1px solid #C9A84C', borderRadius: '8px' }}>
      <p style={{ fontWeight: 700, color: '#7B1113', marginBottom: '4px' }}>📋 IMPORTANT</p>
      <p style={{ fontSize: '12px', color: '#555' }}>
        Please proceed to the <strong>Cashier's Office</strong> for payment before going to the Registrar window.
        Present this slip together with your payment receipt.
      </p>
    </div>

    <p style={{ marginTop: '16px', fontSize: '11px', color: '#aaa', textAlign: 'center' }}>
      RSMS — Registrar Service Management System
    </p>
  </div>
  )
}
