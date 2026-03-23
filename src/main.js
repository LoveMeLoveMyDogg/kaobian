import { createApp, computed, onMounted, ref } from 'https://unpkg.com/vue@3/dist/vue.esm-browser.prod.js';
import { clearWrongQuestion, createMoreQuestions, ensureDailyQuestions, getWrongQuestions, submitAnswer } from './services/practiceStore.js';

createApp({
  setup() {
    const tabs = [
      { label: '今日题单', value: 'daily' },
      { label: '再来10题', value: 'more' },
      { label: '错题本', value: 'wrong' }
    ];

    const activeTab = ref('daily');
    const dailyQuestions = ref([]);
    const moreQuestions = ref([]);
    const wrongQuestions = ref([]);
    const loadingDaily = ref(false);
    const loadingMore = ref(false);

    const currentQuestions = computed(() => (activeTab.value === 'more' ? moreQuestions.value : dailyQuestions.value));
    const statsLabel = computed(() => `今日 ${dailyQuestions.value.length} 题 · 错题 ${wrongQuestions.value.length}`);

    const optionEntries = (options) => Object.entries(options).map(([key, value]) => ({ key, value }));

    const optionClass = (question, optionKey) => ({
      selected: question.selectedAnswer === optionKey,
      correct: question.status !== 'pending' && question.answer === optionKey,
      wrong: question.status === 'wrong' && question.selectedAnswer === optionKey
    });

    const hydrateWrongBook = () => {
      const { questions } = getWrongQuestions();
      wrongQuestions.value = questions;
    };

    const refreshDaily = async () => {
      loadingDaily.value = true;
      try {
        const { questions } = await ensureDailyQuestions();
        dailyQuestions.value = questions;
        hydrateWrongBook();
        activeTab.value = 'daily';
      } finally {
        loadingDaily.value = false;
      }
    };

    const loadMore = async () => {
      loadingMore.value = true;
      try {
        const { questions } = await createMoreQuestions();
        moreQuestions.value = questions;
        hydrateWrongBook();
        activeTab.value = 'more';
      } finally {
        loadingMore.value = false;
      }
    };

    const answerQuestion = (question, optionKey) => {
      if (question.status !== 'pending') {
        return;
      }

      const sessionType = activeTab.value === 'more' ? 'more' : 'daily';
      submitAnswer(question.id, optionKey, sessionType);
      const target = sessionType === 'more' ? moreQuestions : dailyQuestions;
      target.value = target.value.map((item) => (item.id === question.id
        ? {
            ...item,
            selectedAnswer: optionKey,
            status: item.answer === optionKey ? 'correct' : 'wrong'
          }
        : item));
      hydrateWrongBook();
    };

    const removeWrong = (questionId) => {
      clearWrongQuestion(questionId);
      hydrateWrongBook();
    };

    onMounted(refreshDaily);

    return {
      activeTab,
      answerQuestion,
      currentQuestions,
      dailyQuestions,
      loadMore,
      loadingDaily,
      loadingMore,
      moreQuestions,
      optionClass,
      optionEntries,
      refreshDaily,
      removeWrong,
      statsLabel,
      tabs,
      wrongQuestions
    };
  },
  template: `
    <main class="page">
      <section class="hero-card">
        <div>
          <h1 class="hero-title">考编刷题 · 纯前端本地运行</h1>
          <p class="hero-subtitle">每日 10 题 / 再来 10 题 / 错题本 / 环形题库</p>
        </div>
        <div class="hero-badge">{{ statsLabel }}</div>
      </section>

      <section class="action-row">
        <button class="primary-btn" @click="refreshDaily" :disabled="loadingDaily">{{ loadingDaily ? '生成中...' : '每日10题' }}</button>
        <button class="secondary-btn" @click="loadMore" :disabled="loadingMore">{{ loadingMore ? '生成中...' : '再来10题' }}</button>
      </section>

      <section class="tab-row">
        <button
          v-for="item in tabs"
          :key="item.value"
          class="tab-item"
          :class="{ active: activeTab === item.value }"
          @click="activeTab = item.value"
        >
          {{ item.label }}
        </button>
      </section>

      <section v-if="activeTab !== 'wrong'" class="question-list">
        <article v-for="question in currentQuestions" :key="question.id" class="question-card">
          <div class="question-head">
            <span class="question-tag">{{ question.topic }}</span>
            <span class="question-meta">{{ question.difficulty }} · #{{ question.serial + 1 }}</span>
          </div>
          <p class="question-stem">{{ question.stem }}</p>
          <div class="options">
            <button
              v-for="option in optionEntries(question.options)"
              :key="option.key"
              class="option-item"
              :class="optionClass(question, option.key)"
              @click="answerQuestion(question, option.key)"
            >
              <span class="option-key">{{ option.key }}</span>
              <span class="option-text">{{ option.value }}</span>
            </button>
          </div>
          <div class="analysis-box" v-if="question.status !== 'pending'">
            <span>正确答案：{{ question.answer }}</span>
            <span>解析：{{ question.analysis }}</span>
          </div>
        </article>
      </section>

      <section v-else class="question-list">
        <article v-if="wrongQuestions.length" v-for="question in wrongQuestions" :key="question.id" class="question-card wrong-card">
          <div class="question-head">
            <span class="question-tag wrong">错题</span>
            <span class="question-meta">{{ question.topic }} · 你的答案 {{ question.selectedAnswer || '未作答' }}</span>
          </div>
          <p class="question-stem">{{ question.stem }}</p>
          <div class="analysis-box visible">
            <span>正确答案：{{ question.answer }}</span>
            <span>解析：{{ question.analysis }}</span>
          </div>
          <button class="ghost-btn" @click="removeWrong(question.id)">移出错题本</button>
        </article>
        <div v-else class="empty-state">暂无错题，继续保持！</div>
      </section>

      <footer class="footer-note">
        <p>题目优先通过 Transformers.js 在端侧生成；模型不可用时自动降级为本地模板，保证离线可练。</p>
        <p>所有数据通过 wx.setStorage / wx.getStorageSync 持久化，无需后端。</p>
      </footer>
    </main>
  `
}).mount('#app');
