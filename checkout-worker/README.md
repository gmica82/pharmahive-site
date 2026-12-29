# Online ordering: how to switch it on

`order.html` is the order page. This folder is the small service that opens the Stripe card page.

1. **Products and prices.** Edit `order/catalogue.js`: replace the sample products, delivery charges and VAT rates, but leave `sample: true` for now.
2. **Stripe.** Create an account at stripe.com and copy the **test** secret key (`sk_test_…`). Never put a key in this repository.
3. **Deploy the service** (needs a free Cloudflare account and Node.js):
   ```
   cd checkout-worker
   npx wrangler deploy
   npx wrangler secret put STRIPE_SECRET_KEY
   ```
4. **Connect the page.** Put the address wrangler prints into `order/config.js`, then publish the site.
5. **Test** with Stripe's test card 4242 4242 4242 4242.
6. **Go live.** Set `sample: false`, redeploy, and run the `secret put` command again with the live key.

Redeploy the service whenever `order/catalogue.js` changes. Until you do, orders with changed prices are refused.

## Handling an order

Turn on payment emails in Stripe. Each payment shows the business, registration number, delivery address and whether it is cold chain; the products are on its Checkout session.
Check the customer's registration, then press **Capture** to charge the card or **Cancel** to release it.
An uncaptured payment expires, usually within 7 days. To charge immediately instead, set `CAPTURE_METHOD = "automatic"` in `wrangler.toml`; the wording under the Pay button in `order/app.js` would then need changing too.

Tests: `node --test checkout-worker/worker.test.js`
