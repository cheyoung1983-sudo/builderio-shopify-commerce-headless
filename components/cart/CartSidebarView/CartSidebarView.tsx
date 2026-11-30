import React from 'react'
import { Box, jsx, Text, Card, Grid, Divider, NavLink } from 'theme-ui'
import { FC, useEffect, useState } from 'react'
import { Bag } from '@components/icons'
import { useCart as useModernCart } from '../../../context/CartContext'
import CartItem from '../CartItem'
import type { CartLineView } from '../CartItem/CartItem'
import { BuilderComponent, builder } from '@builder.io/react'
import builderConfig from '@config/builder'
import env from '@config/env'
import FreeShippingProgressBar from '../FreeShippingProgressBar'

const CartSidebarView: FC = () => {
  const modernCart = useModernCart()

  const modernLineItems: CartLineView[] = (modernCart?.items || []).map((it) => ({
    id: it.lineId || it.id,
    title: it.title,
    quantity: it.quantity,
    variant: {
      id: it.variantId,
      title: it.variantTitle || 'Default Title',
      price: it.price?.amount || '0.00',
      priceV2: {
        amount: it.price?.amount || '0.00',
        currencyCode: it.price?.currencyCode || 'USD',
      },
      image: it.image
        ? {
            id: it.variantId,
            src: it.image.url || it.image.src || '',
            altText: it.title,
          }
        : null,
      product: {
        id: it.productId || '',
        handle: it.handle || '',
        title: it.title,
      },
      selectedOptions: it.options || [],
    },
  }))

  // Read only from CartContext (same source as the header drawer) so the
  // /cart page and drawer always show identical items and quantities, and an
  // emptied cart shows as empty immediately.
  const items = modernLineItems
  // Until the stored cart has been read on the client, the item list is
  // unknown (server render / hydration). Show a neutral loading state rather
  // than "Your bag is empty", which flashed on slower mobile hydration while
  // the bag already held items.
  const isHydrated = modernCart?.isHydrated !== false
  const isPending = !isHydrated && items.length === 0
  const isEmpty = isHydrated && items.length === 0
  const subTotal = modernCart?.subtotalFormatted || '$0.00'
  const total = subTotal
  const [cartUpsell, setCartUpsell] = useState()

  const itemHandles = items
    .map((item) => item.variant.product.handle)
    .filter(Boolean)
    .join(',')

  useEffect(() => {
    async function fetchContent() {
      if (!builderConfig.apiKey || !builderConfig.cartUpsellModel) return
      try {
        const cartUpsellContent = await builder
          .get(builderConfig.cartUpsellModel, {
            cacheSeconds: 120,
            userAttributes: {
              itemInCart: itemHandles ? itemHandles.split(',') : [],
            } as any,
          })
          .toPromise()
        setCartUpsell(cartUpsellContent)
      } catch (e) {
        console.warn('Failed to fetch cart-upsell-sidebar:', e)
      }
    }
    fetchContent()
  }, [itemHandles])

  return (
    <Box
      sx={{
        height: '100%',
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
        overflowY: 'auto',
        overflowX: 'hidden',
        paddingBottom: 5,
        bg: 'text',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        px: [3, 4],
        color: 'background',
        ...((isEmpty || isPending) && { justifyContent: 'center' }),
      }}
    >
      {isPending ? (
        <Text role="status" aria-live="polite" sx={{ textAlign: 'center' }}>
          Loading your bag…
        </Text>
      ) : isEmpty ? (
        <>
          <Bag />
          Your bag is empty
          <Text sx={{ textAlign: 'center', mt: 2 }}>
            Browse our repair services and parts, or call us at{' '}
            <a href="tel:+15092553852" style={{ color: 'inherit' }}>
              (509) 255-3852
            </a>{' '}
            for help.
          </Text>
        </>
      ) : (
        <>
          <div className="w-full my-3">
            <FreeShippingProgressBar threshold={75} />
          </div>
          {items.map((item) => (
            <CartItem
              key={item.id}
              item={item}
              currencyCode={item.variant.priceV2.currencyCode}
            />
          ))}
          <Card
            sx={{
              width: '100%',
              maxWidth: '100%',
              boxSizing: 'border-box',
              px: 0,
            }}
          >
            <Grid gap={1} columns={2} sx={{ my: 3 }}>
              <Text>Subtotal:</Text>
              <Text sx={{ marginLeft: 'auto' }}>{subTotal}</Text>
              <Text>Shipping:</Text>
              <Text sx={{ marginLeft: 'auto' }}> - </Text>
              <Text>Tax: </Text>
              <Text sx={{ marginLeft: 'auto' }}> - </Text>
            </Grid>

            <Divider />
            <Grid gap={1} columns={2}>
              <Text variant="bold">Estimated Total:</Text>
              <Text variant="bold" sx={{ marginLeft: 'auto' }}>
                {total}
              </Text>
            </Grid>
          </Card>
          {cartUpsell && builderConfig.cartUpsellModel && (
            <BuilderComponent content={cartUpsell} model={builderConfig.cartUpsellModel} />
          )}
          {!isEmpty && (
            <NavLink
              as="button"
              type="button"
              onClick={() => modernCart?.proceedToCheckout?.()}
              variant="nav"
              sx={{
                width: '100%',
                boxSizing: 'border-box',
                mx: 0,
                my: 2,
                p: 3,
                textAlign: 'center',
                bg: '#059669',
                color: '#ffffff',
                fontWeight: 700,
                borderRadius: 8,
                textDecoration: 'none',
                transition: 'background-color 0.15s ease',
                '&:hover': {
                  bg: '#047857',
                  color: '#ffffff',
                },
              }}
            >
              Proceed to Checkout
            </NavLink>
          )}
        </>
      )}
    </Box>
  )
}

export default CartSidebarView
