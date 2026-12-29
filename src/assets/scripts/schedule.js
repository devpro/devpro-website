// compares the dates in the browser, so that a post appears on its day (UTC) without a new build
const isPublished = (day) => new Date(day) <= new Date();

document.querySelectorAll('[data-publish]').forEach((element) => {
  element.hidden = !isPublished(element.dataset.publish);
});

// removes the oldest entries of a short list when new ones appear
document.querySelectorAll('[data-limit]').forEach((list) => {
  const visible = [...list.children].filter((element) => !element.hidden);
  visible.slice(Number(list.dataset.limit)).forEach((element) => { element.hidden = true; });
});

document.querySelectorAll('[data-scheduled]').forEach((element) => {
  const published = element.dataset.scheduled.split(' ').filter(isPublished).length;
  const count = Number(element.textContent) + published;
  element.textContent = count;
  const plural = element.parentElement.querySelector('[data-plural]');
  if (plural) plural.hidden = count === 1;
});

// adds the tag here instead of in the HTML, because a static tag would stay after the publishing day
const pageDay = document.body.dataset.pagePublish;
if (pageDay && !isPublished(pageDay)) {
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex';
  document.head.append(robots);
}
