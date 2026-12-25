import type { Language } from "@/lib/engine/reply";
import type { ShopkeeperId } from "@/lib/engine/types";

/**
 * 20 deals for evals/replies.ts, written before the replies were changed.
 * "*" marks a line with a specific point she should answer: another shop, cash,
 * a fault, bulk, loyalty, a fee, an extra, or a question.
 */
export interface ReplyDeal { id: string; keeper: ShopkeeperId; lang: Language; item: string; asking: number; target: number; lines: string[] }

const d = (id: string, keeper: ShopkeeperId, lang: Language, item: string, asking: number, target: number, ...lines: string[]): ReplyDeal => ({ id, keeper, lang, item, asking, target, lines });

export const REPLY_DEALS: ReplyDeal[] = [
  d("r01", "friendly", "hinglish", "Mixer grinder", 4500, 3500, "thoda kam karo na didi", "*bagal wali dukaan 3400 mein de rahi hai", "2800 de sakta hoon", "*cash dunga abhi, 3000", "3100 theek hai?"),
  d("r02", "stubborn", "hinglish", "Study table", 8000, 6400, "5000 mein de do", "*is par scratch hai, dekhiye", "5400", "*online 5900 ka mil raha hai", "5700 bas"),
  d("r03", "fast", "hinglish", "Jeans", 1800, 1250, "*do piece lunga, rate sahi lagao", "1000", "*UPI se abhi payment kar dunga", "1100", "1150 de doon?"),
  d("r04", "friendly", "hinglish", "Curtains", 3600, 2700, "*char set lungi, bulk ka rate do", "2200", "2300", "*main hamesha aapse hi leti hoon", "2400"),
  d("r05", "stubborn", "hinglish", "Pressure cooker", 2800, 2200, "*warranty kitne saal ki hai?", "1800", "*saath mein ek kadhai free de do", "1900", "*ye toh purana model hai"),
  d("r06", "fast", "hinglish", "Bluetooth speaker", 2200, 1600, "bahut mehnga hai", "1300", "*online pe sasta mil raha hai", "1400", "*cash hai mere paas, 1450"),
  d("r07", "friendly", "hinglish", "Ceiling fan", 3200, 2500, "2000", "*delivery charge mat lo", "2100", "*dusri dukaan ne 2300 bola", "2200 kar do"),
  d("r08", "stubborn", "hinglish", "Bicycle", 7500, 5800, "*seat thodi fati hui hai", "4800", "5000", "*cash abhi deta hoon", "5200"),
  d("r09", "friendly", "hi", "साड़ी", 6000, 4600, "दीदी, बहुत महँगी है", "3800 दूँगी", "*सामने वाली दुकान 4200 में दे रही है", "4000", "*नकद दे रही हूँ अभी"),
  d("r10", "stubborn", "hi", "दीवार घड़ी", 1500, 1150, "1000 में दे दीजिए", "*इस पर खरोंच है", "1020", "*दो घड़ियाँ लूँगा", "1050"),
  d("r11", "fast", "hi", "बैग", 1600, 1150, "*ऑनलाइन सस्ता मिल रहा है", "950", "*अभी नकद दूँगा", "1000", "थोड़ा और कम कीजिए"),
  d("r12", "friendly", "hi", "कुकर", 2600, 2000, "*मैं पुराना ग्राहक हूँ, कुछ कम कीजिए", "1600", "1700", "*साथ में एक कड़ाही दे दीजिए", "1750"),
  d("r13", "stubborn", "hi", "गैस चूल्हा", 5200, 4100, "3500", "*ये पुराना मॉडल है", "3600", "*पैकिंग का पैसा मत लीजिए", "3700"),
  d("r14", "fast", "hi", "चश्मा", 1200, 850, "700", "*ये असली है क्या?", "750", "*तीन चश्मे लूँगा", "780"),
  d("r15", "friendly", "en", "Kurta set", 2400, 1800, "That is too expensive", "*The shop next door is asking 1700", "1500", "*I will pay cash right now", "1600"),
  d("r16", "stubborn", "en", "Sofa cover", 2600, 2000, "1700", "*There is a stain here", "1750", "*It is cheaper online", "1800"),
  d("r17", "fast", "en", "Office chair", 6500, 4900, "*I need four chairs for my office", "4200", "4400", "*Please drop the delivery charge", "4500"),
  d("r18", "friendly", "en", "Table lamp", 1400, 1050, "900", "*Does it come with a bulb?", "920", "*I always buy from you", "950"),
  d("r19", "stubborn", "en", "Trolley bag", 4000, 3100, "Can you reduce it a little?", "*The zip looks loose", "2700", "2750", "*I can pay by UPI this minute"),
  d("r20", "fast", "en", "Watch", 3000, 2200, "1800", "*Another shop quoted me 2100", "1900", "*Is it water resistant?", "2000"),
];
