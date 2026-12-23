// runs in the head before the body renders, so that a page never flashes the other theme
document.documentElement.dataset.theme = localStorage.getItem('theme') || 'dark';

document.addEventListener('DOMContentLoaded', () => {
  document.querySelector('.theme-switcher')?.addEventListener('click', () => {
    const newTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';

    document.documentElement.dataset.theme = newTheme;
    localStorage.setItem('theme', newTheme);
  });
});
