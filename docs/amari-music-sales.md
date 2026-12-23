# Amari direct download pilot — activation checklist

The existing Amari site owns the discovery experience. Payhip handles checkout and delivery through the founder's connected PayPal business account. No storefront redesign, customer database, credentials in the repository, or monthly plan is needed.

1. Founder logs into Payhip and connects the intended PayPal Business account. Do not use the founder's identifying email as a guessed merchant account.
2. Select released recordings for which Boss Entertainment TT has direct-sale rights. Catalogue previews are not sale-ready by default. Use approved original masters with accurate artist/title/cover metadata, not the publicly hosted listening file or upscaled audio. Obtain approval of every sale master and confirm distribution/third-party licence terms.
3. Create unlisted or public digital products in USD (founder-approved single price $0.69), set download credit limit to five and verify the purchaser receives a receipt and a private downloadable file. Confirm taxes, applicable PayPal and Payhip fees, merchant recipient, refund and support policies. No fee-bearing test transaction without founder approval.
4. Copy each verified Payhip product key into the corresponding `amari-inniss/music-sales.json` record. Enable only matching products with approved masters and confirmed checkout price and delivery. A null key or disabled entry never renders a Buy MP3 control. Track IDs match the existing site catalogue; future releases can be added to the manifest.
5. Test desktop/mobile, English/Japanese, full-song playback, soft navigation, duplicate prevention, cart add/remove and subtotal, same-tab cart persistence, single and multi-item checkout destinations, and fulfillment of all products in one real checkout before publishing. Analytics records outbound checkout clicks, not sales or streams. Reconcile sales from Payhip/PayPal manually; no new customer personal data is collected by FTN.

Payhip Free plan has a 5% fee per sale plus payment processing fees; no monthly fee. Full-song public listening remains unchanged; it is not copy-protected. Private downloads should be separate approved files. Disable a product in the manifest to remove the button.

## Multi-track cart

Fans may buy immediately or add several different songs to one checkout. The same-tab cart stores only track IDs, revalidates eligibility against the manifest, deduplicates product keys and calculates the USD subtotal in cents. Payhip's documented `cart_links[]` checkout URL sends multiple product keys in one transaction; the final amount and delivery remain Payhip-controlled. The cart is not cleared merely because the checkout was opened; fans can remove selections. Verify that Payhip uses one payment and delivers every purchased song before enabling live products. 

## Founder-approved instrumental lease prices (next phase)

- Basic MP3 non-exclusive lease: US$9.99.
- WAV non-exclusive lease: US$19.99.
- Multitrack stems non-exclusive lease: US$29.99.

Prices only: no live listings or signed licence agreements. Before listing, verify rights, separation quality, approved masters and written licence scope; no ownership transfer is intended. Reuse the Payhip/PayPal infrastructure. Fixed processing fees weigh heavily on 69-cent singles; support carts and bundles without raising the approved single price.

References:
- https://help.payhip.com/article/126-direct-checkout-link
- https://help.payhip.com/article/64-connecting-your-paypal-account
- https://help.payhip.com/article/80-download-credits
- https://help.payhip.com/article/102-what-are-the-fees
