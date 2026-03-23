import { DAILY_SIZE, RING_CAPACITY, STORAGE_KEYS } from '../constants/questionBank';
import { formatDayStamp } from '../utils/date';
import { getStorageSync, setStorage } from '../utils/storage';
import { generateQuestion, getDifficultyByCursor, getTopicByCursor } from './questionGenerator';

function createDefaultState() {
  return {
    dayStamp: '',
    cursor: 0,
    bankWriteCursor: 0,
    questionBank: Array.from({ length: RING_CAPACITY }, () => null),
    sessions: {},
    wrongBook: []
  };
}

function normalizeState(rawState) {
  return {
    ...createDefaultState(),
    ...rawState,
    sessions: rawState?.sessions || {},
    wrongBook: rawState?.wrongBook || [],
    questionBank: Array.isArray(rawState?.questionBank)
      ? [...rawState.questionBank, ...Array.from({ length: Math.max(0, RING_CAPACITY - rawState.questionBank.length) }, () => null)].slice(0, RING_CAPACITY)
      : Array.from({ length: RING_CAPACITY }, () => null)
  };
}

function saveState(state) {
  setStorage(STORAGE_KEYS.state, state);
}

export function loadPracticeState() {
  return normalizeState(getStorageSync(STORAGE_KEYS.state, createDefaultState()));
}

function upsertWrongBook(state, question, selectedAnswer) {
  const payload = {
    ...question,
    selectedAnswer,
    wrongAt: Date.now()
  };
  const deduped = state.wrongBook.filter((item) => item.id !== question.id);
  state.wrongBook = [payload, ...deduped].slice(0, 100);
}

function patchBankWithQuestions(state, questions) {
  questions.forEach((question) => {
    state.questionBank[state.bankWriteCursor] = question;
    state.bankWriteCursor = (state.bankWriteCursor + 1) % RING_CAPACITY;
  });
}

async function createBatch(state, size, sessionType) {
  const tasks = Array.from({ length: size }, async (_, index) => {
    const serial = state.cursor + index;
    const topic = getTopicByCursor(serial);
    const difficulty = getDifficultyByCursor(serial);
    const generated = await generateQuestion({ topic, difficulty, serial });
    return {
      id: `${formatDayStamp()}-${serial}`,
      serial,
      topic,
      difficulty,
      selectedAnswer: '',
      status: 'pending',
      ...generated
    };
  });

  const questions = await Promise.all(tasks);
  patchBankWithQuestions(state, questions);
  state.cursor += size;
  state.sessions[sessionType] = {
    updatedAt: Date.now(),
    questions
  };
  saveState(state);
  return questions;
}

export async function ensureDailyQuestions() {
  const state = loadPracticeState();
  const today = formatDayStamp();

  if (state.dayStamp !== today) {
    state.dayStamp = today;
    state.sessions.daily = null;
    saveState(state);
  }

  if (state.sessions.daily?.questions?.length === DAILY_SIZE) {
    return {
      state,
      questions: state.sessions.daily.questions
    };
  }

  const questions = await createBatch(state, DAILY_SIZE, 'daily');
  return {
    state,
    questions
  };
}

export async function createMoreQuestions() {
  const state = loadPracticeState();
  const questions = await createBatch(state, DAILY_SIZE, 'more');
  return {
    state,
    questions
  };
}

export function getWrongQuestions() {
  const state = loadPracticeState();
  return {
    state,
    questions: state.wrongBook
  };
}

export function submitAnswer(questionId, selectedAnswer, sessionType) {
  const state = loadPracticeState();
  const session = state.sessions[sessionType];
  if (!session?.questions?.length) {
    return state;
  }

  session.questions = session.questions.map((question) => {
    if (question.id !== questionId) {
      return question;
    }

    const isCorrect = question.answer === selectedAnswer;
    const nextQuestion = {
      ...question,
      selectedAnswer,
      status: isCorrect ? 'correct' : 'wrong'
    };

    if (!isCorrect) {
      upsertWrongBook(state, nextQuestion, selectedAnswer);
    }

    if (isCorrect) {
      state.wrongBook = state.wrongBook.filter((item) => item.id !== questionId);
    }

    return nextQuestion;
  });

  state.sessions[sessionType] = session;
  saveState(state);
  return state;
}

export function clearWrongQuestion(questionId) {
  const state = loadPracticeState();
  state.wrongBook = state.wrongBook.filter((item) => item.id !== questionId);
  saveState(state);
  return state;
}
