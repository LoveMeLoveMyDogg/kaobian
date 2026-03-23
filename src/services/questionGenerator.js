import { DIFFICULTY_RING, FALLBACK_OPTIONS, FALLBACK_STEMS, TOPIC_RING } from '../constants/questionBank';

let generatorPromise;

async function getGenerator() {
  if (generatorPromise) {
    return generatorPromise;
  }

  generatorPromise = (async () => {
    const { env, pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1');
    env.allowLocalModels = true;
    env.useBrowserCache = true;
    return pipeline('text2text-generation', 'Xenova/flan-t5-small');
  })();

  return generatorPromise;
}

function buildPrompt(topic, difficulty, serial) {
  return `请生成 1 道适合微信小程序练习的 ${topic}${difficulty}单选题，输出 JSON，字段包含 stem, options, answer, analysis。题号提示：${serial}。options 仅含 A/B/C/D 四项，analysis 不超过 40 个字。`;
}

function sanitizeQuestion(question, fallbackMeta) {
  const stem = question?.stem?.trim() || FALLBACK_STEMS[fallbackMeta.topic];
  const options = ['A', 'B', 'C', 'D'].reduce((result, key) => {
    result[key] = question?.options?.[key]?.trim() || FALLBACK_OPTIONS[key];
    return result;
  }, {});
  const answer = ['A', 'B', 'C', 'D'].includes(question?.answer) ? question.answer : 'B';
  const analysis = question?.analysis?.trim() || `${fallbackMeta.topic}${fallbackMeta.difficulty}题，注意概念边界。`;
  return {
    stem,
    options,
    answer,
    analysis
  };
}

function buildFallbackQuestion(topic, difficulty, serial) {
  const answer = ['A', 'B', 'C', 'D'][serial % 4];
  return {
    stem: `${FALLBACK_STEMS[topic]}（${difficulty}·第 ${serial + 1} 题）`,
    options: { ...FALLBACK_OPTIONS },
    answer,
    analysis: `正确答案为 ${answer}，可结合 ${topic} 的核心概念回顾。`
  };
}

function parseGeneratedText(text) {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) {
    return null;
  }

  try {
    return JSON.parse(match[0]);
  } catch (error) {
    return null;
  }
}

export async function generateQuestion({ topic, difficulty, serial }) {
  const fallbackMeta = { topic, difficulty };

  try {
    const generator = await getGenerator();
    const output = await generator(buildPrompt(topic, difficulty, serial), {
      max_new_tokens: 160,
      temperature: 0.8,
      do_sample: true
    });
    const text = output?.[0]?.generated_text || '';
    const parsed = parseGeneratedText(text);
    if (parsed) {
      return sanitizeQuestion(parsed, fallbackMeta);
    }
  } catch (error) {
    console.warn('Transformers.js 题目生成失败，已回退模板题目。', error);
  }

  return buildFallbackQuestion(topic, difficulty, serial);
}

export function getTopicByCursor(cursor) {
  return TOPIC_RING[cursor % TOPIC_RING.length];
}

export function getDifficultyByCursor(cursor) {
  return DIFFICULTY_RING[cursor % DIFFICULTY_RING.length];
}
