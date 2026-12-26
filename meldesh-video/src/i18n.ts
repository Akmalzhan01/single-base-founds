export type Lang = 'uz' | 'ky';

// Ekrandagi yozuvlar. Ssenariydagi matnlar; saytning o'z yozuvlari (podium, savol...) rasmlardan keladi.
export const TEXT = {
  uz: {
    hook: ['Билимингни', 'синаб кўр!'], brand: 'МЕЛДЕШ', tagline: 'онлайн билим танлови', fund: 'Караван Ихлас жамғармаси',
    shy: 'Мен қарамайман, ёзавер!', route: ['Карвон', 'йўли'], quiz: ['Савол', 'Вақт', 'Билим'], coins: 'танга',
    awards: ['Рейтинг', 'Диплом', 'Сертификат'], zukko: ['Бўя!', 'Топ!', 'Лайк йиғ!'], zukkoName: '«Зукко» журнали', word: ['К', 'И', 'Т', 'О', 'Б'],
    langs: ['Қирғизча', 'Ўзбекча'], cta: ['Карвонга сен ҳам', 'қўшил!'],
  },
  ky: {
    hook: ['Билимиңди', 'сынап көр!'], brand: 'МЕЛДЕШ', tagline: 'онлайн билим мелдеши', fund: 'Караван Ихлас фонду',
    shy: 'Мен карабайм, жаза бер!', route: ['Кербен', 'жолу'], quiz: ['Суроо', 'Убакыт', 'Билим'], coins: 'тыйын',
    awards: ['Рейтинг', 'Диплом', 'Сертификат'], zukko: ['Боё!', 'Тап!', 'Лайк чогулт!'], zukkoName: '«Зукко» журналы', word: ['К', 'И', 'Т', 'Е', 'П'],
    langs: ['Кыргызча', 'Өзбекче'], cta: ['Кербенге сен да', 'кошул!'],
  },
} as const;
export const SITE = 'meldesh.karavan-ihlas.com';
