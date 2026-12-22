/**
 * Query-param pre-fill for /diagnosis (homepage redesign, item #3).
 *   /diagnosis?brand=samsung&model=galaxy-s23&issue=screen
 * Values are looked up against the device taxonomy, so unknown or hostile values are ignored.
 * Note: triage.displaycellpros.com does not read these params yet; /diagnosis shows the choice
 * back to the visitor and forwards a plain-text device label only.
 */
import { SUPPORTED_BRANDS, SUPPORTED_PART_CATEGORIES } from './device-taxonomy'

export interface DiagnosisPrefillInput {
  brandId?: string | null
  modelId?: string | null
  categoryId?: string | null
}

export interface DiagnosisPrefill {
  brandName: string
  modelName: string | null
  categoryName: string | null
  deviceLabel: string
}

export function buildDiagnosisHref(input: DiagnosisPrefillInput = {}): string {
  const params = new URLSearchParams()
  if (input.brandId) params.set('brand', input.brandId)
  if (input.brandId && input.modelId) params.set('model', input.modelId)
  if (input.categoryId && input.categoryId !== 'all') params.set('issue', input.categoryId)
  const qs = params.toString()
  return qs ? `/diagnosis?${qs}` : '/diagnosis'
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? ''
}

export function parseDiagnosisPrefill(
  query: Record<string, string | string[] | undefined>
): DiagnosisPrefill | null {
  const brand = SUPPORTED_BRANDS.find((b) => b.id === first(query.brand).trim().toLowerCase())
  if (!brand) return null
  const model = brand.models.find((m) => m.id === first(query.model).trim().toLowerCase()) ?? null
  const category =
    SUPPORTED_PART_CATEGORIES.find((c) => c.id === first(query.issue).trim().toLowerCase() && c.id !== 'all') ?? null
  return {
    brandName: brand.name,
    modelName: model?.name ?? null,
    categoryName: category?.name ?? null,
    deviceLabel: model ? `${brand.name} ${model.name}` : brand.name,
  }
}
