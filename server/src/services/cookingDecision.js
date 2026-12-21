import { stepGuidance } from '../../../shared/cookingDecision.mjs';
import { scaleQuantity } from '../../../shared/quantity.mjs';

const command = (type, params) => ({ source: 'command', reply: null, action: { type, ...params } });
const normalize = text => text.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

const numbers = new Map();
const units = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
for (let n = 1; n <= 180; n += 1) {
  const tens = Math.floor(n / 10) % 10;
  const digit = n % 10;
  const words = n >= 100 ? ['một trăm'] : [];
  if (tens > 1) words.push(units[tens], 'mươi');
  else if (tens === 1) words.push('mười');
  else if (n > 100) words.push('lẻ');
  if (digit) {
    if (digit === 5 && tens) words.push('lăm');
    else if (digit === 1 && tens > 1) words.push('mốt');
    else words.push(units[digit]);
  }
  numbers.set(words.join(' '), n);
}

// Only remove framing at the edges. Never search for a command inside a sentence.
function requestText(text) {
  return normalize(text).replace(/^bếp ơi,? /, '').replace(/[.!]$/, '')
    .replace(/^(?:(?:mình|tôi) muốn |cho (?:mình|tôi) |rồi, )/, '')
    .replace(/ (?:giúp|giùm|cho) (?:mình|tôi|anh|chị|em)(?: nhé| nha)?$/, '')
    .replace(/(^| )tiếp đi$/, '$1bước tiếp')
    .replace(/ (?:nhé|nha|đi|nào)(?: bếp| em)?$/, '');
}

function timerMinutes(q) {
  q = q.replace(/^(?:đặt hẹn giờ|bấm giờ|bật đồng hồ|đặt đồng hồ đếm ngược|đếm ngược|canh giúp mình) /, 'hẹn ')
    .replace(/ kể từ bây giờ$/, '');
  if (/^hẹn(?: giờ)? một phần tư tiếng$/.test(q)) return 15;
  const hours = q.match(/^(?:hẹn(?: giờ)?(?: mới)?|canh(?: cho mình)?) (nửa|một|hai|ba|[1-3]) (?:tiếng|giờ)$/u);
  if (hours) return hours[1] === 'nửa' ? 30 : (numbers.get(hours[1]) ?? Number(hours[1])) * 60;
  const match = q.match(/^(?:hẹn(?: giờ)?(?: mới)?|canh(?: cho mình)?|set a timer for) (.+) (?:phút|minutes?)$/u);
  if (!match) return null;
  return /^\d{1,3}$/.test(match[1]) ? Number(match[1]) : numbers.get(match[1]) ?? null;
}

export function decide(turn, recipe, answerQuestion) {
  const { timer, stepNumber, omittedIngredientIds } = turn;
  const en = turn.locale === 'en';
  const answer = (source, vi, english) => ({ source, action: null, reply: en ? english : vi });
  const ask = (vi, english) => answer('clarification', vi, english);
  const suggest = (vi, english) => answer('suggestion', vi, english);
  const fact = (vi, english = vi) => answer('recipe', vi, english);
  const q = requestText(turn.utterance);
  const index = recipe.steps.findIndex(step => step.stepNumber === stepNumber);
  const step = recipe.steps[index];
  const omitted = recipe.ingredients.filter(row => omittedIngredientIds.includes(row.id));

  if (/mùi lạ|ôi thiu|bốc mùi|hư hỏng|spoiled|smells? (bad|off)/.test(q)) {
    return suggest('Dừng dùng món đáng ngờ. Đừng nếm hoặc cố át mùi.', 'Stop using the suspect food. Do not taste it or mask the smell.');
  }
  const previous = turn.recentTurns ?? [];
  const allergyContext = previous.some(pair => /dị ứng|allerg/i.test(pair.user));
  if (/dị ứng|allerg/.test(q) || (allergyContext && /dùng|ăn được|thay|nhãn|safe|can i eat/.test(q))) {
    return suggest('Mình không thể xác nhận an toàn. Kiểm tra nhãn, thành phần và nguy cơ tiếp xúc chéo, tránh dùng khi chưa chắc.',
      'I cannot confirm safety. Check the label, ingredients and cross-contact risk. Avoid it if unsure.');
  }
  const minutes = timerMinutes(q);
  if (minutes === null && /chín|an toàn|cooked|safe to eat/.test(q)) {
    return suggest('Không thể xác nhận độ chín từ ảnh, màu hay thời gian. Hãy kiểm tra bằng nhiệt kế thực phẩm.',
      'A photo, color or time cannot confirm doneness. Check with a food thermometer.');
  }
  if (/cháy dầu|rò gas|chập điện|gas leak|grease fire/.test(q)) {
    return suggest('Hãy tránh xa nơi nguy hiểm và liên hệ dịch vụ khẩn cấp tại địa phương.', 'Move away from danger and contact local emergency services.');
  }
  if (/^(?:(?:(?:tôi làm )?xong rồi|sốt sánh rồi),? )?(?:(?:(?:chuyển )?sang|qua|tiến tới|mở) bước (?:tiếp(?: theo)?|sau|kế(?: tiếp)?)|chuyển bước|xong bước này rồi|bước tiếp|đi tiếp|next step)$/.test(q)) {
    return index < recipe.steps.length - 1 ? command('NEXT_STEP')
      : ask('Đây là bước cuối. Bạn hãy bấm Hoàn thành khi sẵn sàng.', 'Last step. Press Finish when ready.');
  }
  if (/^(?:quay lại|lùi(?: lại)?(?: (?:một|1) bước)?|(?:(?:về(?: lại)?|trở lại|quay (?:lại|về)|cho xem lại) )?bước (?:liền )?trước|previous step)$/.test(q)) {
    return index > 0 ? command('PREV_STEP') : fact('Đây là bước đầu tiên.', 'This is the first step.');
  }
  if (minutes !== null) {
    return minutes >= 1 && minutes <= 180 ? command('START_TIMER', { minutes })
      : ask('Bạn chọn từ 1 đến 180 phút nhé.', 'Choose 1 to 180 minutes.');
  }
  if (/^hẹn giờ theo bước này$/.test(q)) {
    const times = [...step.instruction.matchAll(/(\d+(?:\s*(?:[-–]|đến)\s*\d+)?)\s*phút/gu)].map(m => m[1]);
    if (step.durationMinutes) times.push(String(step.durationMinutes));
    const choices = [...new Set(times)];
    if (choices.join(' ').length > 400) return ask('Có nhiều mốc. Bạn muốn hẹn bao nhiêu phút?', 'Which time do you want?');
    return ask((choices.length ? 'Bước này ghi ' + choices.join(' hoặc ') + ' phút. ' : '') + 'Bạn muốn hẹn bao nhiêu phút?',
      'How many minutes should I set? ' + choices.join(' or '));
  }
  if (/^(?:(?:cho |khoan, )?tạm (?:dừng|ngưng|ngừng)(?: giờ| đồng hồ| bộ đếm| hẹn giờ)?|ngưng đồng hồ(?: chút)?|dừng đếm ngược(?: lại đã)?|pause timer)$/.test(q) && timer?.status === 'running') return command('PAUSE_TIMER');
  if (/^(?:tiếp tục(?: giờ| đồng hồ| đếm ngược| tính giờ)?|chạy tiếp đồng hồ|cho đồng hồ chạy lại|bật lại bộ hẹn giờ|đếm tiếp|resume timer)$/.test(q) && timer?.status === 'paused') return command('RESUME_TIMER');
  if (/^(?:(?:(?:cho |cộng |kéo dài |tăng thời gian )?thêm|cộng) (?:đúng )?(?:1|một) phút(?: nữa| thôi| vào đồng hồ)?|add one minute)$/.test(q) && timer) return command('ADD_MINUTE');
  if (/^(?:dừng đi|dừng)$/.test(q)) return ask('Bạn muốn dừng đọc hay tạm dừng đồng hồ?', 'Stop reading or pause the timer?');
  if (/^(?:xong chưa|done yet)\??$/.test(q)) {
    if (/nêm/i.test(step.instruction)) return suggest('Kiểm tra xem gia vị đã hòa đều trong sốt chưa. Bạn thấy thế nào?', 'Check if the seasoning is evenly mixed. How does it look?');
    return suggest('Hãy kiểm tra màu và độ sánh theo hướng dẫn của bước này. Bạn thấy thế nào?', 'Check the color and consistency against this step. How does it look?');
  }
  if (previous.at(-1)?.user === 'too salty') {
    if (/^(?:còn|có)(?: một quả| cà chua)?$/.test(q)) return suggest('Thử làm thêm sốt cà không nêm rồi trộn từng chút.', 'Mix in a little unsalted tomato sauce.');
    if (/^(?:hết|không còn)(?: cà chua)?$/.test(q)) return suggest('Múc bớt sốt mặn và thử pha loãng một phần nhỏ.', 'Remove some sauce and dilute a small portion.');
  }
  if (/^(?:đừng|không(?! có )|chưa xong)/.test(q)) return fact('Mình giữ nguyên bước và đồng hồ.', 'Step and timer unchanged.');
  if (/^(?:mặn quá|quá mặn|too salty)$/.test(q)) {
    if (recipe.ingredients.some(row => normalize(row.displayName) === 'cà chua' && !omitted.includes(row))) {
      return ask('Bạn còn cà chua để làm thêm sốt không nêm không?', 'Do you have tomatoes for unsalted sauce?');
    }
    return suggest('Bạn thử pha loãng một phần nhỏ với nước hoặc sốt không nêm nhé.', 'Try diluting a small portion with water or unsalted sauce.');
  }
  if (/^sốt còn loãng$/.test(q)) return suggest('Thử mở nắp và đảo nhẹ cho sốt cô lại. Bạn muốn thêm một phút không?', 'Try stirring uncovered to thicken. Add a minute?');

  const ingredientRequest = q
    .replace(/^bỏ qua (?:phần )?/, 'bỏ ').replace(/^bỏ (.+) ra$/, 'bỏ $1')
    .replace(/^loại (.+) khỏi danh sách$/, 'bỏ $1')
    .replace(/^thêm lại (?:phần )?/, 'dùng lại ').replace(/^(?:cho|thêm) (.+) (?:vào|trở) lại$/, 'dùng lại $1')
    .replace(/^cho dùng lại /, 'dùng lại ').replace(/^dùng lại (.+) như cũ$/, 'dùng lại $1');
  const change = ingredientRequest.match(/^(?:thôi,? )?(?:mình )?(?:đã )?(hết|bỏ|không có|có|tìm thấy|dùng lại|khôi phục|omit|restore) (.+?)(?: rồi)?$/);
  if (change) {
    const rows = recipe.ingredients.filter(row => normalize(row.displayName) === change[2]);
    if (rows.length !== 1) return ask('Bạn muốn thay đổi nguyên liệu nào?', 'Which ingredient do you mean?');
    const ingredientId = rows[0].id;
    const restore = /^(có|tìm thấy|dùng lại|khôi phục|restore)$/.test(change[1]);
    if (restore !== omittedIngredientIds.includes(ingredientId)) return fact('Danh sách đã đúng như vậy.', 'The list already matches.');
    if (!restore && omitted.length >= 20) return ask('Bạn đã bỏ 20 nguyên liệu.', 'You have omitted 20 ingredients.');
    return command(restore ? 'RESTORE_INGREDIENT' : 'OMIT_INGREDIENT', { ingredientId });
  }
  if (/bao nhiêu|mấy |how much|how many/.test(q)) {
    const rows = recipe.ingredients.filter(row => q.includes(normalize(row.displayName)));
    if (rows.length > 1) return ask('Bạn hỏi lượng nguyên liệu nào?', 'Which ingredient do you mean?');
    const row = rows[0];
    if (!row?.quantity) {
      if (/đường/.test(q) && recipe.steps.some(s => /chút đường/i.test(s.instruction))) {
        return fact('Công thức chỉ ghi chút đường, không ghi số gam.', 'The recipe says a little sugar, without grams.');
      }
      return fact('Công thức không ghi lượng cụ thể.', 'No exact amount is specified.');
    }
    if (omitted.includes(row)) return fact('Bạn đã bỏ nguyên liệu này cho bữa này.', 'You omitted this ingredient for this meal.');
    const known = recipe.servings > 0 && turn.servings > 0;
    const quantity = scaleQuantity(row.quantity, known ? turn.servings / recipe.servings : 1);
    const amount = [row.displayName, quantity, row.unit].filter(Boolean).join(' ');
    return known ? fact(amount) : fact('Thiếu số phần để quy đổi. Lượng gốc ' + amount, 'Missing serving count. Original amount ' + amount);
  }
  if (/^trong lúc chờ làm gì\??$/.test(q)) {
    const next = recipe.steps[index + 1];
    const hint = next && stepGuidance(next, recipe.ingredients, omittedIngredientIds);
    if (hint && hint.length < 500) return suggest('Bạn có thể chuẩn bị cho bước sau. ' + hint, 'Prepare for the next step. ' + hint);
    return suggest('Bạn có thể chuẩn bị đĩa để dọn món.', 'Get a serving plate ready.');
  }
  if (/^(?:đọc lại|nhắc lại|bước này|bước cuối|bước sau|bước tiếp theo|repeat|last step|what is next)(?: làm gì)?\??$/.test(q)) {
    const target = /cuối|last/.test(q) ? recipe.steps.at(-1) : /sau|tiếp theo|next/.test(q) ? recipe.steps[index + 1] : step;
    const text = target && stepGuidance(target, recipe.ingredients, omittedIngredientIds);
    if (text && text.length <= 560) return fact('Bước ' + target.stepNumber + '. ' + text, 'Step ' + target.stepNumber + '. ' + text);
    return ask('Hãy kiểm tra bước gốc và các thay đổi của bạn.', 'Review the original step and your changes.');
  }
  const local = ask('Bạn có thể hỏi lượng nguyên liệu, nhắc lại bước hoặc gửi một lệnh mỗi lần.', 'Ask about amounts, repeat a step or send one command at a time.');
  return answerQuestion ? answerQuestion(turn, recipe, local) : local;
}
