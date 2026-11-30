import React, { useState, useEffect, useMemo, useRef } from 'react'
import ShopifyBuy from 'shopify-buy'
import { Context } from './Context'
import { LocalStorage, LocalStorageKeys } from './utils'
import {
  createStorefrontCart,
  fetchStorefrontCart,
  addStorefrontCartLines,
  updateStorefrontCartLines,
  removeStorefrontCartLines,
} from '../../../../services/shopify'
import { startLoading, stopLoading } from '../../../progress'
import { isShopPaused } from '../../../maintenance-client'
import { sanitizeAttributes } from '../../../cart-reconcile'

function toStorefrontLines(items: any[]) {
  return (items || []).map((li: any) => {
    const attributes = sanitizeAttributes(li.customAttributes)
    return {
      merchandiseId: String(li.variantId),
      quantity: li.quantity || 1,
      ...(attributes.length > 0 ? { attributes } : {}),
    }
  })
}

export interface CommerceProviderProps extends ShopifyBuy.Config {
  children: React.ReactNode
}

function formatStorefrontCartToBuyCart(sfCart: any): any {
  if (!sfCart) return null
  const lineEdges = sfCart.lines?.edges || []
  const lineItems = lineEdges.map((edge: any) => {
    const node = edge.node || {}
    const merch = node.merchandise || {}
    const prod = merch.product || {}
    const imgUrl = merch.image?.url || prod.featuredImage?.url || ''

    return {
      id: node.id,
      title: prod.title || merch.title || 'Product',
      quantity: node.quantity || 1,
      variant: {
        id: merch.id,
        title: merch.title || 'Default Title',
        price: merch.price?.amount || '0.00',
        priceV2: {
          amount: merch.price?.amount || '0.00',
          currencyCode: merch.price?.currencyCode || 'USD',
        },
        image: {
          id: merch.id,
          src: imgUrl,
          altText: merch.image?.altText || prod.title || '',
        },
        product: {
          id: prod.id,
          handle: prod.handle || '',
          title: prod.title || '',
        },
        selectedOptions: merch.selectedOptions || [],
      },
    }
  })

  return {
    id: sfCart.id,
    webUrl: sfCart.checkoutUrl,
    checkoutUrl: sfCart.checkoutUrl,
    subtotalPrice: sfCart.cost?.subtotalAmount?.amount || '0.00',
    subtotalPriceV2: sfCart.cost?.subtotalAmount,
    totalPrice:
      sfCart.cost?.totalAmount?.amount ||
      sfCart.cost?.subtotalAmount?.amount ||
      '0.00',
    totalPriceV2: sfCart.cost?.totalAmount,
    lineItems,
    completedAt: null,
  }
}

/**
 * Legacy compatibility adapter.
 *
 * New cart logic should prefer the modern CartContext in `context/CartContext.tsx`.
 * This bridge exists only to preserve older storefront-data-hooks consumers while
 * translating them to the Storefront GraphQL cart operations used by the app.
 */
export function CommerceProvider({
  storefrontAccessToken,
  domain,
  children,
}: CommerceProviderProps) {
  const isConfigured = Boolean(domain && storefrontAccessToken)
  const [cart, setCart] = useState<ShopifyBuy.Cart | null>(null)
  const isInitializingRef = useRef(false)

  const client = useMemo(() => {
    if (!isConfigured) return null

    // Modern Storefront API Cart Bridge
    const modernCheckout = {
      create: async (input?: any) => {
        // Maintenance mode: no Storefront carts.
        if (isShopPaused()) return null
        const lines = toStorefrontLines(input?.lineItems || [])
        // Never create an empty Shopify cart; a cart is created with the
        // first added item.
        if (lines.length === 0) return null
        const res = await createStorefrontCart(lines)
        if (res.ok && res.data?.cartCreate?.cart) {
          return formatStorefrontCartToBuyCart(res.data.cartCreate.cart)
        }
        return null
      },
      fetch: async (cartId: string) => {
        if (!cartId) return null
        const res = await fetchStorefrontCart(cartId)
        if (res.ok && res.data?.cart) {
          return formatStorefrontCartToBuyCart(res.data.cart)
        }
        return null
      },
      addLineItems: async (cartId: string, items: any[]) => {
        if (isShopPaused()) return cart
        const lines = toStorefrontLines(items)
        if (lines.length === 0) return cart
        const res = cartId ? await addStorefrontCartLines(cartId, lines) : null
        if (res?.ok && res.data?.cartLinesAdd?.cart) {
          return formatStorefrontCartToBuyCart(res.data.cartLinesAdd.cart)
        }
        // If cart is stale or expired, create fresh cart
        const fallbackRes = await createStorefrontCart(lines)
        if (fallbackRes.ok && fallbackRes.data?.cartCreate?.cart) {
          return formatStorefrontCartToBuyCart(fallbackRes.data.cartCreate.cart)
        }
        return cart
      },
      updateLineItems: async (cartId: string, items: any[]) => {
        const lines = items.map((li: any) => ({
          id: String(li.id),
          quantity: Number(li.quantity),
        }))
        const res = await updateStorefrontCartLines(cartId, lines)
        if (res.ok && res.data?.cartLinesUpdate?.cart) {
          return formatStorefrontCartToBuyCart(res.data.cartLinesUpdate.cart)
        }
        return cart
      },
      removeLineItems: async (cartId: string, lineItemIds: string[]) => {
        const res = await removeStorefrontCartLines(cartId, lineItemIds)
        if (res.ok && res.data?.cartLinesRemove?.cart) {
          return formatStorefrontCartToBuyCart(res.data.cartLinesRemove.cart)
        }
        return cart
      },
    }

    try {
      const isCustomDomain = domain ? domain.includes('.') : false
      const customFetch = async (url: string, opts: any = {}) => {
        startLoading()
        try {
          const headers = { ...opts.headers }
          if (storefrontAccessToken.startsWith('shpat_')) {
            headers['Shopify-Storefront-Private-Token'] = storefrontAccessToken
            delete headers['X-Shopify-Storefront-Access-Token']
          }
          return await fetch(url, { ...opts, headers })
        } finally {
          stopLoading()
        }
      }

      const jsClient = (ShopifyBuy.buildClient as any)(
        {
          storefrontAccessToken,
          domain: isCustomDomain ? domain : `${domain}.myshopify.com`,
        },
        customFetch
      )

      // Attach modern checkout adapter to client
      jsClient.checkout = modernCheckout
      return jsClient
    } catch (e) {
      console.warn('Failed to build Shopify client:', e)
      return { checkout: modernCheckout } as any
    }
  }, [domain, storefrontAccessToken, isConfigured, cart])

  useEffect(() => {
    if (!client) return
    if (isInitializingRef.current) return
    isInitializingRef.current = true

    queueMicrotask(async () => {
      // Reuse an existing cart only. No empty cartCreate on page load: that
      // left a ghost empty Shopify cart behind on every visit. A cart is
      // created on the first add (see useAddItemsToCart / checkout.create).
      const storedCart = LocalStorage.getInitialCart()
      if (storedCart == null) return
      setCart(storedCart)
      try {
        const refreshedCart = await client.checkout.fetch(String(storedCart.id))
        // Expired or completed cart: forget it; the next add creates a new one.
        setCart(refreshedCart != null ? refreshedCart : null)
      } catch (error) {
        console.warn('Failed to refresh shopify cart:', error)
      }
    })
  }, [client])

  useEffect(() => {
    if (cart) {
      LocalStorage.set(LocalStorageKeys.CART, JSON.stringify(cart))
    }
  }, [cart])

  return (
    <Context.Provider
      value={{
        client,
        cart,
        setCart,
        domain,
        storefrontAccessToken,
      }}
    >
      {children}
    </Context.Provider>
  )
}
