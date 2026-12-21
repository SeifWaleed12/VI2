# Arabic copy review (client meeting, 2026-12-19)

**Status:** approved by Seif and applied on `claude/client-meeting` (2026-12-20). The checkout test-payment texts (section 2) stay until Paymob replaces them.

**Scope:** every Arabic string the storefront shows:
- `lib/i18n.ts`
- `lib/account-copy.ts`
- `lib/service-messages.ts`
- `lib/information-pages.ts`
- the product page
- `product-reviews/copy.ts`
- `AccountDropdown`
- the backend emails

**Target voice (Seif, 2026-12-19):** simple Modern Standard Arabic, the way Amazon.eg and Noon write it. It should be short, friendly and direct, and never legal or bureaucratic.

**Method:** impeccable `clarify` (what happened, what matters, what to do next, one term per concept). UI UX Pro Max has no Arabic tone data, so its general copy rules applied: errors next to the field, specific labels, and no jargon.

## 1. The biggest problem: two voices on the same site

The site switches between formal Arabic and Egyptian dialect, sometimes on the same screen.

| Where | Voice now | Examples |
|---|---|---|
| Account pages, reviews, shop, filters | Formal MSA | «اطّلع على»، «تعذّر»، «عُد إلى»، «لم يُنشر» |
| Cart, checkout, product page, sign-in and sign-up | Egyptian dialect | «مقدرناش»، «حاول تاني»، «دلوقتي»، «علشان»، «بس»، «اختار» |

**Counts:**
- «جاري» appears 40 times and «جارٍ» 18 times.
- «حاول تاني» appears 16 times, next to «حاول مرة أخرى».
- «مقدرناش» appears 12 times, next to «تعذّر» (14 times).

A shopper can see «حاول تاني» in the cart and «حاول مرة أخرى» on the account page a minute later. That reads as two different shops.

**Recommendation:**
- **Everything that runs the shop** (buttons, labels, errors, loading text, statuses, checkout, account) uses simple MSA.
- **Brand lines may keep their Egyptian flavor** («عيش بصحة، عيش حياتك.»، «ابدأ باللي محتاجه.»). Egyptian brands do this on purpose. Keep it to headlines and taglines only.

### What the client's other brand does (Nutrinations)

The client also owns [nutrinations.com](https://nutrinations.com). Its Arabic version (`/ar/`) uses the split recommended above, which backs the recommendation.

**Shop labels are short MSA:**
- «تسجيل الدخول»
- «السلة»
- «أضف إلى السلة»
- «بحث»
- «طريقة الاستخدام»
- «قد يعجبك أيضًا»
- «القيم الغذائية»
- «تُحسب تكلفة الشحن عند إتمام الطلب.»
- «الشحن مجاني للطلبات فوق 2000 جنيه»

**Marketing lines are Egyptian:**
- «مش أي مكملات و خلاص، نتائج حقيقية»
- «اشحن طاقتك... و كمل يومك»
- «خلّيك على تواصل معانا»
- «ليه تختار OmegaX»

**Legal text is formal MSA:** «لا يعتبر هذا المنتج لتشخيص أو علاج…».

Another Egyptian supplement shop, Nutrascia (`nutrascia.com/eg/ar`), is the same mix but leans more on dialect. For example, its out-of-stock text is «خلص من المخزون» and «بلّغني لما يرجع».

**What Vi2 takes from this:**
- **Use the same words as Nutrinations where the two sites overlap.** The client's customers will see both shops.
  - Nutrition facts: «القيم الغذائية». The new product page section now uses it; it used «القيمة الغذائية».
  - Shop by goal: «تسوق حسب هدفك», which Vi2 already says.
  - Add to cart: «أضف إلى السلة».
  - Sign in: «تسجيل الدخول».
- **Account:** Nutrinations says «الحساب». «حسابي» (Amazon.eg, Noon, Nutrascia) is still the suggestion for Vi2's menu because it is more personal. Either is fine; pick one for both sites if the client wants them to match.
- **Spelling in dialect lines:** in the lines that stay Egyptian, write «عشان» the way Nutrinations does, not «علشان».
- **Errors:** Nutrinations shows no error text in the pages we checked, so it doesn't settle this. Keep errors in simple MSA (section 4) so they match the other shop labels.
- **Voice:** don't copy Nutrinations' brand phrases («مكملات بجودة دوائية»، «نتائج حقيقية»). Vi2 is a multi-brand shop with its own voice.

Checked 2026-12-20:
- Nutrinations: home and product pages, in Arabic and English. Its Arabic cart and account pages were not checked.
- Nutrascia: the Arabic home page only.
- Dr. Nutrition, Amazon.eg and Noon: their pages didn't load (blocked or timed out), so the Amazon.eg and Noon wording in this report comes from what's generally known about those sites, not from today's check.

## 2. Fix before launch: developer notes shown to shoppers

| Where | Current | Problem | Suggested |
|---|---|---|---|
| Create account page | «تجربة عضوية بسيطة مناسبة لروتينك، من غير ربط بنظام خلفي لسه.» | It tells shoppers the system "isn't connected to a backend yet". | «حساب واحد لكل طلباتك ونقاطك.» |
| Create account page | «جاهز للربط بالنظام الخلفي لاحقًا.» | Same. | «تابع طلباتك من مكان واحد.» |
| Create account page | «واجهة الحساب التجريبية» | "Trial account interface". | Remove. |
| Checkout (test payment) | «إتمام الطلب التجريبي بيستخدم مزود الدفع اليدوي من Medusa…»، «حالة الدفع بتتأكد من Medusa.» | Names the software and says it is a test. | Replaced when Paymob goes live; it must not ship. |

## 3. Stiff or "off" words

| Current | Suggested | Why |
|---|---|---|
| «لوحة الحساب» | «حسابي» (menu), «نظرة عامة» (tab) | "Dashboard" is admin language. Amazon.eg and Noon say «حسابي». |
| «اطّلع على الطلبات المرتبطة بحسابك.» | «تابع طلباتك.» | «اطّلع» and «المرتبطة بحسابك» read like a contract. |
| «إدارة اسمك وبريدك الإلكتروني وكلمة المرور.» | «عدّل اسمك وبريدك وكلمة المرور.» | «إدارة» is back-office language. A direct verb is better. |
| «اطّلع على نقاطك وسجلها.» | «رصيد نقاطك وكل ما كسبته.» | Same as above. |
| «تعذّر تحميل…» (14 times) | «لم نتمكن من تحميل…» | «تعذّر» is correct but literary. The suggestion is clearer and still MSA. |
| «مقدرناش نضيف المنتج للسلة. حاول تاني.» | «لم نتمكن من إضافة المنتج. حاول مرة أخرى.» | One voice (section 1). |
| «عُد إلى طلباتك لاختيار طلب متاح لهذا الحساب.» | «ارجع إلى طلباتك واختر طلبًا آخر.» | «عُد» and «متاح لهذا الحساب» are stiff. |
| «هذا ليس رقم موبايل مصري. استخدم ١١ رقماً…» | «رقم الموبايل غير صحيح. اكتب ١١ رقمًا يبدأ بـ 010 أو 011 أو 012 أو 015.» | Says what is wrong without blaming the shopper. |
| «غير مضاف» | «لم تُضِفه بعد» | The current text is a database state, not a sentence. |
| «مؤرشف» (order status) | «مغلق» | Archive is an internal concept. |
| «مسترد» / «مسترد جزئياً» | «تم رد المبلغ» / «تم رد جزء من المبلغ» | Clearer about the money. |
| «قيد الانتظار» (order) | «قيد التجهيز» | It says what is happening to the order. |
| «بانتظار الدفع» | «في انتظار الدفع» | More natural wording. |
| «مطلوب إجراء» | «مطلوب إجراء منك» | Says who must act. |
| «هذه التركيبة غير متاحة. اختر خيارات أخرى.» | «هذا الاختيار غير متاح. جرّب نكهة أو حجمًا آخر.» | «التركيبة» sounds chemical on a supplements site. |
| «تُفحص التقييمات لرصد الألفاظ المسيئة والرسائل المزعجة.» | «نراجع التقييمات قبل نشرها.» | Passive and legalistic. |
| «لا تُضمّن بيانات اتصال أو معلومات خاصة.» | «لا تكتب رقم هاتف أو بريدًا إلكترونيًا.» | Concrete, so the shopper knows what to leave out. |
| «سحب التقييم» / «جارٍ السحب…» / «نعم، اسحب التقييم» | «حذف التقييم» / «جارٍ الحذف…» / «احذف التقييم» | «سحب» (withdraw) is formal. The button names the action. |
| «محاولات كثيرة. حاول مرة أخرى لاحقاً.» | «محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.» | Says how long to wait. |
| «العافية» (14 times, for "wellness") | «الصحة» / «الصحة العامة» | «العافية» is literary. Shoppers search «صحة». |
| «البراند» (product page) and «العلامات التجارية» (everywhere else) | «الماركات» / «الماركة» everywhere | One term. «العلامات التجارية» is long and formal in a menu. «الماركة» is what Egyptian shoppers say and stays MSA. |
| «الفلاتر» / «تصفية المنتجات» / «إعادة ضبط الفلاتر» | «التصفية» / «تصفية المنتجات» / «مسح الكل» | One term. Amazon.eg says «تصفية». |
| «أضف إلى السلة» and «أضف للسلة» | «أضف إلى السلة» | One spelling. |
| «رقم الهاتف» (account) and «رقم الموبايل» (sign-up, checkout) | «رقم الموبايل» | One term. It is always a mobile number. |
| «اختار» (checkout) and «اختر» (account) | «اختر» | One voice. |
| «8 حروف» and «٨ أحرف» | «٨ أحرف» | Arabic numerals in Arabic text, and one word for "characters". |

## 4. Terms to use everywhere

| Concept | Use | Don't use |
|---|---|---|
| Try again | حاول مرة أخرى | حاول تاني |
| Loading… | جارٍ التحميل… | جاري |
| We couldn't… | لم نتمكن من… | مقدرناش / تعذّر |
| Brand | الماركة / الماركات | البراند / العلامة التجارية |
| Mobile number | رقم الموبايل | رقم الهاتف |
| Filters | التصفية | الفلاتر |
| Choose | اختر | اختار |
| Wellness | الصحة | العافية |
| My account | حسابي | لوحة الحساب |

## 5. Already good, keep

- **Order email:** «استلمنا طلبك رقم #… شكراً لاختيارك Vi2.» is warm and clear.
- **Health goals:** «دعم المناعة»، «صحة القلب»، «التوتر والنوم».
- **Product page:** «القيم الغذائية» (new, same as Nutrinations).
- **Checkout helper questions:** «هنوصّل فين؟» and «هنوصّل الطلب لمين؟». These are the one place dialect works well inside the UI, because they are friendly prompts rather than labels. They can stay as brand voice, or become «إلى أين نوصّل طلبك؟».
- **Information pages:** the draft notes («مطلوب من صاحب المتجر»، «صياغة مقترحة») show only in the owner preview. They still need final wording before launch.

## 6. Size of the change

About 120 strings, in four places:
- `lib/i18n.ts` (cart, checkout, sign-in, sign-up)
- `lib/account-copy.ts`
- `components/product-reviews/copy.ts`
- the product page

No layout changes. After approval it is one pass, then a check of every page in Arabic on desktop and mobile.
