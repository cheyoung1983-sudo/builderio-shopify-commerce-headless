import React, { FC, FormEvent, useId, useState } from 'react'
import { useCart } from '../../../context/CartContext'
import {
  PRECHECKOUT_ADDRESS_NOTICE,
  US_STATES,
  validateAddress,
  type AddressErrors,
  type AddressField,
  type PrecheckoutAddress,
} from '../../../lib/precheckout-address'

const EMPTY: PrecheckoutAddress = {
  street: '',
  unit: '',
  city: '',
  state: '',
  zip: '',
  returnShipping: '',
}

export const ADDRESS_SAVE_ERROR =
  'We could not save your address for checkout. Please check your connection and try again.'

const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '10px 12px',
  borderRadius: 6,
  border: '1px solid #9ca3af',
  background: '#ffffff',
  color: '#111827',
  fontSize: 16,
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 600,
  marginBottom: 4,
}

/**
 * Bag / pre-checkout step: shows the approved physical street address notice,
 * collects the required address fields, and only then lets the shopper
 * continue to Shopify Checkout. Rendered by CartSidebarView, which is shared
 * by the header bag drawer and the /cart page.
 */
const PrecheckoutAddressForm: FC = () => {
  const cart = useCart()
  const uid = useId()
  const [values, setValues] = useState<PrecheckoutAddress>(EMPTY)
  const [touched, setTouched] = useState<Partial<Record<AddressField, boolean>>>({})
  const [showReturn, setShowReturn] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const { valid, errors } = validateAddress(values)
  const busy = submitting || Boolean(cart?.isSyncing)

  const set = (field: AddressField, value: string) =>
    setValues((prev) => ({ ...prev, [field]: value }))

  const fieldError = (field: AddressField) => (touched[field] ? errors[field] : undefined)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setTouched({ street: true, city: true, state: true, zip: true })
    setSubmitError(null)
    if (!valid || submitting) return
    setSubmitting(true)
    try {
      const ok = await cart?.proceedToCheckout?.({
        ...values,
        returnShipping: showReturn ? values.returnShipping : '',
      })
      if (!ok) setSubmitError(ADDRESS_SAVE_ERROR)
    } catch {
      setSubmitError(ADDRESS_SAVE_ERROR)
    } finally {
      setSubmitting(false)
    }
  }

  const id = (name: string) => `${uid}-${name}`

  const renderError = (field: AddressField) => {
    const msg = fieldError(field)
    return msg ? (
      <p id={id(`${field}-error`)} role="alert" style={{ color: '#fca5a5', fontSize: 12, margin: '4px 0 0' }}>
        {msg}
      </p>
    ) : null
  }

  const describedBy = (field: AddressField) => (fieldError(field) ? id(`${field}-error`) : undefined)

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-labelledby={id('heading')}
      data-testid="precheckout-address-form"
      style={{ width: '100%', boxSizing: 'border-box', marginTop: 12 }}
    >
      <h2 id={id('heading')} style={{ fontSize: 16, fontWeight: 700, margin: '0 0 6px' }}>
        Physical street address
      </h2>
      <p style={{ fontSize: 13, lineHeight: 1.45, margin: '0 0 12px' }}>{PRECHECKOUT_ADDRESS_NOTICE}</p>

      <div style={{ marginBottom: 10 }}>
        <label htmlFor={id('street')} style={labelStyle}>
          Street address <span aria-hidden="true">*</span>
        </label>
        <input
          id={id('street')}
          name="address1"
          type="text"
          autoComplete="address-line1"
          required
          aria-required="true"
          aria-invalid={Boolean(fieldError('street'))}
          aria-describedby={describedBy('street')}
          value={values.street}
          onChange={(e) => set('street', e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, street: true }))}
          style={inputStyle}
        />
        {renderError('street')}
      </div>

      <div style={{ marginBottom: 10 }}>
        <label htmlFor={id('unit')} style={labelStyle}>
          Apartment / unit number (optional)
        </label>
        <input
          id={id('unit')}
          name="address2"
          type="text"
          autoComplete="address-line2"
          value={values.unit || ''}
          onChange={(e) => set('unit', e.target.value)}
          style={inputStyle}
        />
      </div>

      <div style={{ marginBottom: 10 }}>
        <label htmlFor={id('city')} style={labelStyle}>
          City <span aria-hidden="true">*</span>
        </label>
        <input
          id={id('city')}
          name="city"
          type="text"
          autoComplete="address-level2"
          required
          aria-required="true"
          aria-invalid={Boolean(fieldError('city'))}
          aria-describedby={describedBy('city')}
          value={values.city}
          onChange={(e) => set('city', e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, city: true }))}
          style={inputStyle}
        />
        {renderError('city')}
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <label htmlFor={id('state')} style={labelStyle}>
            State <span aria-hidden="true">*</span>
          </label>
          <select
            id={id('state')}
            name="state"
            autoComplete="address-level1"
            required
            aria-required="true"
            aria-invalid={Boolean(fieldError('state'))}
            aria-describedby={describedBy('state')}
            value={values.state}
            onChange={(e) => set('state', e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, state: true }))}
            style={inputStyle}
          >
            <option value="">Select…</option>
            {US_STATES.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
          {renderError('state')}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <label htmlFor={id('zip')} style={labelStyle}>
            ZIP code <span aria-hidden="true">*</span>
          </label>
          <input
            id={id('zip')}
            name="postalCode"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            required
            aria-required="true"
            aria-invalid={Boolean(fieldError('zip'))}
            aria-describedby={describedBy('zip')}
            value={values.zip}
            onChange={(e) => set('zip', e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, zip: true }))}
            style={inputStyle}
          />
          {renderError('zip')}
        </div>
      </div>

      <div style={{ marginBottom: 10 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <input
            type="checkbox"
            checked={showReturn}
            onChange={(e) => setShowReturn(e.target.checked)}
          />
          My return-shipping address is different
        </label>
        {showReturn && (
          <div style={{ marginTop: 8 }}>
            <label htmlFor={id('return')} style={labelStyle}>
              Return-shipping address (optional)
            </label>
            <textarea
              id={id('return')}
              name="returnShippingAddress"
              rows={3}
              value={values.returnShipping || ''}
              onChange={(e) => set('returnShipping', e.target.value)}
              style={{ ...inputStyle, resize: 'vertical' }}
            />
          </div>
        )}
      </div>

      {submitError && (
        <p role="alert" style={{ color: '#fca5a5', fontSize: 13, margin: '0 0 8px' }}>
          {submitError}
        </p>
      )}

      <button
        type="submit"
        disabled={!valid || busy}
        aria-disabled={!valid || busy}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          margin: '8px 0',
          padding: 12,
          textAlign: 'center',
          background: !valid || busy ? '#6b7280' : '#059669',
          color: '#ffffff',
          fontWeight: 700,
          borderRadius: 8,
          border: 'none',
          cursor: !valid || busy ? 'not-allowed' : 'pointer',
        }}
      >
        {submitting ? 'Saving address…' : 'Proceed to Checkout'}
      </button>
      {!valid && (
        <p style={{ fontSize: 12, margin: '0 0 8px', opacity: 0.85 }}>
          Enter your street address, city, state, and ZIP code to continue to checkout.
        </p>
      )}
    </form>
  )
}

export default PrecheckoutAddressForm
