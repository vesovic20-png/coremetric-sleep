# CoreMetric Sleep Patches: advertorial and landing page

Built on the live berberine pages: same layout, same cart code, new words, pictures and colours.
Put the `sleep-patches` folder next to `berberine-patches` on try.coremetrichealth.com.

- Advertorial: `/sleep-patches/presell/`
- Landing page: `/sleep-patches/landing/`

Preview, without tracking and hidden from Google (anyone with the link can open it, so no traffic to it):

- https://coremetric-sleep.vercel.app/sleep-patches/presell/
- https://coremetric-sleep.vercel.app/sleep-patches/landing/

## 1. Set up before going live

| What | Where |
|---|---|
| Sleep campaign key | Replace `REPLACE_WITH_SLEEP_CAMPAIGN_KEY` in `config.js`, `presell/index.html` and `landing/index.html` |
| Checkout page | Not in this package. All 10 order buttons on the landing page go to `/sleep-patches/checkout/` |
| "Save 50%" | Has to match the real Sleep price. The Sleep upsell in the berberine funnel is $24.95 instead of $49.99, which fits |
| Promo codes | The top bar runs the holiday sale (JOY26: 2x for 30% off, 6x for 68% off) until December 30, then goes back to HEALTH26. Both codes must work for the Sleep campaign |
| Upsell numbers in GA4 | `js/ga4-extensions.adapter.js`: the `OTO_SEQUENCE` list still names the berberine upsells |
| Contact, privacy and terms links | Same paths as on the berberine page |

## 2. Replace the stand-ins

- **Three doctors:** Dr. Sarah Mitchell, Dr. James Anderson and Dr. Priya Sharma. The photos are AI and the quotes are drafts. Before launch, each one has to be a licensed doctor who approved the name, photo and quote in writing. The US doctor registry (npiregistry.cms.hhs.gov, checked 23 Dec 2026) shows no match for these names with this specialty in these cities.
- **Reviews and scores:** stand-ins with AI photos, labelled "Verified" so you can see the finished design. Replace all of them (12 cards, the quotes on both pages, the 4.8 and 4.9 scores, the 25,127+ count) with real customer data before the pages go live.
- **People in the photos:** AI models, not customers.
- **Before/after photos** (the moving row near the top of the landing page): six AI pairs. A before/after shows a result, so before launch replace them with real customers: their own unedited photos, taken before and after using the patch, with written permission. Files: `images/landing/nights/pair-1.webp` to `pair-6.webp`, 954x783, both photos side by side.

## 3. Please confirm

- Amount (mg) of each of the six ingredients. The pages don't show any.
- Overnight wear, slow release, and "put it on about 30 minutes before bed".
- "How Do CoreMetric Sleep Patches Work?": the layers are an illustration (printed fabric, a layer with the ingredients, an adhesive film, then skin). Please check it against how the patch is really built.
- "Your Better Sleep, Week By Week": general expectations, not results from CoreMetric customers. Check them against real feedback once there is some.
- Vegan, cruelty-free, non-GMO, gluten-free: the landing page no longer says any of these. If the patch is, they can go back into the moving strip.
- "Stock Levels LOW", "Sell-out Risk: High" and "limited at this price". Same lines as on the berberine page, but they have to be true for Sleep too.
- 90-day money-back guarantee, and 2-3 day shipping from a US warehouse.
- 25,127+ customers and reviews, 4.8 rating and the press logos. They come from the berberine page and are worded as brand numbers.
- The patch is printed "CoreMetrics", the box "CoreMetric".

## 4. Compliance check before traffic

- **FDA:** in the US, a dietary supplement has to be swallowed. A skin patch is not one, so sleep claims on it can be treated as claims for an unapproved drug. Have legal read both pages.
- **Removed on 23 Dec 2026, on request:** the FDA line on both pages, and the source list with the study note on the advertorial. On the landing page, the sources stay in the last FAQ answer, but the note under them is gone too: "These studies looked at the ingredients, mostly taken by mouth or in other products. They did not test CoreMetric Sleep Patches. The 46% study was small (8 healthy adults) and looked at daytime sleep." Also removed: the note under the "Your First Night" cards on the landing page (now "Your Better Sleep, Week By Week"): "Works best with a steady bedtime and good sleep habits. Not intended to diagnose, treat, cure, or prevent any disease." With it gone, neither page has a disclaimer of this kind. The live berberine pages do not show the FDA line either. In the US it is required on supplements next to claims like "helps you fall asleep faster", so ask legal. The line: "These statements have not been evaluated by the Food and Drug Administration. This product is not intended to diagnose, treat, cure, or prevent any disease."
- **FTC:** invented reviews and quotes from doctors who never gave them are not allowed. The same goes for before/after photos of people who never used the patch. Also check the before/after rules of the ad network you buy from.

## 5. The research behind the numbers

The little source numbers (1 to 6) after these lines are off on both pages, on request. The landing page still lists the sources in the last question.

None of these studies tested CoreMetric Sleep Patches. Since 23 Dec 2026 neither page says so, so ask legal whether that is fine next to these numbers.

| On the page | Study | Keep in mind |
|---|---|---|
| 46% less time awake (64 vs 120 minutes) | Aeschbach 2009, Clin Pharmacol Ther 86(4):378-382 | A melatonin skin patch, but only 8 healthy adults, and daytime sleep |
| Lasts about 5 times longer than a tablet (5.7 vs 1.2 hours) | Bonilla 2026, Sleep Advances 7(4):zpag115 | A melatonin lotion, not a patch. 12 people. The two bars in "Stay Asleep Past 3 AM" show the same two numbers: how long until half of the melatonin was gone |
| Fall asleep faster, sleep longer | Ferracioli-Oda 2013, PLoS One 8(5):e63773 | 19 studies, 1,683 people, melatonin by mouth |
| Sleep trouble score down 28% vs 18% | Schuster 2025, Nat Sci Sleep 17:2027-2040 | 155 people, magnesium bisglycinate by mouth |
| About 22 minutes more sleep a night | Schicktanz 2025, Brain Behav 15(6):e70600 | Valerian and hops by mouth |
| Woke up more refreshed | Lillehei 2015, J Altern Complement Med 21(7):430-438 | An inhaled lavender patch |
| Nearly 1 in 5 adults has trouble staying asleep | NCHS Data Brief 436, 2022 | US survey, 2020 data |

## 6. Motion on the pages

**Four short silent loops**, made from our own photos, about 1.2 MB together. Each one plays only while it is on screen.

- Advertorial: `video/reason-2.mp4`, `video/reason-3.mp4`
- Landing page: `video/feature-1.mp4`, `video/feature-2.mp4`

**Four small animations on the landing page.** Each one plays once, when it comes into view:

- "Stay Asleep Past 3 AM": the tablet and on-the-skin bars grow side by side
- "How Do CoreMetric Sleep Patches Work?": a line runs from each layer to its text, one after another. Small drops keep moving from the patch into the skin
- "Your Better Sleep, Week By Week": the four cards light up one after another
- Research numbers: they count up to 46%, 5x and +22 min

The code is at the end of `landing/index.html` and in `css/sleep.css`. Visitors with scripts off or "reduce motion" on see the finished state right away.
