/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import { useState, useEffect } from 'react'
import api from '../../lib/api'
import type { Assessment, DocType } from './types'

// Load the document types, falling back to the kiosk route if the main one fails.
export function useDocTypes(onError: (message: string) => void) {
  const [docTypes, setDocTypes] = useState<DocType[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/document-types')
      .then(r => { setDocTypes(r.data) })
      .catch(() => {
        api.get('/visitors/document-types')
          .then(r => { setDocTypes(r.data) })
          .catch(() => { onError('Failed to load document types.') })
      })
      .finally(() => { setLoading(false) })
    // onError is a state setter, so this still runs once on mount.
  }, [onError])

  return { docTypes, loading }
}

// Ask the backend what the request will cost. The calculation lives on the
// server so the amount shown here and the amount recorded against the
// request cannot drift apart.
export function useFeeAssessment(
  selectedDoc: DocType | null,
  copies: number,
  pages: number,
  isExpress: boolean,
) {
  const [assessment, setAssessment] = useState<Assessment | null>(null)

  useEffect(() => {
    if (!selectedDoc) { setAssessment(null); return }
    let cancelled = false
    const timer = setTimeout(() => {
      api.post('/visitors/assess-fees', {
        documentTypeId: selectedDoc.id,
        copies,
        pages: selectedDoc.pagesBased ? pages : undefined,
        isExpress,
      })
        .then(res => { if (!cancelled) setAssessment(res.data) })
        .catch(() => { if (!cancelled) setAssessment(null) })
    }, 250)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [selectedDoc, copies, pages, isExpress])

  return assessment
}
