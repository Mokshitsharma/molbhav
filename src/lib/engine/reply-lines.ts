import type { Decision, Tactic, Tell } from "./types";

/**
 * Lines that are always safe to say, for when the model is slow, down or wrong.
 * In each list no two lines start with the same word, so she can avoid her last few openings.
 * They fit a man or a woman, and never guess if the buyer is one.
 */
export interface Lines { hinglish: readonly string[]; hi: readonly string[]; en: readonly string[] }

export const LINES: Record<Decision["reason"], Lines> = {
  met_price: {
    hinglish: ["ठीक है, {p} में deal पक्की! अभी pack कर देते हैं।", "बढ़िया! {p} में आपका हुआ, अभी pack करते हैं।", "लीजिए, आपका हुआ, {p} में।", "अच्छा सौदा है, {p} में ले जाइए।"],
    hi: ["ठीक है, {p} में सौदा पक्का! अभी बाँध देते हैं।", "बढ़िया! {p} में आपका हुआ, अभी बाँध देते हैं।", "लीजिए, आपका हुआ, {p} में।", "अच्छा सौदा है, {p} में ले जाइए।"],
    en: ["Alright, {p} it is. Deal! I'll pack it right away.", "Good, it's yours for {p}. Let me pack it.", "Done! That will be {p}.", "Wonderful, we agree on {p}. I'll wrap it up."],
  },
  good_offer: {
    hinglish: ["चलिए, आपके लिए {p} में दे देते हैं। Deal पक्की!", "मान गए आपको! {p} में ले जाइए।", "ठीक है, आपकी बात रही। {p} में आपका हुआ।", "अच्छा, इतने में दे देते हैं। {p}, deal पक्की!"],
    hi: ["चलिए, आपके लिए {p} में दे देते हैं। सौदा पक्का!", "मान गए आपको! {p} में ले जाइए।", "ठीक है, आपकी बात रही। {p} में आपका हुआ।", "अच्छा, इतने में दे देते हैं। {p}, सौदा पक्का!"],
    en: ["Fine, for you, {p}. It's a deal!", "You bargain well! Take it for {p}.", "Okay, you win. It's yours for {p}.", "Alright, I can live with that. {p}, deal!"],
  },
  conceded: {
    hinglish: ["देखिए, आपके लिए {p} कर देते हैं। अब बताइए।", "चलिए, थोड़ा हम नीचे आए, थोड़ा आप ऊपर आइए: {p}।", "आपकी बात मान ली, अब भाव {p} है।", "ठीक है, कुछ कम कर दिया। {p} कैसा रहेगा?", "अच्छा, {p} लगा लीजिए, अब तो ठीक है?"],
    hi: ["देखिए, आपके लिए {p} कर देते हैं। अब बताइए।", "चलिए, थोड़ा हम नीचे आए, थोड़ा आप ऊपर आइए: {p}।", "आपकी बात मान ली, अब भाव {p} है।", "ठीक है, कुछ कम कर दिया। {p} कैसा रहेगा?", "अच्छा, {p} लगा लीजिए, अब तो ठीक है?"],
    en: ["Look, for you I can do {p}. What do you say?", "Okay, I have come down a little. How about {p}?", "Let me meet you part of the way: {p}.", "Fine, I heard you. The price is now {p}.", "Suppose we say {p}. Does that work?"],
  },
  called_back: {
    hinglish: ["अरे रुकिए! {p} में ले जाइए।", "सुनिए तो! आपके लिए {p} लगा देते हैं।", "वापस आइए, बात करते हैं। {p} में दे देते हैं।", "एक मिनट! {p} चलेगा?"],
    hi: ["अरे रुकिए! {p} में ले जाइए।", "सुनिए तो! आपके लिए {p} लगा देते हैं।", "वापस आइए, बात करते हैं। {p} में दे देते हैं।", "ठहरिए ज़रा! {p} चलेगा?"],
    en: ["Wait, wait! Take it for {p}.", "Hold on, don't go. I can do {p}.", "Come back! Let's settle at {p}.", "One minute! Will {p} work?"],
  },
  too_low: {
    hinglish: ["अरे, इतने में कैसे होगा? {p} का माल है। थोड़ा ठीक बोलिए।", "इतना कम? माल देखिए, फिर बोलिए। भाव {p} है।", "नहीं नहीं, यह तो बहुत नीचे चला गया। अभी {p} चल रहा है।", "मज़ाक कर रहे हैं आप! {p} से बात शुरू है, कुछ ठीक offer दीजिए।"],
    hi: ["अरे, इतने में कैसे होगा? {p} का माल है। थोड़ा ठीक बोलिए।", "इतना कम? माल देखिए, फिर बोलिए। भाव {p} है।", "नहीं नहीं, यह तो बहुत नीचे चला गया। अभी {p} चल रहा है।", "सोचकर बोलिए! भाव {p} है, कुछ ठीक दाम लगाइए।"],
    en: ["How can I sell it at that? The price is {p}. Give me a fair offer.", "That is far too low. We are at {p}, so try again.", "No, no, look at the piece first. It is {p}.", "You must be joking! Start closer to {p}."],
  },
  went_backwards: {
    hinglish: ["अभी तो आपने ज़्यादा बोला था! मेरा भाव {p} ही है।", "यह क्या, आप तो पीछे चले गए! भाव {p} है।", "पहले वाला offer अच्छा था। हमारी तरफ़ से {p}।", "उल्टी गिनती मत कीजिए! {p} पर बात चल रही है।"],
    hi: ["अभी तो आपने ज़्यादा बोला था! मेरा भाव {p} ही है।", "यह क्या, आप तो पीछे चले गए! भाव {p} है।", "पहले आपने बेहतर दाम बोला था। हमारी तरफ़ से {p}।", "उल्टी गिनती मत कीजिए! {p} पर बात चल रही है।"],
    en: ["You offered more a moment ago! My price stays {p}.", "Wait, you are going backwards! It is still {p}.", "Your last offer was better. I am at {p}.", "Counting down now? We were talking about {p}."],
  },
  at_limit: {
    hinglish: ["भाव {p} ही लगेगा।", "मैंने काफ़ी सोचकर बोला है: {p}।", "इस पर तो {p} ही बनता है।", "हिसाब वही है, {p}।"],
    hi: ["भाव {p} ही लगेगा।", "हमने काफ़ी सोचकर बोला है: {p}।", "इस पर तो {p} ही बनता है।", "हिसाब वही है, {p}।"],
    en: ["The price is {p}.", "I have thought about it, and it stays {p}.", "For this piece it has to be {p}.", "My answer is the same: {p}."],
  },
  name_a_price: {
    hinglish: ["अभी {p} है। आप बताइए, कितना देंगे?", "आप अपना दाम बोलिए, मेरा भाव {p} है।", "कितना सोचकर आए हैं? यहाँ {p} चल रहा है।", "भाव {p} है, पर आप कुछ बोलिए तो सही।"],
    hi: ["अभी {p} है। आप बताइए, कितना देंगे?", "आप अपना दाम बोलिए, मेरा भाव {p} है।", "कितना सोचकर आए हैं? यहाँ {p} चल रहा है।", "भाव {p} है, पर आप कुछ बोलिए तो सही।"],
    en: ["It's {p} right now. Tell me, what will you pay?", "You name a price. Mine is {p}.", "What did you have in mind? I am asking {p}.", "Give me a number to work with. We are at {p}."],
  },
  confirm_amount: {
    hinglish: ["ज़रा साफ़ बताइए, आपने {p} बोला क्या?", "क्या मैंने सही सुना, {p}?", "आपने {p} बोला, ठीक?", "एक बार फिर बताइए, {p} ही ना?"],
    hi: ["ज़रा साफ़ बताइए, आपने {p} बोला क्या?", "क्या मैंने सही सुना, {p}?", "आपने {p} बोला, ठीक?", "फिर से बताइए, {p} ही ना?"],
    en: ["Let me check, did you say {p}?", "Did I hear {p}?", "You said {p}, right?", "Sorry, was that {p}?"],
  },
  small_talk: {
    hinglish: ["जी, चीज़ बढ़िया है। भाव {p} है, आप बोलिए।", "आराम से देख लीजिए। {p} का है।", "हाथ में लेकर देखिए, फिर भाव की बात करते हैं। अभी {p} है।", "अच्छा सवाल है, पर पहले भाव: {p}।"],
    hi: ["जी, चीज़ बढ़िया है। भाव {p} है, आप बोलिए।", "आराम से देख लीजिए। {p} का है।", "हाथ में लेकर देखिए, फिर भाव की बात करते हैं। अभी {p} है।", "अच्छा सवाल है, पर पहले भाव: {p}।"],
    en: ["It's a good piece. The price is {p}. Your turn.", "Have a proper look first. It is {p}.", "Please check it yourself. I am asking {p}.", "Good question, but let's talk price: {p}."],
  },
  out_of_patience: {
    hinglish: ["रहने दीजिए, इतने में नहीं हो पाएगा। नमस्ते।", "माफ़ कीजिए, बात नहीं बन रही। फिर मिलते हैं।", "छोड़िए, हमारा हिसाब नहीं बैठेगा। नमस्ते।", "बस, अब इस पर और बात नहीं होगी। धन्यवाद।"],
    hi: ["रहने दीजिए, इतने में नहीं हो पाएगा। नमस्ते।", "माफ़ कीजिए, बात नहीं बन रही। फिर मिलते हैं।", "छोड़िए, हमारा हिसाब नहीं बैठेगा। नमस्ते।", "बस, अब इस पर और बात नहीं होगी। धन्यवाद।"],
    en: ["Let's leave it. I can't do it at that price. Goodbye.", "Sorry, this is not working out. Goodbye.", "We won't agree today. Thank you for coming.", "Enough bargaining for now. Namaste."],
  },
  out_of_rounds: {
    hinglish: ["बहुत देर हो गई, और भी customer हैं। फिर कभी आइए।", "अब मुझे बाकी customer भी देखने हैं। फिर आइएगा।", "काफ़ी बात हो गई, आज नहीं बनेगा। नमस्ते।", "फिर किसी दिन बात करेंगे, अभी दुकान देखनी है।"],
    hi: ["बहुत देर हो गई, और भी ग्राहक हैं। फिर कभी आइए।", "अब मुझे बाकी ग्राहक भी देखने हैं। फिर आइएगा।", "काफ़ी बात हो गई, आज नहीं बनेगा। नमस्ते।", "फिर किसी दिन बात करेंगे, अभी दुकान देखनी है।"],
    en: ["I have other customers waiting. Come back another day.", "We have talked long enough. Another time, maybe.", "Time to look after the shop. Please come again.", "Let's stop here for today. Namaste."],
  },
  buyer_walked: {
    hinglish: ["ठीक है, जैसी आपकी मर्ज़ी। फिर आइएगा।", "कोई बात नहीं, सोचकर आइए। नमस्ते।", "अच्छा, दुकान यहीं है। फिर मिलेंगे।", "जी, धन्यवाद। फिर आइएगा।"],
    hi: ["ठीक है, जैसी आपकी मर्ज़ी। फिर आइएगा।", "कोई बात नहीं, सोचकर आइए। नमस्ते।", "अच्छा, दुकान यहीं है। फिर मिलेंगे।", "जी, धन्यवाद। फिर आइएगा।"],
    en: ["As you wish. Do come again.", "No problem, think it over. Goodbye.", "Alright, the shop is always here. See you.", "Thank you for stopping by. Namaste."],
  },
};

export const ASK_AGAIN: Lines = {
  hinglish: ["ज़रा साफ़ बताइए, कितने रुपये बोले आपने?", "माफ़ कीजिए, दाम ठीक से सुनाई नहीं दिया। फिर बोलिए?", "कितने बोले आपने? एक बार और।", "आवाज़ साफ़ नहीं आई, दाम फिर से बोलिए।"],
  hi: ["ज़रा साफ़ बताइए, कितने रुपये बोले आपने?", "माफ़ कीजिए, दाम ठीक से सुनाई नहीं दिया। फिर बोलिए?", "कितने बोले आपने? एक बार और।", "आवाज़ साफ़ नहीं आई, दाम फिर से बोलिए।"],
  en: ["Sorry, how many rupees did you say?", "I missed the amount. Say it again?", "How much was that, please?", "Could you repeat the price for me?"],
};

/** Said after the price. The pressure must match the engine's choice, because the bluff meter listens for it. */
export const FINAL_LINES: Record<Tell, Lines> = {
  calm: {
    hinglish: ["यह final है।", "यही मेरा final price है।", "बस, final यही है।", "Final भाव यही रहेगा।"],
    hi: ["यह फ़ाइनल है।", "यही मेरा फ़ाइनल दाम है।", "बस, फ़ाइनल यही है।", "फ़ाइनल भाव यही रहेगा।"],
    en: ["That's my final price.", "This is final.", "My final price, that's all.", "And that is final."],
  },
  hurry: {
    hinglish: ["यह final है, जल्दी बोलिए, और customer खड़े हैं!", "Final price, अभी लेना है तो बोलिए, लोग इंतज़ार में हैं!", "जल्दी कीजिए, final है, अगला customer तैयार है!", "Final बोल दिया, देर मत कीजिए, निकल जाएगा!"],
    hi: ["यह फ़ाइनल है, जल्दी बोलिए, और ग्राहक खड़े हैं!", "फ़ाइनल दाम है, अभी लेना है तो बोलिए, लोग इंतज़ार में हैं!", "जल्दी कीजिए, फ़ाइनल है, अगला ग्राहक तैयार है!", "फ़ाइनल बोल दिया, देर मत कीजिए, निकल जाएगा!"],
    en: ["Final price, decide fast, others are waiting!", "That's final, quick, the next customer wants it!", "Final, and hurry, it will be gone!", "My final price, tell me now, there is a line!"],
  },
  loss: {
    hinglish: ["यह final है, इसमें भी मेरा नुकसान है।", "Final है, इस पर तो कुछ बच भी नहीं रहा।", "इसमें भी घाटा है मेरा, final समझिए।", "Final बोल रहे हैं, जेब से जा रहा है।"],
    hi: ["यह फ़ाइनल है, इसमें भी मेरा नुकसान है।", "फ़ाइनल है, इस पर तो कुछ बच भी नहीं रहा।", "इसमें भी घाटा है मेरा, फ़ाइनल समझिए।", "फ़ाइनल बोल रहे हैं, जेब से जा रहा है।"],
    en: ["That's final, I'm losing money even at this.", "Final, and I make nothing on it.", "This is final, it already costs me more.", "My final price, and it is a loss for me."],
  },
  rapport: {
    hinglish: ["यह final है, आप तो घर जैसे हैं, इसलिए दे रहे हैं।", "Final है, और सिर्फ़ आपके लिए, आप अपने हैं।", "अपनों से क्या छिपाना, final यही है।", "Final बोल दिया, घर वाली बात है।"],
    hi: ["यह फ़ाइनल है, आप तो घर जैसे हैं, इसलिए दे रहे हैं।", "फ़ाइनल है, और सिर्फ़ आपके लिए, आप अपने हैं।", "अपनों से क्या छिपाना, फ़ाइनल यही है।", "फ़ाइनल बोल दिया, घर वाली बात है।"],
    en: ["That's final, and only because you're like family.", "Final, and I would do it for no one else.", "This is final, just for you, you are one of us.", "My final price, because you feel like family."],
  },
};

/** A few words on the reason the buyer gave, said before the price. */
export const POINT_LINES: Record<Exclude<Tactic, "none">, Lines> = {
  competing_quote: {
    hinglish: ["दूसरी जगह का माल भी देख लीजिए, फ़र्क समझ आएगा।", "वहाँ सस्ता होगा, पर quality मिला लीजिए।", "हर दुकान का माल अलग होता है।", "सबका अपना भाव है, हमारा माल सामने है।"],
    hi: ["दूसरी जगह का माल भी देख लीजिए, फ़र्क समझ आएगा।", "वहाँ सस्ता होगा, पर माल मिला लीजिए।", "हर दुकान का माल अलग होता है।", "सबका अपना भाव है, हमारा माल सामने है।"],
    en: ["Compare their piece with this one first.", "Others may be cheaper, but check the quality.", "Every shop has its own goods.", "Maybe so, but look at what you get here."],
  },
  bulk: {
    hinglish: ["ज़्यादा ले रहे हैं, यह तो अच्छी बात है।", "एक से ज़्यादा लेंगे तो सोचना पड़ेगा।", "इतने सारे? फिर तो कुछ करना होगा।", "Quantity की बात सही है।"],
    hi: ["ज़्यादा ले रहे हैं, यह तो अच्छी बात है।", "एक से ज़्यादा लेंगे तो सोचना पड़ेगा।", "इतने सारे? फिर तो कुछ करना होगा।", "गिनती की बात सही है।"],
    en: ["Buying more is a good reason.", "More than one? Then let me think.", "A bigger order helps us both.", "Quantity does count."],
  },
  bundle: {
    hinglish: ["साथ में free देना मुश्किल है।", "मुफ़्त वाली चीज़ का भी दाम होता है।", "वो अलग item है, इसकी बात करते हैं।", "Free तो नहीं हो पाएगा।"],
    hi: ["साथ में मुफ़्त देना मुश्किल है।", "मुफ़्त वाली चीज़ का भी दाम होता है।", "वो अलग चीज़ है, इसकी बात करते हैं।", "ऐसे मुफ़्त तो नहीं हो पाएगा।"],
    en: ["Adding something free is hard.", "Even the free item costs me.", "That is a separate item, let's settle this one.", "Extras I can't give away."],
  },
  remove_fee: {
    hinglish: ["Charge की बात समझ गए।", "वो extra charge अलग मेहनत का है।", "उस charge की चिंता छोड़िए, पूरा भाव देखिए।", "अलग charge किसी को अच्छा नहीं लगता।"],
    hi: ["ऊपर के पैसे की बात समझ गए।", "वो पैसा अलग मेहनत का है।", "उस पैसे की चिंता छोड़िए, पूरा भाव देखिए।", "अलग से पैसा किसी को अच्छा नहीं लगता।"],
    en: ["I understand about the extra charge.", "That charge pays for real work.", "Forget the charge, look at the full price.", "Nobody likes extra charges, true."],
  },
  cash: {
    hinglish: ["अभी payment कर रहे हैं, यह अच्छा है।", "तुरंत पैसे मिलें तो आसानी रहती है।", "Payment की बात अच्छी लगी।", "हाथ के हाथ पैसे, यह हुई ना बात।"],
    hi: ["अभी पैसे दे रहे हैं, यह अच्छा है।", "तुरंत पैसे मिलें तो आसानी रहती है।", "नकद की बात अच्छी लगी।", "हाथ के हाथ पैसे, यह हुई ना बात।"],
    en: ["Paying right now, that helps.", "Ready money is always welcome.", "Good, no waiting for payment.", "Instant payment, I like that."],
  },
  loyalty: {
    hinglish: ["पुराने customer की बात अलग है।", "हमेशा आते हैं, यह याद है।", "रोज़ का रिश्ता है, मानते हैं।", "आपका आना अच्छा लगता है।"],
    hi: ["पुराने ग्राहक की बात अलग है।", "हमेशा आते हैं, यह याद है।", "रोज़ का रिश्ता है, मानते हैं।", "आपका आना अच्छा लगता है।"],
    en: ["A regular customer does matter.", "You keep coming back, I value that.", "Regulars get a fair hearing here.", "Old customers are special, true."],
  },
  defect: {
    hinglish: ["कमी आपने सही पकड़ी।", "हाँ, वो बात मानते हैं।", "नज़र तेज़ है आपकी!", "उस बात का हिसाब रख लेते हैं।"],
    hi: ["कमी आपने सही पकड़ी।", "हाँ, वो बात मानते हैं।", "नज़र तेज़ है आपकी!", "उस बात का हिसाब रख लेते हैं।"],
    en: ["You spotted that, fair enough.", "Yes, I see what you mean.", "Sharp eyes! I won't argue.", "That point is fair."],
  },
};
