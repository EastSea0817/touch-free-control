// Practice task (b): a mock news page. Task: open one specific article.
// Second usability test: the articles were too short to practise scrolling,
// so each one now reads like a real (made-up) news story.
const P = (...paras) => paras.join('\n\n');
const ARTICLES = [
  { id: 'library', title: 'The new city library opens on Monday', teaser: 'Four floors, a quiet room and free classes.', body: P(
    'The new city library opens its doors on Monday at 9 a.m. after three years of building work. It has four floors, a quiet reading room, and free computer classes every week.',
    'Every entrance has a ramp and automatic doors, and the help desk can lend tablets with large-text settings. Two study rooms can be booked by phone for people who need extra space or a carer with them.',
    'The ground floor holds the children\'s section and a small cafe. The second floor is for newspapers and magazines in twelve languages. The top floor has a roof garden that is open when the weather is good.',
    'Free classes start in the first week: "Using email safely" on Tuesdays, "Video calls with family" on Thursdays, and a beginners\' group for smartphones on Saturday mornings. No sign-up is needed.',
    'The library is open from 9 a.m. to 8 p.m. on weekdays and from 10 a.m. to 5 p.m. on weekends. Bus lines 4 and 12 stop right outside.',
    'Staff say the first 200 visitors on Monday get a free tote bag. "We want everyone to feel this building is theirs," the head librarian said.') },
  { id: 'weather', title: 'Sunny weekend ahead', teaser: 'Warm days, cool nights.', body: P(
    'Forecasters expect clear skies all weekend, with warm afternoons around 22 degrees and cool evenings near 10 degrees.',
    'Saturday will be the warmest day. Light wind from the west keeps the air fresh, and pollen levels stay low, which is good news for people with allergies.',
    'On Sunday evening a few clouds move in from the coast. Rain is not expected before Tuesday.',
    'Weather staff remind everyone to drink water, wear a hat in the afternoon sun, and bring a light jacket for the evening.') },
  { id: 'bus', title: 'Bus line 12 changes its route', teaser: 'Two new stops near the hospital.', body: P(
    'From next month, line 12 will stop twice near the hospital and run every ten minutes during the day instead of every fifteen.',
    'The new stops are at the main entrance and at the outpatient clinic. Both have a shelter, a bench and a screen that shows when the next bus arrives.',
    'All buses on the line are low-floor buses with a ramp. Drivers have been trained to wait until passengers are seated before driving off.',
    'The stop at Park Street will close because it is only 150 meters from the next one. The city says the change saves about four minutes per trip.',
    'New timetables will be at every stop two weeks before the change and are already on the transport website.') },
  { id: 'market', title: 'Farmers market moves indoors', teaser: 'Same vendors, new hall.', body: P(
    'The weekly farmers market moves into the old train hall for the winter season, starting this Saturday.',
    'About 40 vendors will sell vegetables, bread, cheese, honey and flowers, just like at the summer market by the river. The hall is heated and has wide aisles.',
    'A new hot food corner serves soup and tea. Local musicians will play every second Saturday.',
    'The market is open from 8 a.m. to 1 p.m. Parking is free for the first two hours, and there are four accessible parking spaces next to the main door.',
    'The market will move back outside in April.') },
  { id: 'park', title: 'Park cleanup this Saturday', teaser: 'Volunteers welcome.', body: P(
    'Neighbors are invited to help clean the riverside park on Saturday morning from 9 a.m. to noon.',
    'Gloves, bags and grabbers are provided at the meeting point by the playground. Children are welcome with an adult.',
    'Last year more than 80 volunteers collected 120 bags of litter. This year the group also wants to plant 50 young trees along the river path.',
    'People who cannot bend or walk far can help at the welcome table, hand out water or take photos.',
    'After the cleanup, a local bakery offers free coffee and bread to every volunteer.') },
  { id: 'museum', title: 'Museum adds a night tour', teaser: 'Every Friday at 7 p.m.', body: P(
    'The science museum now offers a guided night tour every Friday evening at 7 p.m.',
    'The tour takes about one hour and visits the space hall, the dinosaur room and the new light and sound exhibition. Guests can look through the big telescope on the roof if the sky is clear.',
    'Tours are limited to 20 people. There is a lift to every floor and seats in each room. A sign-language guide joins the tour on the first Friday of each month.',
    'Tickets cost the same as a day ticket. Members go free.',
    'The museum cafe stays open until 9 p.m. on Fridays.') },
];
const GOAL = 'library';

export function createNewsScreen({ root, feedback, onTaskDone }) {
  const grid = root.querySelector('#news-grid');
  const list = root.querySelector('#news-list');
  const article = root.querySelector('#news-article');
  const task = root.querySelector('#news-task');
  const goal = ARTICLES.find((a) => a.id === GOAL);

  for (const a of ARTICLES) {
    const b = document.createElement('button');
    b.className = 'btn news-card';
    b.id = `news-${a.id}`;
    const strong = document.createElement('strong');
    strong.textContent = a.title;
    const span = document.createElement('span');
    span.textContent = a.teaser;
    b.append(strong, span);
    b.addEventListener('click', () => open(a));
    grid.appendChild(b);
  }

  function open(a) {
    root.querySelector('#article-title').textContent = a.title;
    root.querySelector('#article-body').textContent = a.body;
    list.classList.add('hidden');
    article.classList.remove('hidden');
    window.scrollTo(0, 0);
    if (a.id === GOAL) {
      task.textContent = 'Task done! You opened the article about the new city library.';
      task.classList.add('done');
      feedback.toast('Task done!');
      onTaskDone?.('news');
    } else {
      feedback.toast('Not this one. Go back and find the library article.', { kind: 'warn' });
    }
  }

  root.querySelectorAll('#news-back, #news-back-end').forEach((b) => b.addEventListener('click', () => {
    article.classList.add('hidden');
    list.classList.remove('hidden');
  }));

  return {
    reset() {
      task.textContent = `Task: open the article "${goal.title}".`;
      task.classList.remove('done');
      article.classList.add('hidden');
      list.classList.remove('hidden');
    },
  };
}
