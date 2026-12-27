// Before the first paint, so the page never flashes. Follows the system until one is picked here.
const light = matchMedia('(prefers-color-scheme: light)');
const setTheme = () => { document.documentElement.dataset.theme = localStorage.theme || (light.matches ? 'light' : 'dark'); };
light.onchange = setTheme;
setTheme();
