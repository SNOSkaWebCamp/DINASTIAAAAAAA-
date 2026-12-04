export type Status = 'Черновик' | 'Опубликовано' | 'Архив'
export type Block = { id: string; type: 'text' | 'note'; text: string }
export type Account = {
  id: string; name: string; email: string; hash: string; role: 'Читатель' | 'Автор'
  saved: string[]; read: string[]
}
export type Guide = {
  id: string; owner: string; author: string; title: string; category: string
  tags: string[]; contact: string; cover: string; blocks: Block[]; status: Status
  created: number; views: number; comments: { id: string; author: string; text: string }[]
}

export const categories = ['Учёба', 'Общежитие', 'Кампус', 'Студенческая жизнь', 'Документы']
const examples = [
  ['Первая сессия: как подготовиться и не выгореть', 'Алина Ким', 'Учёба', 'Первокурснику', 'Разложи подготовку по неделям, чтобы перед экзаменом осталось время на сон.', 'Собери вопросы из программы курса в один список. Для каждого отметь, можешь ли ты объяснить ответ без конспекта. Начни с тем, на которых застреваешь чаще всего.', 'Оставь последний вечер для повторения. Новый билет проще разобрать заранее вместе с одногруппником.'],
  ['Заселение в общежитие: мой чек-лист первокурсника', 'Марк Волков', 'Общежитие', 'Переезд', 'Что собрать в первую сумку и о чём договориться с соседями до приезда.', 'Положи документы, зарядку, полотенце и смену одежды в отдельную сумку. Подпиши коробки, чтобы быстро найти вещи в первый вечер.', 'Актуальный список документов и время заселения уточни у администрации своего общежития.'],
  ['Как найти аудиторию и не опоздать на первую пару', 'Ира Соколова', 'Кампус', 'Лайфхаки', 'Как читать обозначения корпусов и проверить маршрут ещё до начала занятий.', 'Вечером открой расписание, выпиши корпус, этаж и номер аудитории. Пройди маршрут от ближайшей остановки в свободное время.', 'Сохрани снимок расписания на телефон. Утром проверь, не перенесли ли занятие.'],
  ['Как выбрать студенческий клуб', 'Лев Пак', 'Студенческая жизнь', 'Клубы', 'Небольшой план для первой встречи со студенческой организацией.', 'Выбери два направления, которые тебе интересны. Найди анонс открытого занятия и спроси организаторов, что взять с собой.', 'Перед вступлением уточни, как часто клуб собирается и можно ли прийти во время сессии.'],
  ['Как заказать справку об обучении', 'Марк Волков', 'Документы', 'Первокурснику', 'Какие детали стоит уточнить перед обращением в учебный офис.', 'Сначала узнай у получателя, нужна ли бумажная справка с печатью. Обратись в учебный офис и укажи назначение документа.', 'Если у справки есть срок подачи, сообщи о нём при заказе.']
]
export const initialGuides: Guide[] = examples.map(([title, author, category, tag, intro, body, note], i) => ({
  id: 'guide-' + i, owner: 'editorial', title, author, category, tags: [tag], contact: '',
  cover: '', status: 'Опубликовано', views: [128, 96, 140, 72, 31][i], comments: [],
  created: new Date(2026, 10, 29 - i).getTime(),
  blocks: [intro, body, note].map((text, index) => ({id: String(index), text, type: index === 2 ? 'note' : 'text'}))
}))

export function minutes(guide: Guide) {
  const words = guide.blocks.map(block => block.text).join(' ').trim().split(/\s+/).length
  return Math.max(1, Math.ceil(words / 180))
}

export async function passwordHash(email: string, password: string) {
  const bytes = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', bytes.encode(password), 'PBKDF2', false, ['deriveBits'])
  const digest = await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', iterations: 120000, salt: bytes.encode(email)}, key, 256)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}
