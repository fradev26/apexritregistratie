

## Probleem: Stripe ontvangt geen BTW-nummer van klanten

### Analyse

De `create-checkout` edge function maakt checkout sessies aan zonder het BTW-nummer van het bedrijf door te geven aan Stripe. Wanneer er geen bestaande klant is, wordt alleen `customer_email` meegegeven. Wanneer er wel een bestaande klant is, wordt het BTW-nummer ook niet als tax ID toegevoegd. Hierdoor mist Billit het BTW-nummer op facturen en kunnen deze niet automatisch worden doorgestuurd.

Het BTW-nummer (`btw_number`) is beschikbaar in de `companies` tabel en wordt ingevuld door de manager in het CompanyTab.

### Oplossing

Wijzig de `create-checkout` edge function om:

1. **Bedrijfsgegevens ophalen uit de database** -- Haal `name`, `btw_number`, en `contact_email` op uit de `companies` tabel met het meegegeven `companyId`.

2. **Stripe customer aanmaken of updaten met bedrijfsgegevens** -- Als er geen bestaande Stripe customer is, maak er een aan met `stripe.customers.create()` inclusief `name` (bedrijfsnaam) en `tax_id_data` (BTW-nummer als `eu_vat` type). Als er wel een bestaande customer is, controleer of er al een BTW tax ID bestaat; zo niet, voeg die toe met `stripe.customers.createTaxId()` en update de naam.

3. **Altijd `customerId` gebruiken in de checkout sessie** -- In plaats van soms `customer_email` te gebruiken, gebruik altijd de aangemaakte/gevonden `customerId`.

### Bestanden die gewijzigd worden

1. `supabase/functions/create-checkout/index.ts` -- Bedrijfsdata ophalen, Stripe customer aanmaken/updaten met BTW-nummer als tax ID.

### Technische details

```
// Pseudo-code voor de wijziging in create-checkout:

// 1. Fetch company data
const { data: companyData } = await supabaseAdmin
  .from('companies')
  .select('name, btw_number')
  .eq('id', companyId)
  .single();

// 2. Ensure Stripe customer exists with tax ID
if (!customerId) {
  const newCustomer = await stripe.customers.create({
    email: normalizedEmail,
    name: companyData.name,
    tax_id_data: companyData.btw_number 
      ? [{ type: 'eu_vat', value: companyData.btw_number }] 
      : undefined,
    metadata: { company_id: companyId }
  });
  customerId = newCustomer.id;
} else {
  // Update name if needed
  await stripe.customers.update(customerId, { name: companyData.name });
  // Check if tax ID exists, add if not
  if (companyData.btw_number) {
    const taxIds = await stripe.customers.listTaxIds(customerId);
    const hasVat = taxIds.data.some(t => t.value === companyData.btw_number);
    if (!hasVat) {
      await stripe.customers.createTaxId(customerId, {
        type: 'eu_vat', value: companyData.btw_number
      });
    }
  }
}

// 3. Always use customerId (never customer_email)
sessionConfig.customer = customerId;
// Remove customer_email entirely
```

Dit zorgt ervoor dat elke Stripe customer een BTW-nummer als tax ID heeft, waardoor Billit het automatisch kan meenemen op facturen. Een `SUPABASE_SERVICE_ROLE_KEY` wordt al gebruikt in andere functions en is beschikbaar als secret -- deze is nodig om de company data op te halen zonder RLS-beperkingen.

