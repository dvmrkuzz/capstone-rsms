import {
  ClipboardList, FileCheck2, GraduationCap, ShieldCheck, Award, FileMinus, Stamp,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface DocType {
  id: string
  name: string
  description: string
  processingDays: number
  fee: number
  pagesBased: boolean
  expressFee: number | null
  documentaryStamps: number
}

export interface FeeLine {
  label: string
  detail: string
  amount: number
}

export interface Assessment {
  lines: FeeLine[]
  total: number
  indicative: boolean
  note: string | null
}

export interface SuccessData {
  queueNumber: string
  trackingNumber: string | null
  visitorName: string
}

export const DOC_ICONS: Partial<Record<string, LucideIcon>> = {
  'Transcript of Records': ClipboardList,
  'Certificate of Enrollment': FileCheck2,
  'Diploma': GraduationCap,
  'Good Moral Certificate': ShieldCheck,
  'Certificate of Graduation': Award,
  'Honorable Dismissal': FileMinus,
  'Authentication': Stamp,
}
