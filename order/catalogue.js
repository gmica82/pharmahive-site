// The Pharmahive order list. This is the only file to edit to change products or prices.
// It is used by the order page AND by the checkout service, so redeploy the
// checkout service after changing it (see checkout-worker/README.md).
//
// price  = trade price per pack in PENCE, excluding VAT (1250 = £12.50)
// vat    = VAT rate in percent
// type   = POM, P, GSL or Device
// cold   = true for 2–8 °C products
//
// `sample: true` means these are made-up example products and prices. While it is
// set, the page shows a preview banner and real card payments are refused.
// Set it to false once the real list and prices are in.
export default {
  sample: true,

  categories: [
    { id: 'pom', name: 'Prescription' },
    { id: 'otc', name: 'Pharmacy & GSL' },
    { id: 'cold', name: 'Cold chain' },
    { id: 'inj', name: 'Injectables' },
    { id: 'dev', name: 'Medical devices' },
  ],

  products: [
    { code: 'PH-1001', cat: 'pom', type: 'POM', name: 'Amoxicillin 500 mg capsules', pack: '21 capsules', price: 185, vat: 20 },
    { code: 'PH-1002', cat: 'pom', type: 'POM', name: 'Amlodipine 5 mg tablets', pack: '28 tablets', price: 95, vat: 20 },
    { code: 'PH-1003', cat: 'pom', type: 'POM', name: 'Atorvastatin 20 mg tablets', pack: '28 tablets', price: 130, vat: 20 },
    { code: 'PH-1004', cat: 'pom', type: 'POM', name: 'Omeprazole 20 mg capsules', pack: '28 capsules', price: 120, vat: 20 },
    { code: 'PH-1005', cat: 'pom', type: 'POM', name: 'Salbutamol 100 microgram inhaler', pack: '200 doses', price: 210, vat: 20 },

    { code: 'PH-2001', cat: 'otc', type: 'GSL', name: 'Paracetamol 500 mg tablets', pack: '16 tablets', price: 35, vat: 20 },
    { code: 'PH-2002', cat: 'otc', type: 'GSL', name: 'Ibuprofen 200 mg tablets', pack: '16 tablets', price: 45, vat: 20 },
    { code: 'PH-2003', cat: 'otc', type: 'P', name: 'Paracetamol 500 mg tablets', pack: '32 tablets', price: 70, vat: 20 },

    { code: 'PH-3001', cat: 'cold', type: 'POM', name: 'Insulin glargine 100 units/ml pens', pack: '5 × 3 ml pens', price: 3450, vat: 20, cold: true },
    { code: 'PH-3002', cat: 'cold', type: 'POM', name: 'Insulin aspart 100 units/ml pens', pack: '5 × 3 ml pens', price: 2990, vat: 20, cold: true },

    { code: 'PH-4001', cat: 'inj', type: 'POM', name: 'Lidocaine 1% injection', pack: '10 × 5 ml ampoules', price: 480, vat: 20 },
    { code: 'PH-4002', cat: 'inj', type: 'POM', name: 'Sodium chloride 0.9% injection', pack: '10 × 10 ml ampoules', price: 390, vat: 20 },
    { code: 'PH-4003', cat: 'inj', type: 'POM', name: 'Hydroxocobalamin 1 mg/ml injection', pack: '5 × 1 ml ampoules', price: 650, vat: 20 },

    { code: 'PH-5001', cat: 'dev', type: 'Device', name: 'Upper-arm blood pressure monitor', pack: '1 unit', price: 2450, vat: 20 },
    { code: 'PH-5002', cat: 'dev', type: 'Device', name: 'Fingertip pulse oximeter', pack: '1 unit', price: 1395, vat: 20 },
    { code: 'PH-5003', cat: 'dev', type: 'Device', name: 'Insulin pen needles 4 mm 32G', pack: '100 needles', price: 620, vat: 20 },
    { code: 'PH-5004', cat: 'dev', type: 'Device', name: 'Sterile syringes 2 ml, Luer slip', pack: '100 syringes', price: 540, vat: 20 },
    { code: 'PH-5005', cat: 'dev', type: 'Device', name: 'Nitrile examination gloves, medium', pack: '100 gloves', price: 425, vat: 20 },
  ],

  delivery: [
    { id: 'nextday', name: 'Next-day nationwide', note: 'Mainland UK, ambient or 2–8 °C', price: 850, vat: 20 },
    { id: 'sameday', name: 'Same-day local', note: 'About 30 minutes from Altrincham. Order by 2pm, Monday to Friday', price: 1200, vat: 20 },
  ],
};
