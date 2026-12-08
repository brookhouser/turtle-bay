import type { StudyItem, SubjectPack } from './catalog'
import { subjectState, type StudyState } from './engine'
import { SCIENCE_TOPICS } from './scienceTopics'

export type WorkedExample = { spanish: string; english: string }

export type LessonTopic = {
  id: string
  subjectId: string
  title: string
  points: string[]
  terms: { term: string; meaning: string }[]
  examples: WorkedExample[]
  hook: string
  checkIds: string[]
  badge?: string
}

const LESSON_TOPICS: LessonTopic[] = [
  {
    id: 'h-vocab-15',
    subjectId: 'history_ch15_16',
    title: 'Lesson 15 words',
    hook: 'These eight words are the labels for the whole lesson. The test questions keep using them.',
    points: [
      'A dynasty is a line of rulers from one family. An emperor is the political leader of a territory with several countries or groups of people.',
      'Imperial means belonging to an emperor. A bureaucracy is a complex body of workers with many levels of authority.',
      'An aristocracy is a ruling class of noble families. A meritocracy is rule by officials of proven merit.',
      'A civil service examination is a test given to qualify candidates for government jobs.',
      'A warlord is a military leader operating outside the control of the government.',
    ],
    terms: [
      { term: 'dynasty', meaning: 'A line of rulers descended from one family.' },
      { term: 'emperor', meaning: 'The political leader of a territory containing several countries or groups of people.' },
      { term: 'imperial', meaning: 'Belonging or related to an emperor.' },
      { term: 'bureaucracy', meaning: 'A highly complex body of workers with many levels of authority.' },
      { term: 'aristocracy', meaning: 'A ruling class of noble families.' },
      { term: 'meritocracy', meaning: 'Rule by officials of proven merit.' },
      { term: 'civil service examination', meaning: 'A test given to qualify candidates for positions in the government.' },
      { term: 'warlord', meaning: 'A military leader operating outside the control of the government.' },
    ],
    examples: [],
    checkIds: ['h15-v-aristocracy', 'h15-v-bureaucracy', 'h15-v-meritocracy', 'h15-v-warlord', 'h15-v-dynasty'],
  },
  {
    id: 'h-dynasties',
    subjectId: 'history_ch15_16',
    title: 'Dynasties and the Mandate of Heaven',
    hook: 'The dynasty table is the spine of Lesson 15. If you can place Qin, Han, Sui, Tang, Song, and Ming, the later sections make sense.',
    points: [
      'In 221 B.C.E., Prince Zheng of Qin became the first Chinese emperor and took the name Qin Shi Huangdi, “First Emperor of Qin.”',
      'The Mandate of Heaven meant Heaven chose the dynasty and backed the emperor as long as he ruled well. Floods, famines, plagues, and earthquakes were read as signs Heaven was displeased. A poor ruler could be overthrown.',
      'Qin is known for unification under an emperor. Han is known for a golden age of a united China. Sui is known for reunification. Tang and Song are both known for economic growth and many inventions.',
      'The Ming, 1368 to 1644, opened China to foreign influences at the start and closed it down by the end.',
      'The table also lists Yuan, the Mongols, as control by foreigners. The study guide says the Mongols are not on the test.',
    ],
    terms: [
      { term: 'Mandate of Heaven', meaning: 'Heaven chose the dynasty and supported the emperor only while he ruled well.' },
      { term: 'Qin Shi Huangdi', meaning: 'The name Prince Zheng took as the first emperor of Qin.' },
    ],
    examples: [],
    checkIds: ['h15-mc-qin-name', 'h15-fb-qin-year', 'h15-sa-mandate', 'h15-mc-han-known', 'h15-mc-ming-known'],
  },
  {
    id: 'h-han-tang',
    subjectId: 'history_ch15_16',
    title: 'From the Han’s fall to the Tang',
    hook: 'This is the story between the golden age and the Tang: corruption, a split, a short reunification, then a new dynasty.',
    points: [
      'The Han held power for more than 400 years, a golden age of expansion and prosperity.',
      'By 220 C.E. the bureaucracy was corrupt. High taxes, forced labor, bandits, and warlords hurt the country. Farmers rebelled because they believed the Han had lost the Mandate of Heaven.',
      'China then broke apart: nomadic invaders in the north and short-lived dynasties in the south.',
      'In 589 the Sui reunified China. By 617, heavy taxes led to unrest.',
      'In 618, the general Li Yuan founded the Tang. Unified China then had nearly 300 years of wealth and power. The Tang ended in 907 after rebellions and wars among generals.',
    ],
    terms: [
      { term: 'Sui', meaning: 'The dynasty that reunified China in 589.' },
      { term: 'Li Yuan', meaning: 'The general who founded the Tang dynasty in 618.' },
    ],
    examples: [],
    checkIds: ['h15-sa-han-fall', 'h15-fb-sui-year', 'h15-mc-tang-founder', 'h15-fb-tang-end'],
  },
  {
    id: 'h-merit',
    subjectId: 'history_ch15_16',
    title: 'Aristocracy, then meritocracy',
    hook: 'The test’s big comparison is here: Tang jobs by birth, Song jobs by exams.',
    points: [
      'Early Tang rulers still gave most high-level jobs to aristocrats, by family rank, recommendations, or marriage into the imperial family.',
      'Exams already existed and were based mainly on Confucius, but only the wealthy could afford tutors, books, and time to study, so aristocrats held almost all offices.',
      'Being rich or well-born did not mean a person was talented. That is the disadvantage of aristocracy compared with a meritocracy.',
      'In 960 the Song rose. Song emperors opened the civil service exams to far more candidates, including men from lower classes at state-supported schools. Passing a local test let a candidate take the imperial exam in the capital.',
      'Neo-Confucianism blended Confucius with Buddhism and Daoism and influenced those exams. In 1190 Zhu Xi published the Four Books, which became the basis of study for the exams.',
      'Confucius taught five relationships. Except for friend and friend, one person is above the other: those above should be kind, and those below should respect and obey.',
    ],
    terms: [
      { term: 'Neo-Confucianism', meaning: 'A Song-era school of thought that blended Confucius with Buddhism and Daoism. The shared textbook does not add more than that.' },
      { term: 'Four Books', meaning: 'Zhu Xi’s 1190 work, which became the basis of study for civil service exams. The study guide’s word is “created.”' },
      { term: 'five relationships', meaning: 'Ruler and subject, father and son, older and younger sibling, husband and wife, and friend and friend.' },
    ],
    examples: [],
    checkIds: ['h15-sa-aristocracy-problem', 'h15-mc-exam-content', 'h15-sa-meritocracy', 'h15-mc-neo-confucianism', 'h15-fb-four-books'],
  },
  {
    id: 'h-ming',
    subjectId: 'history_ch15_16',
    title: 'Exams under the Ming',
    hook: 'The exams did not stop with the Song. The Ming brought them back, with real strengths and real limits.',
    points: [
      'Under the Ming, civil service exams were used again and lasted into the 20th century.',
      'The system organized government, taught shared values, and let poor, hardworking, talented men become officials.',
      'To limit cheating, candidates were locked in a small room for several days, and a second person copied each paper so the examiner would not know the writer. New officials were sent far from home so they could not favor family and friends.',
      'Officials were excused from taxes and military service.',
      'Weaknesses: the exams did not test science, math, or engineering. Confucian scholars had little respect for merchants and trade. The bureaucracy became set in its ways, which helped lead to the fall of the Ming in 1644.',
    ],
    terms: [
      { term: 'scholar-official', meaning: 'An official chosen for learning, especially Confucian learning, rather than only for family wealth.' },
    ],
    examples: [],
    checkIds: ['h15-sa-ming-strengths-weaknesses', 'h15-mc-cheating', 'h15-fb-official-privilege', 'h15-sa-five-relationships'],
  },
  {
    id: 'h16-frame',
    subjectId: 'history_ch15_16',
    title: 'Lesson 16: three changes',
    hook: 'The lesson explains Song prosperity in one order: farming first, then trade, then cities.',
    points: [
      'Commerce is buying and selling. Currency is the form of money a country uses. An economy is a system for managing the wealth and resources of a community or region. Urbanization is the growth of cities.',
      'The big picture has three parts, in this order: changes in agriculture, the growth of trade and commerce, and the growth of urbanization.',
      'Better farming created surplus wealth. Landowners bought luxuries, which stimulated commerce. More commercial activity then helped cities grow.',
    ],
    terms: [
      { term: 'commerce', meaning: 'The buying and selling of goods; business.' },
      { term: 'currency', meaning: 'The form of money used in a country.' },
      { term: 'economy', meaning: 'A system of managing the wealth and resources of a community or region.' },
      { term: 'urbanization', meaning: 'The growth of cities.' },
    ],
    examples: [],
    checkIds: ['h16-v-commerce', 'h16-v-currency', 'h16-v-urbanization', 'h16-ord-economy-chain'],
  },
  {
    id: 'h16-farm',
    subjectId: 'history_ch15_16',
    title: 'Rice and the shift south',
    hook: 'Rice is the crop the study guide names. The population jump is the effect it asks for.',
    points: [
      'Wars and attacks drove many landowners south from the wealthy north. By 1207 about 65 million people lived in the south, and about 50 million in the north.',
      'The warm, wet Chang Jiang valley suited rice. The dry north grew wheat and millet.',
      'In the 11th century, champa rice from Vietnam resisted drought and matured in two months instead of five, so farmers could grow at least two crops a year.',
      'New tools included an improved plow, a harrow to level fields, fertilizer, a chain pump to move water, and terraces on hillsides.',
      'Rice became China’s most important crop. Food production rose, the population passed 100 million, and peasants had time for crafts such as silk and cotton. They also grew tea, cotton, sugar, and mulberry trees for silkworms.',
    ],
    terms: [
      { term: 'champa rice', meaning: 'A Vietnamese rice that resisted drought and ripened in two months.' },
      { term: 'harrow', meaning: 'A tool used to level plowed ground.' },
      { term: 'chain pump', meaning: 'A tool used to move water.' },
    ],
    examples: [],
    checkIds: ['h16-sa-champa', 'h16-fb-champa', 'h16-mc-crops', 'h16-fb-harrow', 'h16-fb-population'],
  },
  {
    id: 'h16-trade',
    subjectId: 'history_ch15_16',
    title: 'Trade from Tang to Song',
    hook: 'When a question asks for evidence of more trade, stack Tang beginnings and then the Song additions: canals, compass, paper money, junks.',
    points: [
      'Tang emperors eased limits on merchants and promoted trade in rice, silk, tea, porcelain, and jade as far as India, Arabia, and Europe.',
      'Under the Song, landowners bought luxuries and more artisans made goods. Rivers and canals, including the Grand Canal, made shipping cheaper and faster than roads. A barge could go 45 miles a day, an oxcart about 25.',
      'The magnetic compass helped sailors keep their routes. In the 11th century a copper shortage led to paper money. Paper money has no value in itself and loses value if too much is printed, so the government had to limit it.',
      'Junks were large ships with bamboo-matting sails, big enough for several hundred men. They sailed to Korea, Japan, Southeast Asia, India, the East Indies, and even Africa.',
      'Results: a growing merchant class, commercial centers that became big cities, and what the textbook calls the highest living standard in the world at that time. Marco Polo saw China late in the Song period and described heavy traffic on the Grand Canal.',
    ],
    terms: [
      { term: 'Grand Canal', meaning: 'A great waterway that linked northern China with the Chang Jiang.' },
      { term: 'junk', meaning: 'A large Song ship with bamboo-matting sails.' },
      { term: 'paper money', meaning: 'Money issued in the 11th century after a copper shortage. It loses value if too much is printed.' },
    ],
    examples: [],
    checkIds: ['h16-sa-trade-reasons', 'h16-mc-compass', 'h16-sa-paper-money', 'h16-fb-barge', 'h16-fb-marco-polo'],
  },
  {
    id: 'h16-cities',
    subjectId: 'history_ch15_16',
    title: 'Cities and foot binding',
    hook: 'Urbanization is not only “cities got bigger.” The lesson also ties city life to jobs, culture, and a drop in women’s status.',
    points: [
      'During the Song, cities sprouted up and became the largest in the world. Hangzhou had perhaps 2 million people. European cities of the time had no more than 50,000.',
      'Commerce drew merchants, traders, peddlers, and shopkeepers. Some landowners left farms for city shops and social life.',
      'Cities had markets, street entertainment, restaurants, and teahouses. Public-works projects provided jobs, and the audience of wealthy people supported culture, including Song paintings the textbook calls some of the finest in the world.',
      'Foot binding first became common in the Song dynasty and marked a decline in the status of women, especially wealthy women in cities. Country women who worked on farms kept greater status.',
    ],
    terms: [
      { term: 'Hangzhou', meaning: 'A Song city of perhaps 2 million people.' },
      { term: 'foot binding', meaning: 'A Song custom that marked a decline in the status of women, especially in cities.' },
    ],
    examples: [],
    checkIds: ['h16-mc-hangzhou', 'h16-sa-urban-reasons', 'h16-sa-foot-binding', 'h16-sa-urban-results'],
  },
  {
    id: 'h-test-sheet',
    subjectId: 'history_ch15_16',
    title: 'The study-guide answers',
    hook: 'The test is three short answers of about three sentences, plus one longer answer. These are the practice questions and fill-ins already on the teacher’s sheet.',
    points: [
      'Aristocracy fills offices by birth and wealth, which does not guarantee talent. A meritocracy, like the Song exams, chooses officials of proven merit.',
      'Trade was already underway under the Tang and grew further under the Song through canals, the compass, paper money, and long junk voyages.',
      'Civil service exams created scholar-officials, opened government to men who were not aristocrats, and spread shared Confucian values. They did not test science or engineering, and official culture had little respect for merchants.',
      'The shared textbook’s whole description of Neo-Confucianism is that it blended Confucius with Buddhism and Daoism and influenced the Song exams.',
      'One fill-in on the sheet says poetry flourished under the Tang and art under the Song. The shared textbook supports the Song paintings. It does not discuss Tang poetry flourishing. Another handwritten line, that poets wanted a simple life because they had been at war, could not be checked against the poetry packet.',
      'The poem “Pretty Women,” the poetry packet, and the Chinese Middle Ages PowerPoint are listed on the test, but they were not in the shared files. There is no lesson answer for that poem yet.',
    ],
    terms: [
      { term: 'Pretty Women', meaning: 'Practice question 3. Unanswered until the poetry packet is available. Do not guess.' },
    ],
    examples: [],
    checkIds: ['h-sg-fb-merit-aristo', 'h-sg-fb-rice-population', 'h-sg-fb-four-books', 'h-sg-q5', 'h-sg-q1'],
  },
  {
    id: 'sp-places',
    subjectId: 'spanish_4a',
    title: 'Places and their articles',
    hook: 'The article is part of the word. Library is not just biblioteca. It is la biblioteca.',
    points: [
      'Capítulo 4A places use el, la, or las: la biblioteca, el gimnasio, el cine, la playa, el parque, el restaurante, las montañas, el campo, la piscina, el centro comercial.',
      'Also learn el trabajo, la iglesia, el templo, la mezquita, and la lección de piano. Casa is home, and it is used without an article in voy a casa.',
      'La lección de piano is the official workbook answer for the piano picture. Clases de piano was also accepted on the page.',
    ],
    terms: [
      { term: 'la biblioteca', meaning: 'library' },
      { term: 'el gimnasio', meaning: 'gym' },
      { term: 'el cine', meaning: 'movie theater' },
      { term: 'las montañas', meaning: 'mountains' },
      { term: 'la mezquita', meaning: 'mosque' },
      { term: 'el centro comercial', meaning: 'mall' },
    ],
    examples: [],
    checkIds: ['sp4a-v-place-01', 'sp4a-v-place-en-03', 'sp4a-v-place-07', 'sp4a-v-place-en-14', 'sp4a-v-place-10'],
  },
  {
    id: 'sp-ir',
    subjectId: 'spanish_4a',
    title: 'The verb ir',
    hook: 'Ir means to go, but you almost never answer with the infinitive. Match the person.',
    points: [
      'The six present forms are voy, vas, va, vamos, vais, van.',
      'Yo uses voy. Tú uses vas. Él, ella, and Ud. use va. Nosotros uses vamos. Vosotros uses vais. Ellos, ellas, and Uds. use van.',
      'One person such as Pablo or Elena takes va. María y yo and Catrina y yo take vamos. Mis padres, Uds., and ellas take van.',
      'After tener que, use the infinitive: Tengo que ir. Not tengo que voy.',
      'Veis is a form of ver, not ir.',
    ],
    terms: [
      { term: 'ir', meaning: 'to go' },
      { term: 'voy / vas / va', meaning: 'I go, you go, he or she or you (formal) goes' },
      { term: 'vamos / vais / van', meaning: 'we go, you all go, they or you all go' },
    ],
    examples: [
      { spanish: 'Hoy voy al parque.', english: 'Today I am going to the park.' },
      { spanish: 'María y yo vamos al cine.', english: 'María and I are going to the movies.' },
      { spanish: 'Tengo que ir.', english: 'I have to go.' },
    ],
    checkIds: ['sp4a-ord-ir', 'sp4a-fb-ir-voy', 'sp4a-fb-ir-va', 'sp4a-fb-ir-vamos', 'sp4a-fb-tengo-que'],
  },
  {
    id: 'sp-al',
    subjectId: 'spanish_4a',
    title: 'Ir a + a place',
    hook: 'a + el collapses into one word. If you hear “a el,” it should have been al.',
    points: [
      'a + el = al. Voy al cine. Voy al parque. Voy al gimnasio. Voy al centro comercial. Voy al trabajo.',
      'a + la stays two words: Voy a la biblioteca. Voy a la playa. Voy a la piscina. Voy a la iglesia.',
      'a + las stays two words: Voy a las montañas.',
      'Casa has no article: Voy a casa.',
    ],
    terms: [
      { term: 'al', meaning: 'a + el' },
      { term: 'a la / a las', meaning: 'a plus a feminine place, singular or plural' },
    ],
    examples: [
      { spanish: 'Voy al cine.', english: 'I am going to the movie theater.' },
      { spanish: 'Voy a la biblioteca.', english: 'I am going to the library.' },
      { spanish: 'Voy a las montañas.', english: 'I am going to the mountains.' },
    ],
    checkIds: ['sp4a-mc-al', 'sp4a-mc-a-la', 'sp4a-fb-casa', 'sp4a-sa-adonde-9'],
  },
  {
    id: 'sp-para',
    subjectId: 'spanish_4a',
    title: 'Plans: ir a + infinitive, and para',
    hook: 'Voy a + a verb is a plan. Voy a + a place + para says why you are going.',
    points: [
      'Ir a + infinitive tells what someone is going to do: Voy a estudiar. Vamos a ver una película.',
      'The 4A-2 pattern is a complete sentence: Voy a las montañas para esquiar.',
      'The book’s models pair the place with the activity: biblioteca for reading and studying, parque for running and walking, gimnasio for exercise or lifting weights, cine for a movie, piscina for swimming.',
      'On 4A-3 the verb in the question is the tú form, not the infinitive. The model is ves, not ver. Correr becomes corres.',
    ],
    terms: [
      { term: 'ir a + infinitive', meaning: 'going to do something' },
      { term: 'para', meaning: 'in these sentences, the reason you go to that place' },
    ],
    examples: [
      { spanish: 'Voy a estudiar.', english: 'I am going to study.' },
      { spanish: 'Vamos a ver una película.', english: 'We are going to see a movie.' },
      { spanish: 'Voy a la biblioteca para leer y estudiar.', english: 'I am going to the library to read and study.' },
    ],
    checkIds: ['sp4a-sa-adonde-2', 'sp4a-sa-adonde-10', 'sp4a-fb-4a3-corres', 'sp4a-fb-4a3-nadas'],
  },
  {
    id: 'sp-questions',
    subjectId: 'spanish_4a',
    title: 'Question words',
    hook: 'Two pairs cause most of the misses: dónde versus adónde, and qué versus cuál.',
    points: [
      'In a Spanish question, the verb usually comes before the subject.',
      'Quién is who. Qué is what. Cuál is which, from a known set, as in a phone number. Cómo is how, or what someone is like. Cuándo is when. Cuántos is how many. Por qué is why.',
      'Dónde asks where something is: ¿Dónde está mi libro? Adónde asks where someone is going: ¿Adónde vas?',
      '¿Adónde está mi libro? is wrong, because the book is not going anywhere. ¿Cuál es esto? is wrong for “What is this?” Use ¿Qué es esto?',
      'The organizer’s list for who, what, where, when, why, and how is quién, qué, dónde, cuándo, por qué, y cómo.',
    ],
    terms: [
      { term: 'dónde', meaning: 'where something is' },
      { term: 'adónde', meaning: 'where someone is going' },
      { term: 'qué', meaning: 'what' },
      { term: 'cuál', meaning: 'which, from a known set' },
    ],
    examples: [
      { spanish: '¿Dónde está mi libro?', english: 'Where is my book?' },
      { spanish: '¿Adónde vas?', english: 'Where are you going?' },
      { spanish: '¿Qué es esto?', english: 'What is this?' },
    ],
    checkIds: ['sp4a-mc-donde', 'sp4a-mc-que-esto', 'sp4a-sa-verb-position', 'sp4a-fb-qw-5', 'sp4a-fb-qw-set'],
  },
  {
    id: 'sp-tito',
    subjectId: 'spanish_4a',
    title: 'Tito’s week',
    hook: 'Answer in a complete sentence, and hang the day on the activity the schedule actually shows.',
    points: [
      'Lunes: trabaja. Jueves: trabaja. So he generally works Mondays and Thursdays.',
      'Miércoles: estudia en la biblioteca. Viernes: va al cine.',
      'Sábado: va al gimnasio. Domingo: va a la iglesia.',
      'The weekend answer in the guide is the gym and church. Tuesdays vary on the calendar, so the sure exercise day the page uses for the short answer is Saturday.',
    ],
    terms: [
      { term: 'los viernes', meaning: 'on Fridays' },
      { term: 'los fines de semana', meaning: 'on weekends' },
    ],
    examples: [
      { spanish: 'Tito va al cine los viernes.', english: 'Tito goes to the movies on Fridays.' },
      { spanish: 'Tito va a la iglesia los domingos.', english: 'Tito goes to church on Sundays.' },
    ],
    checkIds: ['sp4a-sa-tito-1', 'sp4a-sa-tito-4', 'sp4a-sa-tito-6', 'sp4a-sa-tito-7'],
  },
  {
    id: 'sp-phrases',
    subjectId: 'spanish_4a',
    title: 'Small phrases from the crossword',
    hook: 'These are short, but the crossword treats them as vocabulary, not guesses.',
    points: [
      'Tiempo libre is free time. Después is after.',
      '¡No me digas! is “You don’t say!” or “No way!” The missing word on the crossword is digas.',
      'Ir de compras is to go shopping. Van de compras means they go shopping.',
      'La película is movie. Cuando hace calor means when it is hot, and the beach sentence uses la playa.',
    ],
    terms: [
      { term: 'tiempo libre', meaning: 'free time' },
      { term: 'después', meaning: 'after' },
      { term: '¡No me digas!', meaning: 'You don’t say! / No way!' },
      { term: 'ir de compras', meaning: 'to go shopping' },
    ],
    examples: [
      { spanish: 'No tengo tiempo libre.', english: 'I don’t have free time.' },
      { spanish: 'Vamos a la playa cuando hace calor.', english: 'We go to the beach when it is hot.' },
    ],
    checkIds: ['sp4a-fb-digas', 'sp4a-fb-libre', 'sp4a-fb-despues', 'sp4a-mc-calor'],
  },
]

export const TOPICS: LessonTopic[] = [...LESSON_TOPICS, ...SCIENCE_TOPICS]

export function topicsFor(subjectId: string): LessonTopic[] {
  return TOPICS.filter((topic) => topic.subjectId === subjectId)
}

export function topicById(id: string): LessonTopic | undefined {
  return TOPICS.find((topic) => topic.id === id)
}

export type TopicStanding = 'new' | 'learned' | 'practicing' | 'mastered'

export function topicStanding(topic: LessonTopic, study: StudyState): TopicStanding {
  const state = subjectState(study, topic.subjectId)
  const tried = topic.checkIds.some((id) => {
    const row = state.items[id]
    return Boolean(row && row.correct + row.missed > 0)
  })
  const mastered = topic.checkIds.length > 0 && topic.checkIds.every((id) => state.items[id]?.mastered)
  if (mastered) return 'mastered'
  if (tried) return 'practicing'
  if (state.learned.includes(topic.id)) return 'learned'
  return 'new'
}

export function standingLabel(standing: TopicStanding): string {
  if (standing === 'mastered') return 'Mastered'
  if (standing === 'practicing') return 'Practicing'
  if (standing === 'learned') return 'Learned'
  return 'Not started'
}

export function markTopicRead(study: StudyState, subjectId: string, topicId: string, now = Date.now()): StudyState {
  const current = subjectState(study, subjectId)
  if (current.learned.includes(topicId)) return study
  return {
    ...study,
    updatedAt: now,
    subjects: {
      ...study.subjects,
      [subjectId]: { ...current, learned: [...current.learned, topicId] },
    },
  }
}

export function packItems(pack: SubjectPack): StudyItem[] {
  return [...pack.items, ...pack.written]
}

export function topicChecks(topic: LessonTopic, pack: SubjectPack): StudyItem[] {
  const byId = new Map(packItems(pack).map((item) => [item.id, item]))
  return topic.checkIds.map((id) => byId.get(id)).filter((item): item is StudyItem => Boolean(item))
}

export function reviewMisses(items: StudyItem[], study: StudyState, subjectId: string): StudyItem[] {
  const state = subjectState(study, subjectId)
  return items.filter((item) => {
    const row = state.items[item.id]
    return Boolean(row && row.missed > 0 && !row.mastered)
  })
}

export function explainOf(item: StudyItem): string {
  return (item.explain || item.explanation || '').trim()
}

export function whyWrong(item: StudyItem, hit: boolean): string {
  if (hit) return explainOf(item)
  return `That does not match the lesson. ${explainOf(item)}`
}

export function topicSummary(subjectId: string, study: StudyState): { mastered: number; practicing: number; learned: number; names: string[] } {
  const topics = topicsFor(subjectId)
  const practicing = topics.filter((topic) => topicStanding(topic, study) === 'practicing')
  return {
    mastered: topics.filter((topic) => topicStanding(topic, study) === 'mastered').length,
    practicing: practicing.length,
    learned: topics.filter((topic) => topicStanding(topic, study) === 'learned').length,
    names: practicing.map((topic) => topic.title),
  }
}
