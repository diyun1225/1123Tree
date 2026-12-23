/**
 * 研究生渡劫籤（100% 必出凶籤，絕不提供上上籤）
 * 表面仙氣飄飄、彷彿神明指點迷津，翻開解籤卻發現神明根本在罵你。
 */

export const FORTUNE_META = Object.freeze({
  title: '研究生渡劫籤',
  slogan: '不解惑，不消災，不保畢業。',
  redrawLabel: '不信邪，再凶一次。',
  notice: '本廟不提供上上籤，正如研究所不保證兩年畢業。',
});

export const BAD_FORTUNES = Object.freeze([
  {
    id: 1,
    number: '第一籤',
    level: '大凶',
    severity: 'da-xiong',
    subtitle: '不務正業',
    poem: '終日弄巧不讀經，萬般技藝難成名。',
    explain: '好了啦，還在這邊 Vibe Coding，滾去看論文好嗎？你是來讀研究所的，不是來參加黑客松的。',
  },
  {
    id: 2,
    number: '第二籤',
    level: '大凶',
    severity: 'da-xiong',
    subtitle: '自欺欺人',
    poem: '萬卷經書皆過目，問君一事竟無言。',
    explain: '論文全部丟給 AI 摘要就以為自己讀完了是不是？教授多問兩句你就死了。',
  },
  {
    id: 3,
    number: '第三籤',
    level: '大凶',
    severity: 'da-xiong',
    subtitle: '虛度光陰',
    poem: '朝立宏圖暮未成，明日復言明日行。',
    explain: '每天都在規劃今天要做什麼，光是排 Notion 就排了一個小時，你倒是開始做啊。',
  },
  {
    id: 4,
    number: '第四籤',
    level: '極凶',
    severity: 'ji-xiong',
    subtitle: '前功盡棄',
    poem: '苦修半載終得果，細察方知皆是空。',
    explain: '恭喜你，實驗結果比所有論文都好。建議先檢查一下是不是把測試集拿去訓練了。',
  },
  {
    id: 5,
    number: '第五籤',
    level: '大凶',
    severity: 'da-xiong',
    subtitle: '師命難違',
    poem: '師言微改無多事，轉眼寒暑又一年。',
    explain: '教授說這個地方稍微改一下，你最好不要真的相信只有稍微。',
  },
  {
    id: 6,
    number: '第六籤',
    level: '大凶',
    severity: 'da-xiong',
    subtitle: '才疏學淺',
    poem: '滿紙玄機千百字，胸中不存半點知。',
    explain: '簡報做得這麼漂亮，結果連自己的研究方法都解釋不出來，不如去讀設計系。',
  },
  {
    id: 7,
    number: '第七籤',
    level: '極凶',
    severity: 'ji-xiong',
    subtitle: '歸期未定',
    poem: '昔日同窗皆遠去，唯君仍守舊書房。',
    explain: '同學都在領年終獎金了，你還在領教授的情緒價值，而且是負的。',
  },
  {
    id: 8,
    number: '第八籤',
    level: '大凶',
    severity: 'da-xiong',
    subtitle: '徒勞無功',
    poem: '千方百計求精進，不及前人隨手行。',
    explain: '調了三個月的超參數，結果還輸給人家的 Baseline，你這三個月到底在忙什麼？',
  },
  {
    id: 9,
    number: '第九籤',
    level: '大凶',
    severity: 'da-xiong',
    subtitle: '坐立難安',
    poem: '未聞雷聲心先顫，師傳一訊百般愁。',
    explain: '教授只是傳了一句「在嗎」，你就已經開始思考退學流程了。',
  },
  {
    id: 10,
    number: '第十籤',
    level: '極凶',
    severity: 'ji-xiong',
    subtitle: '天意弄人',
    poem: '方得良策心歡喜，早有先人著此書。',
    explain: '想了三個月終於想到一個有創新性的研究題目，結果 Google Scholar 搜尋的第一篇就是。',
  },
  {
    id: 11,
    number: '第十一籤',
    level: '大凶',
    severity: 'da-xiong',
    subtitle: '本末倒置',
    poem: '欲築高樓先飾瓦，根基未立夢已華。',
    explain: '研究都還沒做出來，系統介面倒是做得挺漂亮的，請問你論文是要投稿到 Behance 嗎？',
  },
  {
    id: 12,
    number: '第十二籤',
    level: '大凶',
    severity: 'da-xiong',
    subtitle: '昨日重現',
    poem: '昨夜神功初告成，今朝再試竟無靈。',
    explain: '昨天明明可以跑，今天為什麼不行？你問我幹嘛，你自己寫的程式欸。',
  },
  {
    id: 13,
    number: '第十三籤',
    level: '大凶',
    severity: 'da-xiong',
    subtitle: '空有其表',
    poem: '千言萬語成一冊，除去浮詞剩幾何。',
    explain: '論文寫了四十頁，刪掉 AI 生成的廢話之後剩四頁，其中三頁還是參考文獻。',
  },
  {
    id: 14,
    number: '第十四籤',
    level: '極凶',
    severity: 'ji-xiong',
    subtitle: '福禍相依',
    poem: '一問功成何日返，師言尚可更精研。',
    explain: '教授覺得你的研究很有潛力。翻譯一下：你還有很多實驗要做，先別急著畢業。',
  },
  {
    id: 15,
    number: '第十五籤',
    level: '無上大凶',
    severity: 'wushang-xiong',
    subtitle: '執迷不悟',
    poem: '求籤問卜終無益，案上經書久蒙塵。',
    explain: '都什麼時候了還在這邊抽籤？你覺得再抽一次就能順利畢業是不是？給我滾回去做研究。',
  },
]);

/**
 * 隨機抽出一支凶籤（保證不會連續抽到同一支，且 100% 皆為凶籤）
 */
export function createFortuneDrawer() {
  let lastId = null;
  let drawCount = 0;

  function draw() {
    const candidates = BAD_FORTUNES.filter((item) => item.id !== lastId);
    const picked = candidates[Math.floor(Math.random() * candidates.length)] || BAD_FORTUNES[0];
    lastId = picked.id;
    drawCount += 1;
    return {
      fortune: picked,
      drawCount,
    };
  }

  return {
    draw,
    getDrawCount: () => drawCount,
  };
}
